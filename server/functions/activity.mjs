import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
import { requireAdmin } from './_shared/auth.mjs';
import { instrumentPgPool, poolSnapshot } from './_shared/pg-pool-telemetry.mjs';

const pool = instrumentPgPool(new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
}), 'activity');

function json(data, status = 200, requestId) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      ...(requestId ? { 'X-Request-ID': requestId } : {}),
    },
  });
}

export default async (request) => {
  const requestId = request.headers.get('x-request-id') || globalThis.crypto.randomUUID();
  const flowId = request.headers.get('x-admin-flow-id') || null;
  const requestStartedAt = Date.now();

  try {
    if (request.method !== 'GET') {
      return json({ error: 'Method not allowed.' }, 405, requestId);
    }

    const authStartedAt = Date.now();
    const admin = await requireAdmin(request, pool);
    console.info('[admin-data-timing]', JSON.stringify({
      requestId, flowId, endpoint: 'activity', stage: 'admin_authorization',
      durationMs: Date.now() - authStartedAt,
      outcome: admin ? 'authorized' : 'denied',
    }));

    if (!admin) return json({ error: 'Not authorised.' }, 401, requestId);

    let client;
    try {
      client = await pool.connect();
      const result = await client.query(
        `SELECT id,event_type,entity_type,entity_id,description,actor_email,metadata,created_at
         FROM public.admin_activity_log
         WHERE entity_type = 'admin'
         ORDER BY created_at DESC
         LIMIT 200`
      );
      return json({ activities: result.rows }, 200, requestId);
    } finally {
      client?.release();
    }
  } catch (error) {
    console.error('[activity] request failed', JSON.stringify({
      requestId, flowId, errorName: error?.name || 'UnknownError',
      totalDurationMs: Date.now() - requestStartedAt,
    }));
    return json({ error: 'Unable to retrieve activities.' }, 500, requestId);
  }
};
