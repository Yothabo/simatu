import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 1,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

export default async (request) => {
  if (!process.env.SUPABASE_DB_RUNTIME_URL) {
    throw new Error('Marketplace reservation expiry is not configured.');
  }

  const event = await request.json();
  if (!event?.next_run || Number.isNaN(Date.parse(event.next_run))) {
    throw new Error('Invalid scheduled invocation payload.');
  }

  const result = await pool.query(
    'SELECT public.expire_marketplace_inventory_reservations($1, NULL) AS expired_count',
    [25],
  );

  const expiredCount = Number(result.rows[0]?.expired_count || 0);
  console.info('[marketplace-reservation-expiry] completed', JSON.stringify({
    nextRun: event.next_run,
    expiredCount,
  }));

  return new Response(null, { status: 204 });
};

export const config = {
  schedule: '*/5 * * * *',
};
