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
      const fields = ['display_name', 'preferred_name'];
      const keys = Object.keys(body);
      if (!keys.length || keys.some((key) => !fields.includes(key))) {
        await client.query('ROLLBACK'); return json({ error: 'Only optional display_name and preferred_name fields may be updated.' }, 400);
      }
      for (const key of keys) {
        const max = key === 'display_name' ? 120 : 80;
        if (body[key] !== null && (typeof body[key] !== 'string' || !body[key].trim() || body[key].trim().length > max)) {
          await client.query('ROLLBACK'); return json({ error: key + ' is invalid.' }, 400);
        }
      }
      const values = keys.map((key) => body[key] === null ? null : body[key].trim());
      const sets = keys.map((key, i) => `${key} = $${i + 2}`);
      await client.query(`UPDATE public.customer_profiles SET ${sets.join(', ')}, updated_at = NOW() WHERE customer_id = $1`, [account.customer.id, ...values]);
    }
    const result = await client.query(
      `SELECT ca.id AS customer_id, ca.account_status, ca.created_at,
              cp.display_name, cp.preferred_name, cp.updated_at AS profile_updated_at
       FROM public.customer_accounts ca JOIN public.customer_profiles cp ON cp.customer_id = ca.id
       WHERE ca.id = $1`, [account.customer.id],
    );
    await client.query('COMMIT');
    return json({ customer: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[customer-account] profile request failed', error?.code || null);
    return json({ error: 'Customer profile is temporarily unavailable.' }, 500);
  } finally { client.release(); }
}

async function claimOrder(request, user, verifiedPhone) {
  const body = await request.json().catch(() => null);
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
    const body = await request.clone().json().catch(() => null);
    if (body?.action !== 'claim_marketplace_order') return json({ error: 'Unsupported customer account action.' }, 400);
    return await claimOrder(request, auth.user, auth.phone);
  } catch (error) {
    console.error('[customer-account] request failed', error?.code || null);
    return json({ error: 'Customer account service is temporarily unavailable.' }, 500);
  }
}
