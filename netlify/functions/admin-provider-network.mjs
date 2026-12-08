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

export default async function handler(request) {
  if (request.method !== 'GET') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[admin-provider-network] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }

  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'super_admin') {
    return json({ error: 'Platform administrator access is required.' }, 403);
  }

  try {
    const result = await pool.query(`
      SELECT
        s.id AS store_id,
        s.name AS store_name,
        s.slug AS store_slug,
        s.is_active AS store_is_active,
        s.created_at AS store_created_at,
        p.display_name,
        p.short_description,
        p.profile_status,
        p.updated_at AS profile_updated_at,
        COALESCE(categories.items, '[]'::json) AS categories,
        COALESCE(services.total, 0)::integer AS services_total,
        COALESCE(services.draft, 0)::integer AS services_draft,
        COALESCE(services.pending_review, 0)::integer AS services_pending_review,
        COALESCE(services.published, 0)::integer AS services_published,
        COALESCE(services.suspended, 0)::integer AS services_suspended
      FROM public.stores s
      INNER JOIN public.store_provider_profiles p ON p.store_id = s.id
      LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object(
          'id', mc.id,
          'name', mc.name,
          'slug', mc.slug,
          'is_primary', smc.is_primary,
          'participation_status', smc.participation_status
        ) ORDER BY smc.is_primary DESC, mc.sort_order, mc.name) AS items
        FROM public.store_marketplace_categories smc
        JOIN public.marketplace_categories mc ON mc.id = smc.marketplace_category_id
        WHERE smc.store_id = s.id
      ) categories ON TRUE
      LEFT JOIN LATERAL (
        SELECT
          COUNT(*) AS total,
          COUNT(*) FILTER (WHERE status = 'draft') AS draft,
          COUNT(*) FILTER (WHERE status = 'pending_review') AS pending_review,
          COUNT(*) FILTER (WHERE status = 'published') AS published,
          COUNT(*) FILTER (WHERE status = 'suspended') AS suspended
        FROM public.provider_services
        WHERE store_id = s.id
      ) services ON TRUE
      WHERE p.profile_status IN ('pending_review', 'published', 'suspended')
         OR EXISTS (
           SELECT 1
           FROM public.provider_services provider_service
           WHERE provider_service.store_id = s.id
         )
      ORDER BY s.is_active DESC, p.updated_at DESC NULLS LAST, s.name ASC
    `);

    return json({ providers: result.rows });
  } catch (error) {
    console.error('[admin-provider-network] listing failed', {
      code: error?.code || null,
      message: error?.message || 'Unknown database error',
    });
    return json({ error: 'Unable to load the service network.' }, 500);
  }
}
