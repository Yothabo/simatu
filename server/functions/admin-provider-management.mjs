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
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses = new Set(['unverified', 'pending', 'verified', 'rejected', 'suspended']);

async function listProviders() {
  const result = await pool.query(
    `SELECT
       p.id, u.email, p.display_name, p.bio, p.avatar_url, p.verification_status,
       p.is_discoverable, p.accepts_new_enquiries, p.created_at, p.updated_at,
       COALESCE((
         SELECT json_agg(json_build_object(
           'id', s.id, 'category_slug', c.slug, 'category_name', c.name,
           'subcategory_slug', sc.slug, 'subcategory_name', sc.name,
           'title', s.title, 'description', s.description,
           'capability_terms', s.capability_terms, 'service_mode', s.service_mode,
           'is_active', s.is_active, 'accepts_new_enquiries', s.accepts_new_enquiries,
           'booking_enabled', s.booking_enabled,
           'coverage', COALESCE((
             SELECT json_agg(json_build_object(
               'id', cov.id, 'area_label', cov.area_label, 'city', cov.city,
               'province', cov.province, 'country_code', cov.country_code,
               'radius_km', cov.radius_km, 'is_active', cov.is_active
             ) ORDER BY cov.area_label)
             FROM public.provider_service_coverage cov WHERE cov.provider_service_id=s.id
           ), '[]'::json)
         ) ORDER BY c.sort_order, sc.sort_order, s.created_at)
         FROM public.provider_services s
         JOIN public.moodboard_categories c ON c.id=s.category_id
         JOIN public.moodboard_subcategories sc ON sc.id=s.subcategory_id
         WHERE s.provider_id=p.id
       ), '[]'::json) AS services
     FROM public.service_provider_profiles p
     LEFT JOIN auth.users u ON u.id=p.id
     ORDER BY
       CASE p.verification_status WHEN 'pending' THEN 0 WHEN 'unverified' THEN 1 ELSE 2 END,
       p.created_at DESC
     LIMIT 500`,
  );
  return json({ providers: result.rows });
}

async function updateProvider(body, admin) {
  const providerId = typeof body.provider_id === 'string' ? body.provider_id.trim() : '';
  const status = body.verification_status;
  const discoverable = body.is_discoverable;
  const accepts = body.accepts_new_enquiries;
  const serviceUpdates = body.services === undefined ? [] : body.services;
  if (!uuid.test(providerId) || !statuses.has(status)
    || typeof discoverable !== 'boolean' || typeof accepts !== 'boolean'
    || !Array.isArray(serviceUpdates) || serviceUpdates.length > 100) {
    return json({ error: 'Provider approval details are invalid.' }, 400);
  }
  if (discoverable && status !== 'verified') {
    return json({ error: 'Only verified providers can be made discoverable.' }, 400);
  }

  const seen = new Set();
  for (const service of serviceUpdates) {
    if (!service || !uuid.test(String(service.id || ''))
      || seen.has(service.id)
      || typeof service.is_active !== 'boolean'
      || typeof service.accepts_new_enquiries !== 'boolean'
      || typeof service.booking_enabled !== 'boolean') {
      return json({ error: 'Service activation details are invalid.' }, 400);
    }
    seen.add(service.id);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const profile = await client.query(
      `UPDATE public.service_provider_profiles
       SET verification_status=$2,
           is_discoverable=$3,
           accepts_new_enquiries=$4,
           updated_at=now()
       WHERE id=$1
       RETURNING id, display_name, verification_status, is_discoverable, accepts_new_enquiries`,
      [providerId, status, discoverable && status === 'verified', accepts],
    );
    if (!profile.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Provider profile not found.' }, 404);
    }

    for (const service of serviceUpdates) {
      const result = await client.query(
        `UPDATE public.provider_services
         SET is_active=$3,
             accepts_new_enquiries=($4 AND $3 AND $5),
             booking_enabled=($6 AND $3 AND $5),
             updated_at=now()
         WHERE id=$1 AND provider_id=$2
         RETURNING id`,
        [
          service.id,
          providerId,
          service.is_active,
          service.accepts_new_enquiries,
          status === 'verified' && discoverable && accepts,
          service.booking_enabled,
        ],
      );
      if (!result.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'One or more services do not belong to this provider.' }, 400);
      }
    }

    await client.query('COMMIT');
    console.info('[admin-provider-management] provider updated', JSON.stringify({
      adminId: admin.id,
      providerId,
      verificationStatus: status,
      serviceCount: serviceUpdates.length,
    }));
    return json({ provider: profile.rows[0], updatedServices: serviceUpdates.length });
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    console.error('[admin-provider-management] update failed', error?.code || error?.message || 'unknown');
    return json({ error: 'Provider approval could not be saved.' }, 503);
  } finally {
    client.release();
  }
}

export default async (request) => {
  let admin;
  try { admin = await requireAdmin(request, pool); }
  catch (error) {
    console.error('[admin-provider-management] auth failed', error?.message || 'unknown');
    return json({ error: 'Administrator authentication is unavailable.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'super_admin') return json({ error: 'Only the platform Super Admin may manage provider publication.' }, 403);

  if (request.method === 'GET') {
    try { return await listProviders(); }
    catch (error) {
      console.error('[admin-provider-management] list failed', error?.code || error?.message || 'unknown');
      return json({ error: 'Provider records could not be loaded.' }, 503);
    }
  }
  if (request.method !== 'PATCH') return json({ error: 'Method not allowed.' }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'A valid JSON body is required.' }, 400); }
  try { return await updateProvider(body, admin); }
  catch (error) {
    console.error('[admin-provider-management] update setup failed', error?.code || error?.message || 'unknown');
    return json({ error: 'Provider approval could not be saved.' }, 503);
  }
};
