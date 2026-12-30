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
  if (!['GET', 'PATCH'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[admin-provider-service-reviews] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'super_admin') return json({ error: 'Platform administrator access required.' }, 403);

  if (request.method === 'GET') {
    try {
      const result = await pool.query(
        "SELECT s.id, s.store_id, st.name AS provider_name, st.slug AS provider_slug, s.name, s.slug, s.description, s.delivery_model, s.delivery_mode, s.status, s.updated_at, s.service_category_slug, s.service_subcategory_slug, COALESCE(service_category.name, mc.name) AS category_name, service_subcategory.name AS subcategory_name FROM public.provider_services s JOIN public.stores st ON st.id = s.store_id JOIN public.marketplace_categories mc ON mc.id = s.marketplace_category_id LEFT JOIN public.service_taxonomy_categories service_category ON service_category.slug = s.service_category_slug LEFT JOIN public.service_taxonomy_subcategories service_subcategory ON service_subcategory.slug = s.service_subcategory_slug AND service_subcategory.category_slug = service_category.slug WHERE s.status = 'pending_review' ORDER BY s.updated_at ASC",
      );
      const canonical = await pool.query(
        `SELECT s.id, s.provider_id, p.provider_type, p.display_name AS provider_name,
                s.name, s.slug, s.description, s.delivery_model, s.delivery_mode,
                s.status, s.updated_at, s.service_category_slug, s.service_subcategory_slug,
                c.name AS category_name, sc.name AS subcategory_name,
                price.price_type, price.amount_minor, price.currency_code
         FROM public.provider_services s
         JOIN public.providers p ON p.id = s.provider_id
         JOIN public.service_taxonomy_categories c ON c.slug = s.service_category_slug
         LEFT JOIN public.service_taxonomy_subcategories sc
           ON sc.category_slug = c.slug AND sc.slug = s.service_subcategory_slug
         LEFT JOIN LATERAL (
           SELECT price_type, amount_minor, currency_code
           FROM public.provider_service_prices price
           WHERE price.service_id = s.id AND price.provider_id = s.provider_id
             AND price.is_active IS TRUE AND price.is_primary IS TRUE
           ORDER BY price.valid_from DESC LIMIT 1
         ) price ON TRUE
         WHERE s.status = 'pending_review'
         ORDER BY s.updated_at ASC`,
      );
      return json({ services: result.rows, canonicalServices: canonical.rows });
    } catch (error) {
      console.error('[admin-provider-service-reviews] queue failed', error?.code || error?.message);
      return json({ error: 'Provider service review queue is unavailable.' }, 500);
    }
  }

  const body = await request.json().catch(() => null);
  const serviceId = typeof body?.serviceId === 'string' ? body.serviceId : '';
  const decision = body?.decision;
  if (!uuidPattern.test(serviceId)) return json({ error: 'A valid serviceId is required.' }, 400);
  if (!['published', 'draft', 'suspended', 'retired'].includes(decision)) {
    return json({ error: 'Decision must be published, draft, suspended or retired.' }, 400);
  }

  try {
    const result = await pool.query(
      "UPDATE public.provider_services SET status = $2, updated_at = NOW() WHERE id = $1 AND (($2 IN ('published', 'draft') AND status = 'pending_review') OR ($2 = 'suspended' AND status = 'published') OR ($2 = 'published' AND status = 'suspended') OR ($2 = 'retired' AND status <> 'retired')) RETURNING id, store_id, provider_id, name, status, updated_at",
      [serviceId, decision],
    );
    if (!result.rowCount) return json({ error: 'Provider service not found or transition is not permitted.' }, 409);
    return json({ service: result.rows[0] });
  } catch (error) {
    if (error?.code === '23514' || error?.code === '23503') return json({ error: error.message }, 422);
    console.error('[admin-provider-service-reviews] decision failed', error?.code || error?.message);
    return json({ error: 'Unable to update provider service status.' }, 500);
  }
}
