import { Pool } from 'pg';
import { canViewMarketplaceTestFixtures } from './_shared/marketplace-test-fixtures.mjs';
import { requireAdmin } from './_shared/auth.mjs';
import { handleServiceRequestRoute } from './_shared/service-request-operations.mjs';
import { handleProviderCommissionRoute } from './_shared/provider-commission-operations.mjs';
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
const transitions = Object.freeze({
  requested: ['confirmed', 'declined', 'cancelled'],
  confirmed: ['in_progress', 'cancelled', 'no_show'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
  declined: [],
  no_show: [],
});
const statuses = Object.keys(transitions);
const boundedInt = (value, fallback, max) => {
  const parsed = Number.parseInt(value || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
};

export function canTransitionProviderBooking(from, to) {
  return from === to || Boolean(transitions[from]?.includes(to));
}

export default async function handler(request) {
  if (!['GET', 'PATCH', 'POST'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);

  const url = new URL(request.url);
  const body = ['PATCH', 'POST'].includes(request.method)
    ? await request.json().catch(() => null)
    : {};
  const commissionResponse = await handleProviderCommissionRoute(request, pool);
  if (commissionResponse) return commissionResponse;
  const serviceRequestResponse = await handleServiceRequestRoute(request, pool, body);
  if (serviceRequestResponse) return serviceRequestResponse;
  if (request.method === 'POST') return json({ error: 'Unsupported provider booking action.' }, 400);

  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[provider-bookings] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);

  if (request.method === 'PATCH' && (!body || typeof body !== 'object' || Array.isArray(body))) {
    return json({ error: 'A valid booking update is required.' }, 400);
  }
  if (request.method === 'PATCH' && admin.role !== 'store_admin') {
    return json({ error: 'Only the assigned provider administrator can update service bookings.' }, 403);
  }

  const requestedStoreId = body?.storeId || url.searchParams.get('storeId');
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
      const status = url.searchParams.get('status') || 'all';
      if (status !== 'all' && !Object.hasOwn(transitions, status)) {
        return json({ error: 'Unsupported booking status filter.' }, 400);
      }
      const search = (url.searchParams.get('search') || '').trim().slice(0, 120);
      const limit = boundedInt(url.searchParams.get('limit'), 25, 100);
      const page = boundedInt(url.searchParams.get('page'), 1, 1000000);
      const offset = (page - 1) * limit;
      const result = await pool.query(`
        SELECT b.id, b.booking_number, b.store_id, b.service_id,
               s.name AS service_name, s.delivery_model, s.delivery_mode,
               b.customer_name, b.customer_email, b.customer_phone,
               b.starts_at, b.ends_at, b.timezone, b.status,
               b.amount_minor, b.currency_code, b.customer_note, b.internal_note,
               b.is_test_data, b.test_batch_id, b.created_at, b.updated_at,
               COUNT(*) OVER()::integer AS total_count
        FROM public.provider_service_bookings b
        JOIN public.provider_services s
          ON s.id = b.service_id AND s.store_id = b.store_id
        WHERE ($1::uuid IS NULL OR b.store_id = $1)
          AND ($2::boolean IS TRUE OR b.is_test_data IS FALSE)
          AND ($3::text = 'all' OR b.status = $3)
          AND ($4::text = '' OR
               b.booking_number ILIKE '%' || $4 || '%' OR
               b.customer_name ILIKE '%' || $4 || '%' OR
               COALESCE(b.customer_email, '') ILIKE '%' || $4 || '%' OR
               s.name ILIKE '%' || $4 || '%')
        ORDER BY b.starts_at DESC, b.created_at DESC
        LIMIT $5 OFFSET $6
      `, [storeId, canViewFixtures, status, search, limit, offset]);
      const total = result.rows[0]?.total_count ?? 0;
      const bookings = result.rows.map(({ total_count, ...booking }) => ({
        ...booking,
        allowed_next_statuses: transitions[booking.status] || [],
      }));
      return json({ bookings, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }, statuses });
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
        RETURNING id, booking_number, status, starts_at, ends_at, is_test_data, provider_id
      `, [body.status, body.bookingId, storeId]);
      await client.query(
        `INSERT INTO public.provider_service_booking_events
          (booking_id, provider_id, actor_type, actor_user_id, event_type,
           previous_status, next_status, event_payload)
         VALUES ($1,$2,'admin',$3,'booking.status_changed',$4,$5,'{}'::jsonb)`,
        [body.bookingId, updated.rows[0].provider_id, admin.id, current.rows[0].status, body.status],
      );
      await client.query('COMMIT');
      return json({ booking: updated.rows[0], allowed_next_statuses: transitions[body.status] || [] });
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
