import { timingSafeEqual } from 'node:crypto';
import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

let pool;

function defaultPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: runtimeDatabaseUrl(),
      ssl: marketplaceDbSsl(),
      max: 1,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
  }
  return pool;
}

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function isAuthorized(request, secret) {
  if (!secret) return false;
  const supplied = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function createMarketplaceReservationExpiryHandler({
  env = process.env,
  getPool = defaultPool,
  logger = console,
} = {}) {
  return async function marketplaceReservationExpiry(request) {
    if (request.method !== 'GET') {
      return json({ error: 'Method not allowed.' }, 405);
    }

    const secret = env.CRON_SECRET;
    if (!secret) {
      logger.error('[marketplace-reservation-expiry] CRON_SECRET is not configured.');
      return json({ error: 'Scheduled operation is not configured.' }, 503);
    }
    if (!isAuthorized(request, secret)) {
      return json({ error: 'Unauthorized.' }, 401);
    }
    if (env.MARKETPLACE_RESERVATION_EXPIRY_ENABLED !== 'true') {
      logger.info('[marketplace-reservation-expiry] scheduled operation is disabled.');
      return json({ ok: true, skipped: true, reason: 'disabled' });
    }
    if (!env.SUPABASE_DB_RUNTIME_URL) {
      logger.error('[marketplace-reservation-expiry] database runtime is not configured.');
      return json({ error: 'Scheduled operation is not configured.' }, 503);
    }

    try {
      const result = await getPool().query(
        'SELECT public.expire_marketplace_inventory_reservations($1, NULL) AS expired_count',
        [25],
      );
      const expiredCount = Number(result.rows[0]?.expired_count || 0);
      logger.info('[marketplace-reservation-expiry] completed', JSON.stringify({ expiredCount }));
      return json({ ok: true, expiredCount });
    } catch (error) {
      logger.error('[marketplace-reservation-expiry] failed', error);
      return json({ error: 'Reservation expiry failed.' }, 500);
    }
  };
}

export default createMarketplaceReservationExpiryHandler();
