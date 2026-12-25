import { Pool } from 'pg';
import { requireVerifiedCustomer, normalizeCustomerPhone } from './_shared/customer-auth.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
const pool = new Pool({ connectionString: runtimeDatabaseUrl(), ssl: marketplaceDbSsl(), max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

async function ensureCustomer(client, user) {
  const result = await client.query(
    `INSERT INTO public.customer_accounts(auth_user_id) VALUES($1)
     ON CONFLICT(auth_user_id) DO UPDATE SET updated_at = NOW()
     RETURNING id, account_status, created_at`, [user.id],
  );
  const customer = result.rows[0];
  if (customer.account_status !== 'active') return { error: 'This customer account is not active.', status: 403 };
  await client.query(
    'INSERT INTO public.customer_profiles(customer_id) VALUES($1) ON CONFLICT(customer_id) DO NOTHING',
    [customer.id],
  );
  return { customer };
}

async function profile(user, body = null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const account = await ensureCustomer(client, user);
    if (account.error) { await client.query('ROLLBACK'); return json({ error: account.error }, account.status); }
    if (body) {
      const allowedFields = new Set(['display_name', 'preferred_name', 'ai_preferences']);
      const keys = Object.keys(body);
      if (!keys.length || keys.some((key) => !allowedFields.has(key))) {
        await client.query('ROLLBACK'); return json({ error: 'Unsupported customer profile field.' }, 400);
      }
      const values = [];
      const sets = [];
      for (const key of keys) {
        if (key === 'display_name' || key === 'preferred_name') {
          const max = key === 'display_name' ? 120 : 80;
          if (body[key] !== null && (typeof body[key] !== 'string' || !body[key].trim() || body[key].trim().length > max)) {
            await client.query('ROLLBACK'); return json({ error: key + ' is invalid.' }, 400);
          }
          values.push(body[key] === null ? null : body[key].trim());
          sets.push(`${key} = ${values.length + 1}`);
          continue;
        }
        const preferences = body.ai_preferences;
        const preferenceColumns = {
          response_style: {
            column: 'ai_response_style',
            valid: (value) => ['concise', 'balanced', 'detailed'].includes(value),
          },
          proactive_assistance: {
            column: 'ai_proactive_assistance',
            valid: (value) => typeof value === 'boolean',
          },
          quiet_mode: {
            column: 'ai_quiet_mode',
            valid: (value) => typeof value === 'boolean',
          },
        };
        if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) {
          await client.query('ROLLBACK'); return json({ error: 'AI preferences must be an object.' }, 400);
        }
        const preferenceKeys = Object.keys(preferences);
        if (!preferenceKeys.length || preferenceKeys.some((field) => !Object.hasOwn(preferenceColumns, field))) {
          await client.query('ROLLBACK'); return json({ error: 'Unsupported AI preference.' }, 400);
        }
        for (const field of preferenceKeys) {
          const definition = preferenceColumns[field];
          const value = preferences[field];
          if (!definition.valid(value)) {
            await client.query('ROLLBACK'); return json({ error: 'AI preference ' + field + ' is invalid.' }, 400);
          }
          values.push(value);
          sets.push(`${definition.column} = ${values.length + 1}`);
        }
      }
      await client.query(
        `UPDATE public.customer_profiles SET ${sets.join(', ')}, updated_at = NOW() WHERE customer_id = $1`,
        [account.customer.id, ...values],
      );
    }
    const result = await client.query(
      `SELECT ca.id AS customer_id, ca.account_status, ca.created_at,
              cp.display_name, cp.preferred_name, cp.updated_at AS profile_updated_at,
              cp.ai_response_style, cp.ai_proactive_assistance, cp.ai_quiet_mode
       FROM public.customer_accounts ca JOIN public.customer_profiles cp ON cp.customer_id = ca.id
       WHERE ca.id = $1`, [account.customer.id],
    );
    const consent = await readAiConsent(client, account.customer.id);
    const row = result.rows[0];
    await client.query('COMMIT');
    return json({
      customer: row,
      ai_preferences: {
        response_style: row.ai_response_style,
        proactive_assistance: row.ai_proactive_assistance,
        quiet_mode: row.ai_quiet_mode,
      },
      ai_consent: consent,
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[customer-account] profile request failed', error?.code || null);
    return json({ error: 'Customer profile is temporarily unavailable.' }, 500);
  } finally { client.release(); }
}

const AI_CONSENT_PURPOSES = Object.freeze({
  ai_personalisation: 'personalisation',
  ai_persistent_memory: 'persistent_memory',
});
const AI_CONSENT_NOTICE_VERSION = 'simatu-ai-consent-v1';

async function readAiConsent(client, customerId) {
  const result = await client.query(
    `SELECT DISTINCT ON (purpose) purpose, decision, created_at
     FROM public.customer_consent_events
     WHERE customer_id = $1 AND purpose = ANY($2::text[])
     ORDER BY purpose, created_at DESC, id DESC`,
    [customerId, Object.keys(AI_CONSENT_PURPOSES)],
  );
  const state = {
    personalisation: { enabled: false, decision: null, updated_at: null },
    persistent_memory: { enabled: false, decision: null, updated_at: null },
  };
  for (const row of result.rows || []) {
    const key = AI_CONSENT_PURPOSES[row.purpose];
    if (!key) continue;
    state[key] = {
      enabled: row.decision === 'granted',
      decision: row.decision,
      updated_at: row.created_at,
    };
  }
  return state;
}

async function updateAiConsent(user, body) {
  const allowedKeys = new Set(['action', 'purpose', 'decision']);
  if (Object.keys(body).some((key) => !allowedKeys.has(key))
    || !Object.hasOwn(AI_CONSENT_PURPOSES, body.purpose)
    || !['granted', 'withdrawn', 'declined'].includes(body.decision)) {
    return json({ error: 'A valid AI consent purpose and decision are required.' }, 400);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const account = await ensureCustomer(client, user);
    if (account.error) {
      await client.query('ROLLBACK');
      return json({ error: account.error }, account.status);
    }
    await client.query(
      `INSERT INTO public.customer_consent_events
        (customer_id, store_id, purpose, channel, decision, collection_source, notice_version, created_at)
       VALUES ($1, NULL, $2, 'in_app', $3, 'customer_account_ai_controls', $4, clock_timestamp())`,
      [account.customer.id, body.purpose, body.decision, AI_CONSENT_NOTICE_VERSION],
    );
    const consent = await readAiConsent(client, account.customer.id);
    await client.query('COMMIT');
    return json({ updated: true, ai_consent: consent });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[customer-account] AI consent update failed', error?.code || null);
    return json({ error: 'AI consent settings are temporarily unavailable.' }, 500);
  } finally {
    client.release();
  }
}

async function claimOrder(body, user, verifiedPhone) {
  const orderNumber = typeof body?.order_number === 'string' ? body.order_number.trim() : '';
  if (!/^SM-[0-9]{6}-(?:[A-F0-9]{6}|[A-F0-9]{16})$/i.test(orderNumber)) return json({ error: 'Enter a valid order reference.' }, 400);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const order = await client.query(
      `SELECT id, order_number, customer_name, customer_phone, customer_id, subtotal, status, payment_status
       FROM public.marketplace_orders WHERE order_number = $1 FOR UPDATE`, [orderNumber],
    );
    if (!order.rowCount) { await client.query('ROLLBACK'); return json({ error: 'We could not verify that order against this account.' }, 404); }
    if (normalizeCustomerPhone(order.rows[0].customer_phone) !== verifiedPhone) {
      await client.query('ROLLBACK'); return json({ error: 'This order does not match the verified phone number.' }, 403);
    }
    const account = await ensureCustomer(client, user);
    if (account.error) { await client.query('ROLLBACK'); return json({ error: account.error }, account.status); }
    const current = order.rows[0].customer_id;
    if (current && current !== account.customer.id) {
      await client.query('ROLLBACK'); return json({ error: 'This order is already linked to another customer profile.' }, 409);
    }
    if (!current) {
      await client.query(
        `UPDATE public.customer_profiles
         SET display_name = COALESCE(display_name, $2), updated_at = NOW()
         WHERE customer_id = $1`, [account.customer.id, order.rows[0].customer_name],
      );
      await client.query(
        `INSERT INTO public.customer_transaction_claims(customer_id, auth_user_id, marketplace_order_id)
         VALUES($1, $2, $3)`, [account.customer.id, user.id, order.rows[0].id],
      );
      await client.query(
        `UPDATE public.marketplace_orders SET customer_id = $1, customer_linked_at = NOW(), updated_at = NOW()
         WHERE id = $2 AND customer_id IS NULL`, [account.customer.id, order.rows[0].id],
      );
    }
    await client.query('COMMIT');
    return json({ linked: true, already_linked: Boolean(current), order: {
      order_number: order.rows[0].order_number, subtotal: Number(order.rows[0].subtotal),
      status: order.rows[0].status, payment_status: order.rows[0].payment_status,
    } });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[customer-account] order claim failed', error?.code || null);
    return json({ error: 'We could not link this order right now.' }, 500);
  } finally { client.release(); }
}

export default async function handler(request) {
  if (!['GET', 'PATCH', 'POST'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  const auth = await requireVerifiedCustomer(request);
  if (auth.error) return json({ error: auth.error }, auth.status);
  try {
    if (request.method === 'GET') return await profile(auth.user);
    if (request.method === 'PATCH') {
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'A valid profile update is required.' }, 400);
      return await profile(auth.user, body);
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ error: 'A valid customer account action is required.' }, 400);
    }
    if (body.action === 'claim_marketplace_order') return await claimOrder(body, auth.user, auth.phone);
    if (body.action === 'set_ai_consent') return await updateAiConsent(auth.user, body);
    return json({ error: 'Unsupported customer account action.' }, 400);
  } catch (error) {
    console.error('[customer-account] request failed', error?.code || null);
    return json({ error: 'Customer account service is temporarily unavailable.' }, 500);
  }
}
