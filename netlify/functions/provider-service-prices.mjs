import { Pool } from 'pg';
import { requireAdmin } from './_shared/auth.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});
const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const priceTypes = ['fixed', 'starting_at', 'hourly', 'per_person', 'package', 'recurring', 'quote_required', 'free'];
const billingUnits = ['session', 'hour', 'person', 'visit', 'project', 'month', 'package'];

export default async function handler(request) {
  if (!['GET', 'POST', 'PATCH'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[provider-service-prices] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'store_admin') return json({ error: 'Only the assigned provider administrator may manage service prices.' }, 403);

  const body = request.method === 'GET' ? {} : await request.json().catch(() => null);
  if (request.method !== 'GET' && (!body || typeof body !== 'object' || Array.isArray(body))) return json({ error: 'A valid price object is required.' }, 400);
  const serviceId = request.method === 'GET'
    ? new URL(request.url).searchParams.get('serviceId')
    : body.serviceId;
  if (typeof serviceId !== 'string' || !uuidPattern.test(serviceId)) return json({ error: 'A valid serviceId is required.' }, 400);

  const client = await pool.connect();
  try {
    if (request.method === 'GET') {
      const result = await client.query(
        'SELECT p.* FROM public.provider_service_prices p JOIN public.provider_services s ON s.id = p.service_id WHERE p.service_id = $1 AND s.store_id = $2 ORDER BY p.is_primary DESC, p.created_at',
        [serviceId, admin.store_id],
      );
      return json({ prices: result.rows });
    }

    await client.query('BEGIN');
    const service = await client.query(
      'SELECT id, status FROM public.provider_services WHERE id = $1 AND store_id = $2 FOR UPDATE',
      [serviceId, admin.store_id],
    );
    if (!service.rowCount || service.rows[0].status !== 'draft') {
      await client.query('ROLLBACK');
      return json({ error: 'Only a draft service can have its catalogue prices changed.' }, 409);
    }

    if (request.method === 'POST') {
      const type = body.priceType;
      const currency = body.currencyCode;
      const amount = body.amountMinor ?? null;
      if (!priceTypes.includes(type)) {
        await client.query('ROLLBACK');
        return json({ error: 'Unsupported priceType.' }, 400);
      }
      if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
        await client.query('ROLLBACK');
        return json({ error: 'currencyCode must be a three-letter uppercase code.' }, 400);
      }
      for (const field of ['amountMinor', 'minimumAmountMinor', 'maximumAmountMinor']) {
        if (body[field] != null && (!Number.isSafeInteger(body[field]) || body[field] < 0)) {
          await client.query('ROLLBACK');
          return json({ error: 'Price amounts must be non-negative integers.' }, 400);
        }
      }
      if (type === 'quote_required' && ['amountMinor', 'minimumAmountMinor', 'maximumAmountMinor'].some((field) => body[field] != null)) {
        await client.query('ROLLBACK');
        return json({ error: 'Quote-required pricing must not include an amount.' }, 400);
      }
      if (type === 'free' && (body.amountMinor !== 0 || body.minimumAmountMinor != null || body.maximumAmountMinor != null)) {
        await client.query('ROLLBACK');
        return json({ error: 'Free pricing must use an amount of zero.' }, 400);
      }
      if (!['quote_required', 'free'].includes(type) && body.amountMinor == null) {
        await client.query('ROLLBACK');
        return json({ error: 'An amount is required for this price type.' }, 400);
      }
      if (body.minimumAmountMinor != null && body.maximumAmountMinor != null && body.maximumAmountMinor < body.minimumAmountMinor) {
        await client.query('ROLLBACK');
        return json({ error: 'Maximum price cannot be lower than minimum price.' }, 400);
      }
      if (body.billingUnit != null && !billingUnits.includes(body.billingUnit)) {
        await client.query('ROLLBACK');
        return json({ error: 'Unsupported billingUnit.' }, 400);
      }
      if (body.isPrimary !== false) {
        await client.query('UPDATE public.provider_service_prices SET is_primary = FALSE WHERE service_id = $1 AND is_active IS TRUE', [serviceId]);
      }
      const inserted = await client.query(
        'INSERT INTO public.provider_service_prices (service_id, price_type, amount_minor, minimum_amount_minor, maximum_amount_minor, currency_code, billing_unit, is_primary) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
        [serviceId, type, amount, body.minimumAmountMinor ?? null, body.maximumAmountMinor ?? null, currency, body.billingUnit ?? null, body.isPrimary !== false],
      );
      await client.query('COMMIT');
      return json({ price: inserted.rows[0] }, 201);
    }

    const priceId = typeof body.priceId === 'string' ? body.priceId : '';
    if (!uuidPattern.test(priceId) || typeof body.isActive !== 'boolean') {
      await client.query('ROLLBACK');
      return json({ error: 'A valid priceId and boolean isActive are required.' }, 400);
    }
    if (body.isPrimary === true) {
      await client.query('UPDATE public.provider_service_prices SET is_primary = FALSE WHERE service_id = $1 AND is_active IS TRUE', [serviceId]);
    }
    const updated = await client.query(
      'UPDATE public.provider_service_prices SET is_active = $3, is_primary = CASE WHEN $4::boolean IS NULL THEN (is_primary AND $3) ELSE ($4 AND $3) END, updated_at = NOW() WHERE id = $1 AND service_id = $2 RETURNING *',
      [priceId, serviceId, body.isActive, body.isPrimary === undefined ? null : body.isPrimary],
    );
    if (!updated.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Service price not found.' }, 404);
    }
    await client.query('COMMIT');
    return json({ price: updated.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error?.code === '23514') return json({ error: 'The supplied price values are invalid.' }, 400);
    console.error('[provider-service-prices] request failed', error?.code || error?.message);
    return json({ error: 'Service pricing is temporarily unavailable.' }, 500);
  } finally {
    client.release();
  }
}
