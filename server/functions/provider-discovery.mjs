import { Pool } from 'pg';
import { canViewMarketplaceTestFixtures } from './_shared/marketplace-test-fixtures.mjs';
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
  headers: { 'Cache-Control': 'public, max-age=30, s-maxage=90, stale-while-revalidate=180', ...headers },
});
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validInstant = (value) => !value || (value.length <= 40 && !Number.isNaN(Date.parse(value)));

export default async function handler(request) {
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET' });
  const params = new URL(request.url).searchParams;
  const serviceId = params.get('serviceId') || null;
  const categorySlug = params.get('categorySlug') || null;
  const subcategorySlug = params.get('subcategorySlug') || null;
  const search = (params.get('q') || '').trim().slice(0, 100);
  const deliveryMode = params.get('deliveryMode') || null;
  const requestedAt = params.get('requestedAt') || null;
  const windowEnd = params.get('windowEnd') || null;
  const latitude = params.has('latitude') ? Number(params.get('latitude')) : null;
  const longitude = params.has('longitude') ? Number(params.get('longitude')) : null;
  const radiusKm = params.has('radiusKm') ? Number(params.get('radiusKm')) : null;
  const limitValue = Number(params.get('limit') || 24);
  const limit = Number.isInteger(limitValue) ? Math.min(50, Math.max(1, limitValue)) : 24;

  if (serviceId && !uuidPattern.test(serviceId)) return json({ error: 'Invalid serviceId.' }, 400, { 'Cache-Control': 'no-store' });
  if (categorySlug && !slugPattern.test(categorySlug)) return json({ error: 'Invalid categorySlug.' }, 400, { 'Cache-Control': 'no-store' });
  if (subcategorySlug && !slugPattern.test(subcategorySlug)) return json({ error: 'Invalid subcategorySlug.' }, 400, { 'Cache-Control': 'no-store' });
  if (subcategorySlug && !categorySlug) return json({ error: 'categorySlug is required with subcategorySlug.' }, 400, { 'Cache-Control': 'no-store' });
  if (deliveryMode && !['at_provider', 'at_customer', 'remote', 'venue', 'hybrid'].includes(deliveryMode)) return json({ error: 'Invalid deliveryMode.' }, 400, { 'Cache-Control': 'no-store' });
  if (!validInstant(requestedAt) || !validInstant(windowEnd) || (requestedAt && windowEnd && Date.parse(windowEnd) <= Date.parse(requestedAt))) return json({ error: 'Invalid requested time window.' }, 400, { 'Cache-Control': 'no-store' });
  if ((latitude !== null || longitude !== null) && (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)) return json({ error: 'A valid latitude and longitude pair is required.' }, 400, { 'Cache-Control': 'no-store' });
  if (radiusKm !== null && (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 100)) return json({ error: 'radiusKm must be between 1 and 100.' }, 400, { 'Cache-Control': 'no-store' });
  if (radiusKm !== null && latitude === null) return json({ error: 'radiusKm requires latitude and longitude.' }, 400, { 'Cache-Control': 'no-store' });
  if ((latitude === null) !== (longitude === null)) return json({ error: 'latitude and longitude must be supplied together.' }, 400, { 'Cache-Control': 'no-store' });

  try {
    const result = await pool.query(`
      SELECT
        s.id AS service_id, s.slug AS service_slug, s.name AS service_name,
        s.description AS service_description, s.delivery_model, s.delivery_mode,
        s.duration_minutes, s.requires_approval, s.lead_time_minutes, s.booking_window_days,
        s.service_category_slug AS category_slug, category.name AS category_name,
        s.service_subcategory_slug AS subcategory_slug, subcategory.name AS subcategory_name,
        p.id AS provider_id, NULL::text AS provider_slug,
        profile.display_name AS provider_name,
        profile.display_name AS provider_display_name,
        profile.short_description AS provider_short_description,
        profile.description AS provider_description, profile.logo_url AS provider_logo_url,
        profile.cover_url AS provider_cover_url,
        COALESCE((
          SELECT json_agg(json_build_object(
            'id', price.id, 'price_type', price.price_type, 'amount_minor', price.amount_minor,
            'minimum_amount_minor', price.minimum_amount_minor, 'maximum_amount_minor', price.maximum_amount_minor,
            'currency_code', price.currency_code, 'billing_unit', price.billing_unit
          ) ORDER BY price.is_primary DESC, price.created_at)
          FROM public.provider_service_prices price
          WHERE price.service_id = s.id AND price.is_active IS TRUE
            AND price.valid_from <= NOW() AND (price.valid_until IS NULL OR price.valid_until > NOW())
        ), '[]'::json) AS prices,
        COALESCE((
          SELECT json_agg(json_build_object(
            'url', media.media_url, 'alt_text', media.alt_text,
            'caption', media.caption, 'sort_order', media.sort_order
          ) ORDER BY media.sort_order)
          FROM public.provider_service_media media WHERE media.service_id = s.id
        ), '[]'::json) AS media,
        (category.booking_request_enabled AND COALESCE(subcategory.booking_request_enabled, TRUE)) AS booking_request_enabled,
        (category.waitlist_enabled AND COALESCE(subcategory.waitlist_enabled, TRUE)) AS waitlist_enabled,
        (s.negotiation_enabled AND category.negotiation_enabled
          AND COALESCE(subcategory.negotiation_enabled, TRUE)) AS negotiation_enabled,
        EXISTS (
          SELECT 1 FROM public.service_availability_rules availability
          WHERE availability.service_id = s.id AND availability.provider_id = s.provider_id
            AND availability.is_active IS TRUE
        ) AS availability_schedule_configured,
        NULL::timestamptz AS soonest_suitable_slot,
        NULL::numeric AS distance_km,
        NULL::numeric AS average_rating,
        0::integer AS rating_count,
        CASE WHEN EXISTS (
          SELECT 1 FROM public.provider_service_bookings booking
          WHERE booking.provider_id = p.id AND booking.is_test_data IS FALSE
            AND booking.status = 'completed'
        ) THEN 'has_completed_live_bookings' ELSE 'no_completed_live_bookings' END AS provider_experience_state
      FROM public.provider_services s
      JOIN public.providers p ON p.id = s.provider_id AND p.status = 'approved'
      JOIN public.provider_profiles profile
        ON profile.provider_id = p.id AND profile.profile_status = 'published'
      JOIN public.provider_service_taxonomy_categories participation
        ON participation.provider_id = p.id
       AND participation.category_slug = s.service_category_slug
       AND participation.participation_status = 'approved'
      JOIN public.service_taxonomy_categories category
        ON category.slug = s.service_category_slug
       AND category.discovery_visible IS TRUE
      LEFT JOIN public.service_taxonomy_subcategories subcategory
        ON subcategory.slug = s.service_subcategory_slug
       AND subcategory.category_slug = category.slug
      WHERE s.status = 'published'
        AND s.service_category_slug IS NOT NULL
        AND category.service_publishing_enabled IS TRUE
        AND (s.service_subcategory_slug IS NULL OR (
          subcategory.slug IS NOT NULL
          AND subcategory.discovery_visible IS TRUE
          AND subcategory.service_publishing_enabled IS TRUE
        ))
        AND ($1::uuid IS NULL OR s.id = $1)
        AND ($2::text IS NULL OR category.slug = $2)
        AND ($3::text IS NULL OR subcategory.slug = $3)
        AND ($4::text IS NULL OR s.delivery_mode = $4 OR s.delivery_mode = 'hybrid')
        AND ($5::text = '' OR s.name ILIKE '%' || $5 || '%'
          OR s.description ILIKE '%' || $5 || '%'
          OR profile.display_name ILIKE '%' || $5 || '%'
          OR profile.short_description ILIKE '%' || $5 || '%')
        AND EXISTS (
          SELECT 1 FROM public.provider_service_prices price
          WHERE price.service_id = s.id AND price.is_active IS TRUE
            AND price.valid_from <= NOW()
            AND (price.valid_until IS NULL OR price.valid_until > NOW())
        )
        AND ($8::boolean IS TRUE OR s.slug NOT LIKE 'test-%')
      ORDER BY
        CASE WHEN EXISTS (
          SELECT 1 FROM public.service_availability_rules availability
          WHERE availability.service_id = s.id AND availability.provider_id = s.provider_id
            AND availability.is_active IS TRUE
        ) THEN 0 ELSE 1 END,
        md5(s.id::text || date_trunc('day', NOW())::date::text || COALESCE($6::text, ''))
      LIMIT $7
    `, [serviceId, categorySlug, subcategorySlug, deliveryMode, search, requestedAt || '', limit, canViewMarketplaceTestFixtures()]);`, [serviceId, categorySlug, subcategorySlug, deliveryMode, search, requestedAt || '', limit, canViewMarketplaceTestFixtures()]);

    return json({
      services: result.rows.map((row) => ({
        ...row,
        availability_state: row.availability_schedule_configured ? 'schedule_configured_unverified' : 'unknown',
        availability_note: 'A configured weekly schedule is not a confirmed live slot. Contact/booking confirmation is required.',
        location_match_state: latitude === null ? 'not_requested' : 'not_calculated',
      })),
      matching: {
        requested_time_window: requestedAt ? { starts_at: requestedAt, ends_at: windowEnd } : null,
        proximity: latitude === null ? null : { radius_km: radiusKm, distance_calculated: false },
        ordering: ['eligibility', 'schedule_configuration', 'deterministic_daily_rotation'],
      },
    });
  } catch (error) {
    console.error('[provider-discovery] query failed', error?.code || error?.message);
    return json({ error: 'Provider services are temporarily unavailable.' }, 500, { 'Cache-Control': 'no-store' });
  }
}
