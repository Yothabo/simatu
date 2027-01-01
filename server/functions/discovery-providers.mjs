import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
import {
  PROVIDER_DISCOVERY_CTE,
  consumeDiscoveryRateLimit,
  json,
  verifyDiscoveryToken,
} from './_shared/provider-discovery.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

export default async function discoveryProviders(request) {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'A discovery token is required.' }, 400);
  const input = verifyDiscoveryToken(typeof body.token === 'string' ? body.token : '');
  if (!input) return json({ error: 'This discovery session has expired. Search again to refresh the results.' }, 410);

  const page = body.page === undefined ? 1 : Number(body.page);
  const pageSize = body.pageSize === undefined ? 20 : Number(body.pageSize);
  if (!Number.isInteger(page) || page < 1 || page > 100 ||
      !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 20) {
    return json({ error: 'Choose a valid results page.' }, 400);
  }

  try {
    const withinLimit = await consumeDiscoveryRateLimit(pool, request, 'providers', 60);
    if (!withinLimit) return json({ error: 'Too many provider-list requests. Please try again shortly.' }, 429, { 'Retry-After': '60' });

    const params = [
      input.categorySlug,
      input.subcategorySlug,
      input.latitude,
      input.longitude,
      input.radiusKm,
      input.mode,
      pageSize,
      (page - 1) * pageSize,
    ];
    const result = await pool.query(
      PROVIDER_DISCOVERY_CTE + `,
      offering_cards AS (
        SELECT
          provider_id,
          offering_id,
          MAX(display_name) AS display_name,
          MAX(public_slug) AS public_slug,
          MAX(biography) AS biography,
          MAX(avatar_url) AS avatar_url,
          MIN(distance_km) AS distance_km,
          (ARRAY_AGG(public_area_label ORDER BY distance_km NULLS LAST)
            FILTER (WHERE public_area_label IS NOT NULL))[1] AS area_label,
          BOOL_OR(has_published_schedule) AS has_published_schedule,
          ARRAY_AGG(DISTINCT mode ORDER BY mode) AS modes,
          MAX(service_title) AS service_title,
          MAX(service_description) AS service_description,
          MAX(pricing_model) AS pricing_model,
          MAX(currency) AS currency,
          MAX(min_amount) AS min_amount,
          MAX(max_amount) AS max_amount,
          MAX(duration_minutes) AS duration_minutes,
          MAX(pricing_conditions) AS pricing_conditions,
          MAX(travel_fee_model) AS travel_fee_model,
          MAX(travel_currency) AS travel_currency,
          MAX(travel_min_amount) AS travel_min_amount,
          MAX(travel_max_amount) AS travel_max_amount,
          MAX(included_distance_km) AS included_distance_km,
          MAX(travel_conditions) AS travel_conditions,
          MAX(media_url) AS media_url,
          MAX(media_alt_text) AS media_alt_text
        FROM eligible
        GROUP BY provider_id, offering_id
      ),
      provider_cards AS (
        SELECT
          provider_id,
          MAX(display_name) AS display_name,
          MAX(public_slug) AS public_slug,
          MAX(biography) AS biography,
          MAX(avatar_url) AS avatar_url,
          MIN(distance_km) AS distance_km,
          (ARRAY_AGG(area_label ORDER BY distance_km NULLS LAST)
            FILTER (WHERE area_label IS NOT NULL))[1] AS area_label,
          BOOL_OR(has_published_schedule) AS has_published_schedule,
          jsonb_agg(
            jsonb_build_object(
              'offeringId', offering_id,
              'title', service_title,
              'description', service_description,
              'appointmentModes', modes,
              'pricing', CASE WHEN pricing_model IS NULL THEN NULL ELSE jsonb_build_object(
                'model', pricing_model,
                'currency', btrim(currency),
                'minimumAmount', min_amount,
                'maximumAmount', max_amount,
                'durationMinutes', duration_minutes,
                'conditions', pricing_conditions
              ) END,
              'travelFee', CASE WHEN travel_fee_model IS NULL THEN NULL ELSE jsonb_build_object(
                'model', travel_fee_model,
                'currency', btrim(travel_currency),
                'minimumAmount', travel_min_amount,
                'maximumAmount', travel_max_amount,
                'includedDistanceKm', included_distance_km,
                'conditions', travel_conditions
              ) END,
              'portfolioImage', CASE WHEN media_url IS NULL THEN NULL ELSE jsonb_build_object(
                'url', media_url, 'alt', media_alt_text
              ) END
            )
            ORDER BY service_title, offering_id
          ) AS services
        FROM offering_cards
        GROUP BY provider_id
      ),
      paged AS (
        SELECT *, COUNT(*) OVER()::int AS total_count
        FROM provider_cards
        ORDER BY display_name COLLATE "C", public_slug COLLATE "C", provider_id
        LIMIT $7 OFFSET $8
      )
      SELECT * FROM paged`,
      params,
    );

    const total = Number(result.rows[0]?.total_count ?? (
      await pool.query(
        PROVIDER_DISCOVERY_CTE + ' SELECT COUNT(DISTINCT provider_id)::int AS total_count FROM eligible',
        params.slice(0, 6),
      )
    ).rows[0]?.total_count ?? 0);
    return json({
      page,
      pageSize,
      totalProviders: total,
      hasMore: page * pageSize < total,
      sortMode: 'alphabetical_unranked',
      providers: result.rows.map((row) => ({
        providerId: row.provider_id,
        displayName: row.display_name,
        publicSlug: row.public_slug,
        biography: row.biography,
        avatarUrl: row.avatar_url,
        serviceArea: row.area_label,
        distanceKm: row.distance_km === null ? null : Number(Number(row.distance_km).toFixed(1)),
        availabilityIndicator: row.has_published_schedule ? 'published_schedule' : 'contact_provider',
        services: row.services,
      })),
    });
  } catch (error) {
    console.error('[provider-discovery-results] failed', { name: error?.name || 'UnknownError' });
    return json({ error: 'Provider results are temporarily unavailable.' }, 503);
  }
}
