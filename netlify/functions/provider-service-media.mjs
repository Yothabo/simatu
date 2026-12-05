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

export default async function handler(request) {
  if (!['GET', 'POST', 'DELETE'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[provider-service-media] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'store_admin') return json({ error: 'Only the assigned provider administrator may manage service media.' }, 403);

  const body = request.method === 'GET' ? {} : await request.json().catch(() => null);
  if (request.method !== 'GET' && (!body || typeof body !== 'object' || Array.isArray(body))) return json({ error: 'A valid media object is required.' }, 400);
  const serviceId = request.method === 'GET'
    ? new URL(request.url).searchParams.get('serviceId')
    : body.serviceId;
  if (typeof serviceId !== 'string' || !uuidPattern.test(serviceId)) return json({ error: 'A valid serviceId is required.' }, 400);

  const client = await pool.connect();
  try {
    if (request.method === 'GET') {
      const result = await client.query(
        'SELECT m.* FROM public.provider_service_media m JOIN public.provider_services s ON s.id = m.service_id WHERE m.service_id = $1 AND s.store_id = $2 ORDER BY m.sort_order',
        [serviceId, admin.store_id],
      );
      return json({ media: result.rows });
    }

    await client.query('BEGIN');
    const service = await client.query(
      'SELECT id, status FROM public.provider_services WHERE id = $1 AND store_id = $2 FOR UPDATE',
      [serviceId, admin.store_id],
    );
    if (!service.rowCount || service.rows[0].status !== 'draft') {
      await client.query('ROLLBACK');
      return json({ error: 'Only a draft service can have its media changed.' }, 409);
    }

    if (request.method === 'POST') {
      const mediaUrl = typeof body.mediaUrl === 'string' ? body.mediaUrl.trim() : '';
      const altText = typeof body.altText === 'string' ? body.altText.trim() : '';
      const caption = typeof body.caption === 'string' ? body.caption.trim() : null;
      const sortOrder = Number.isInteger(body.sortOrder) ? body.sortOrder : 0;
      if (!/^https:\/\/\S{1,2040}$/i.test(mediaUrl) || !altText || altText.length > 250 || (caption && caption.length > 500) || sortOrder < 0 || sortOrder > 1000) {
        await client.query('ROLLBACK');
        return json({ error: 'Media URL, alt text, caption or sort order is invalid.' }, 400);
      }
      const inserted = await client.query(
        'INSERT INTO public.provider_service_media (service_id, media_url, alt_text, caption, sort_order) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [serviceId, mediaUrl, altText, caption, sortOrder],
      );
      await client.query('COMMIT');
      return json({ media: inserted.rows[0] }, 201);
    }

    const mediaId = typeof body.mediaId === 'string' ? body.mediaId : '';
    if (!uuidPattern.test(mediaId)) {
      await client.query('ROLLBACK');
      return json({ error: 'A valid mediaId is required.' }, 400);
    }
    const removed = await client.query(
      'DELETE FROM public.provider_service_media WHERE id = $1 AND service_id = $2 RETURNING id',
      [mediaId, serviceId],
    );
    if (!removed.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Service media not found.' }, 404);
    }
    await client.query('COMMIT');
    return json({ removed: removed.rows[0].id });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error?.code === '23505' || error?.code === '23514') return json({ error: 'The media item conflicts with the service media rules.' }, 409);
    console.error('[provider-service-media] request failed', error?.code || error?.message);
    return json({ error: 'Service media is temporarily unavailable.' }, 500);
  } finally {
    client.release();
  }
}
