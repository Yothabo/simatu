import { Pool } from 'pg';
import { canViewMarketplaceTestFixtures } from './_shared/marketplace-test-fixtures.mjs';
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
const transitions = {
  requested: ['confirmed', 'declined', 'cancelled'],
  confirmed: ['in_progress', 'cancelled', 'no_show'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
  declined: [],
  no_show: [],
};

export function canTransitionProviderBooking(from, to) {
  return from === to || Boolean(transitions[from]?.includes(to));
}

function resolveStore(admin, request, body = {}) {
  if (admin.role === 'store_admin') return admin.store_id;
  const candidate = body.storeId || new URL(request.url).searchParams.get('storeId');
  return typeof candidate === 'string' && uuidPattern.test(candidate) ? candidate : null;
}

export default async function handler(request) {
  if (!['GET', 'PATCH'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);

  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[provider-bookings] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);

  const body = request.method === 'GET' ? {} : await request.json().catch(() => null);
  if (request.method === 'PATCH' && (!body || typeof body !== 'object' || Array.isArray(body))) {
    return json({ error: 'A valid booking update is required.' }, 400);
  }
  if (request.method === 'PATCH' && admin.role !== 'store_admin') {
    return json({ error: 'Only the assigned provider administrator can update service bookings.' }, 403);
  }

  const requestedStoreId = body?.storeId || new URL(request.url).searchParams.get('storeId');
  const storeId = admin.role === 'store_admin' ? admin.store_id : requestedStoreId;
  if (admin.role === 'store_admin' && (!storeId || !uuidPattern.test(storeId))) {
    return json({ error: 'A valid provider store is required.' }, 400);
  }
  if (admin.role === 'super_admin' && requestedStoreId && !uuidPattern.test(requestedStoreId)) {
    return json({ error: 'storeId must be a valid UUID.' }, 400);
  }
  const canViewFixtures = canViewMarketplaceTestFixtures();

  try {
    if (request.method === 'GET') {
      const result = await pool.query(`
        SELECT b.id, b.booking_number, b.store_id, b.service_id,
               s.name AS service_name, s.delivery_model, s.delivery_mode,
               b.customer_name, b.customer_email, b.customer_phone,
               b.starts_at, b.ends_at, b.timezone, b.status,
               b.amount_minor, b.currency_code, b.customer_note, b.internal_note,
               b.is_test_data, b.test_batch_id, b.created_at, b.updated_at
        FROM public.provider_service_bookings b
        JOIN public.provider_services s
          ON s.id = b.service_id AND s.store_id = b.store_id
        WHERE ($1::uuid IS NULL OR b.store_id = $1)
          AND ($2::boolean IS TRUE OR b.is_test_data IS FALSE)
        ORDER BY b.starts_at DESC, b.created_at DESC
      `, [storeId, canViewFixtures]);
      return json({ bookings: result.rows });
    }

    if (body.action !== 'update_status') return json({ error: 'Unsupported booking action.' }, 400);
    if (!uuidPattern.test(String(body.bookingId || ''))) return json({ error: 'A valid bookingId is required.' }, 400);
    if (!Object.hasOwn(transitions, body.status)) return json({ error: 'A supported booking status is required.' }, 400);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const current = await client.query(`
        SELECT id, status, is_test_data
        FROM public.provider_service_bookings
        WHERE id = $1 AND store_id = $2
          AND ($3::boolean IS TRUE OR is_test_data IS FALSE)
        FOR UPDATE
      `, [body.bookingId, storeId, canViewFixtures]);
      if (!current.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'Booking not found for this provider.' }, 404);
      }
      if (!canTransitionProviderBooking(current.rows[0].status, body.status)) {
        await client.query('ROLLBACK');
        return json({ error: 'This booking status transition is not permitted.' }, 409);
      }
      const updated = await client.query(`
        UPDATE public.provider_service_bookings
        SET status = $1, updated_at = NOW()
        WHERE id = $2 AND store_id = $3
        RETURNING id, booking_number, status, starts_at, ends_at, is_test_data
      `, [body.status, body.bookingId, storeId]);
      await client.query('COMMIT');
      return json({ booking: updated.rows[0] });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('[provider-bookings] request failed', error?.code || error?.message);
    return json({ error: 'Unable to process provider bookings.' }, 500);
  }
}
