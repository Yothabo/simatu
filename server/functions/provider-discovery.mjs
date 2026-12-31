import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

const json = (data, status = 200, cache = 'private, no-store') => Response.json(data, {
  status,
  headers: { 'Cache-Control': cache, Vary: 'Accept' },
});
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const parseCoordinate = (value, min, max) => {
  if (value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : NaN;
};

export default async (request) => {
  if (request.method !== 'GET') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get('q') || '').trim();
  const category = (url.searchParams.get('category') || '').trim().toLowerCase();
  const subcategory = (url.searchParams.get('subcategory') || '').trim().toLowerCase();
  if (rawQuery.length > 100) return json({ error: 'Search query is too long.' }, 400);
  if (category && !slugPattern.test(category)) return json({ error: 'Invalid category.' }, 400);
  if (subcategory && !slugPattern.test(subcategory)) return json({ error: 'Invalid subcategory.' }, 400);
  if (!rawQuery && !category && !subcategory) {
    return json({ error: 'Provide a search query, category or subcategory.' }, 400);
  }

  const latitude = parseCoordinate(url.searchParams.get('lat'), -90, 90);
  const longitude = parseCoordinate(url.searchParams.get('lon'), -180, 180);
  if (Number.isNaN(latitude) || Number.isNaN(longitude) || ((latitude === null) !== (longitude === null))) {
    return json({ error: 'Latitude and longitude must be valid and supplied together.' }, 400);
  }
  const parsedLimit = Number(url.searchParams.get('limit') || 12);
  const limit = Number.isInteger(parsedLimit) ? Math.max(1, Math.min(30, parsedLimit)) : 12;
  const escapedQuery = rawQuery
    ? `%${rawQuery.replace(/[\\\\%_]/g, (character) => `\\\\${character}`)}%`
    : null;

  try {
    const result = await pool.query(
      `SELECT
         p.id AS provider_id,
         p.display_name,
         p.bio,
         p.avatar_url,
         s.id AS service_id,
         s.title AS service_title,
         s.description AS service_description,
         s.service_mode,
         c.slug AS category_slug,
         c.name AS category_name,
         sc.slug AS subcategory_slug,
         sc.name AS subcategory_name,
         COALESCE(coverage.area_labels, ARRAY[]::text[]) AS service_areas,
         coverage.distance_km,
         CASE
           WHEN $1::text IS NULL THEN 0
           WHEN lower(s.title) = lower($1) THEN 0
           WHEN lower(s.title) LIKE lower($1) || '%' THEN 1
           WHEN lower(sc.name) = lower($1) THEN 0
           WHEN lower(sc.name) LIKE lower($1) || '%' THEN 1
           ELSE 2
         END AS relevance_tier
       FROM public.provider_services s
       JOIN public.service_provider_profiles p ON p.id = s.provider_id
       JOIN public.moodboard_categories c ON c.id = s.category_id
       JOIN public.moodboard_subcategories sc
         ON sc.id = s.subcategory_id AND sc.category_id = s.category_id
       LEFT JOIN LATERAL (
         SELECT
           array_agg(DISTINCT cov.area_label ORDER BY cov.area_label) AS area_labels,
           min(
             6371 * acos(least(1, greatest(-1,
               cos(radians($3::double precision)) * cos(radians(cov.center_latitude))
               * cos(radians(cov.center_longitude) - radians($4::double precision))
               + sin(radians($3::double precision)) * sin(radians(cov.center_latitude))
             )))
           ) FILTER (
             WHERE $3::double precision IS NOT NULL
               AND cov.center_latitude IS NOT NULL
               AND cov.center_longitude IS NOT NULL
           ) AS distance_km
         FROM public.provider_service_coverage cov
         WHERE cov.provider_service_id = s.id AND cov.is_active IS TRUE
       ) coverage ON TRUE
       WHERE p.is_discoverable IS TRUE
         AND p.verification_status = 'verified'
         AND s.is_active IS TRUE
         AND s.accepts_new_enquiries IS TRUE
         AND c.is_active IS TRUE AND c.publication_status = 'published'
         AND sc.is_active IS TRUE AND sc.publication_status = 'published'
         AND ($5::text IS NULL OR c.slug = $5)
         AND ($6::text IS NULL OR sc.slug = $6)
         AND (
           $1::text IS NULL
           OR s.title ILIKE $2 ESCAPE E'\\\\'
           OR s.description ILIKE $2 ESCAPE E'\\\\'
           OR sc.name ILIKE $2 ESCAPE E'\\\\'
           OR EXISTS (
             SELECT 1 FROM unnest(s.capability_terms) term
             WHERE term ILIKE $2 ESCAPE E'\\\\'
           )
         )
         AND (
           s.service_mode IN ('remote', 'hybrid')
           OR cardinality(COALESCE(coverage.area_labels, ARRAY[]::text[])) > 0
         )
         AND (
           $3::double precision IS NULL
           OR s.service_mode IN ('remote', 'hybrid')
           OR EXISTS (
             SELECT 1
             FROM public.provider_service_coverage cov
             WHERE cov.provider_service_id = s.id
               AND cov.is_active IS TRUE
               AND cov.center_latitude IS NOT NULL
               AND cov.center_longitude IS NOT NULL
               AND 6371 * acos(least(1, greatest(-1,
                 cos(radians($3::double precision)) * cos(radians(cov.center_latitude))
                 * cos(radians(cov.center_longitude) - radians($4::double precision))
                 + sin(radians($3::double precision)) * sin(radians(cov.center_latitude))
               ))) <= cov.radius_km
           )
         )
       ORDER BY relevance_tier ASC, coverage.distance_km ASC NULLS LAST,
         md5(p.id::text || CURRENT_DATE::text), s.created_at DESC
       LIMIT $7`,
      [
        rawQuery || null,
        escapedQuery,
        latitude,
        longitude,
        category || null,
        subcategory || null,
        limit,
      ],
    );

    return json({
      results: result.rows.map(({ relevance_tier, ...providerService }) => providerService),
      count: result.rowCount,
      locationApplied: latitude !== null,
    }, 200);
  } catch (error) {
    console.error('[provider-discovery] search failed', error?.code || error?.message || 'unknown');
    return json({ error: 'Provider discovery is temporarily unavailable.' }, 503);
  }
};
