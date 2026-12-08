import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});
const json = (data, status = 200, headers = {}) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'public, max-age=60, s-maxage=180, stale-while-revalidate=300', ...headers },
});
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function handler(request) {
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET' });
  const params = new URL(request.url).searchParams;
  const categoryId = params.get('categoryId') || null;
  const subcategoryId = params.get('subcategoryId') || null;
  const search = (params.get('q') || '').trim().slice(0, 100);
  const limitValue = Number(params.get('limit') || 24);
  const limit = Number.isInteger(limitValue) ? Math.min(50, Math.max(1, limitValue)) : 24;

  if (categoryId && !uuidPattern.test(categoryId)) return json({ error: 'Invalid categoryId.' }, 400, { 'Cache-Control': 'no-store' });
  if (subcategoryId && !uuidPattern.test(subcategoryId)) return json({ error: 'Invalid subcategoryId.' }, 400, { 'Cache-Control': 'no-store' });
  if (subcategoryId && !categoryId) return json({ error: 'categoryId is required with subcategoryId.' }, 400, { 'Cache-Control': 'no-store' });

  try {
    const sql = [
      'SELECT s.id AS service_id, s.slug AS service_slug, s.name AS service_name,',
      's.description AS service_description, s.delivery_model, s.delivery_mode,',
      's.duration_minutes, s.requires_approval, s.lead_time_minutes, s.booking_window_days,',
      's.capacity_per_slot, s.marketplace_category_id AS category_id,',
      'mc.name AS category_name, mc.slug AS category_slug,',
      's.marketplace_subcategory_id AS subcategory_id, msc.name AS subcategory_name,',
      'msc.slug AS subcategory_slug, st.id AS provider_id, st.slug AS provider_slug,',
      'p.display_name AS provider_name, p.short_description AS provider_short_description,',
      'p.description AS provider_description, p.logo_url AS provider_logo_url,',
      'p.cover_url AS provider_cover_url,',
      'CASE WHEN p.public_contact_enabled THEN p.contact_email ELSE NULL END AS public_contact_email,',
      'CASE WHEN p.public_contact_enabled THEN p.contact_phone ELSE NULL END AS public_contact_phone,',
      'CASE WHEN p.public_contact_enabled THEN p.website_url ELSE NULL END AS public_website_url,',
      "COALESCE((SELECT json_agg(json_build_object('id', price.id, 'price_type', price.price_type, 'amount_minor', price.amount_minor, 'minimum_amount_minor', price.minimum_amount_minor, 'maximum_amount_minor', price.maximum_amount_minor, 'currency_code', price.currency_code, 'billing_unit', price.billing_unit) ORDER BY price.is_primary DESC, price.created_at) FROM public.provider_service_prices price WHERE price.service_id = s.id AND price.is_active IS TRUE AND price.valid_from <= NOW() AND (price.valid_until IS NULL OR price.valid_until > NOW())), '[]'::json) AS prices,",
      "COALESCE((SELECT json_agg(json_build_object('url', media.media_url, 'alt_text', media.alt_text, 'caption', media.caption, 'sort_order', media.sort_order) ORDER BY media.sort_order) FROM public.provider_service_media media WHERE media.service_id = s.id), '[]'::json) AS media",
      'FROM public.provider_services s',
      'JOIN public.stores st ON st.id = s.store_id AND st.is_active IS TRUE',
      "JOIN public.store_provider_profiles p ON p.store_id = st.id AND p.profile_status = 'published'",
      "JOIN public.marketplace_categories mc ON mc.id = s.marketplace_category_id AND mc.is_active IS TRUE AND mc.publication_status = 'published' AND mc.audience_policy = 'general'",
      "JOIN public.store_marketplace_categories participation ON participation.store_id = st.id AND participation.marketplace_category_id = mc.id AND participation.participation_status = 'approved'",
      "LEFT JOIN public.marketplace_subcategories msc ON msc.id = s.marketplace_subcategory_id AND msc.is_active IS TRUE AND msc.publication_status = 'published'",
      "WHERE s.status = 'published' AND (s.marketplace_subcategory_id IS NULL OR (msc.is_active IS TRUE AND msc.publication_status = 'published'))",
      'AND ($1::uuid IS NULL OR s.marketplace_category_id = $1)',
      'AND ($2::uuid IS NULL OR s.marketplace_subcategory_id = $2)',
      "AND ($3::text = '' OR s.name ILIKE '%' || $3 || '%' OR s.description ILIKE '%' || $3 || '%' OR p.display_name ILIKE '%' || $3 || '%' OR p.short_description ILIKE '%' || $3 || '%')",
      'ORDER BY st.name, s.name LIMIT $4',
    ].join(' ');
    const result = await pool.query(sql, [categoryId, subcategoryId, search, limit]);
    return json({ services: result.rows });
  } catch (error) {
    console.error('[provider-discovery] query failed', error?.code || error?.message);
    return json({ error: 'Provider services are temporarily unavailable.' }, 500, { 'Cache-Control': 'no-store' });
  }
}
