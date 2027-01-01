import { createHmac, timingSafeEqual } from 'node:crypto';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MODES = new Set(['provider_location','client_location','remote']);

export const PROVIDER_DISCOVERY_CTE = `
WITH eligible_rows AS (
  SELECT
    offering.id AS offering_id,
    offering.provider_id,
    offering.title AS service_title,
    offering.description AS service_description,
    profile.display_name,
    profile.public_slug,
    profile.biography,
    profile.avatar_url,
    service_mode.mode,
    pricing.pricing_model,
    pricing.currency,
    pricing.min_amount,
    pricing.max_amount,
    pricing.duration_minutes,
    pricing.conditions AS pricing_conditions,
    location.id AS location_id,
    location.public_area_label,
    location.radius_km,
    location.willingness_to_travel,
    location.max_travel_km,
    location.distance_km,
    travel.fee_model AS travel_fee_model,
    travel.currency AS travel_currency,
    travel.min_amount AS travel_min_amount,
    travel.max_amount AS travel_max_amount,
    travel.included_distance_km,
    travel.conditions AS travel_conditions,
    EXISTS (
      SELECT 1
      FROM public.provider_availability_rules availability
      WHERE availability.provider_id = offering.provider_id
        AND availability.is_active IS TRUE
        AND (availability.offering_id IS NULL OR availability.offering_id = offering.id)
    ) AS has_published_schedule,
    media.media_url,
    media.alt_text AS media_alt_text
  FROM public.provider_service_offerings offering
  JOIN public.moodboard_subcategories subcategory
    ON subcategory.id = offering.subcategory_id
   AND subcategory.slug = $2
   AND subcategory.is_active IS TRUE
   AND subcategory.publication_status = 'published'
  JOIN public.moodboard_categories category
    ON category.id = subcategory.category_id
   AND category.slug = $1
   AND category.is_active IS TRUE
   AND category.publication_status = 'published'
  JOIN public.provider_profiles profile
    ON profile.user_id = offering.provider_id
   AND profile.is_active IS TRUE
   AND profile.is_public IS TRUE
   AND profile.accepting_enquiries IS TRUE
   AND profile.public_slug IS NOT NULL
  JOIN public.provider_service_modes service_mode
    ON service_mode.offering_id = offering.id
   AND ($6::text IS NULL OR service_mode.mode = $6)
  LEFT JOIN LATERAL (
    SELECT
      candidate_location.id,
      candidate_location.public_area_label,
      candidate_location.latitude,
      candidate_location.longitude,
      coverage.radius_km,
      coverage.willingness_to_travel,
      coverage.max_travel_km,
      CASE
        WHEN $3::double precision IS NULL THEN NULL
        ELSE 6371 * 2 * asin(sqrt(LEAST(1,
          power(sin(radians(candidate_location.latitude::double precision - $3::double precision) / 2), 2)
          + cos(radians($3::double precision))
          * cos(radians(candidate_location.latitude::double precision))
          * power(sin(radians(candidate_location.longitude::double precision - $4::double precision) / 2), 2)
        )))
      END AS distance_km
    FROM public.provider_coverage_areas coverage
    JOIN public.provider_service_locations candidate_location
      ON candidate_location.id = coverage.location_id
     AND candidate_location.provider_id = coverage.provider_id
     AND candidate_location.is_active IS TRUE
    WHERE coverage.offering_id = offering.id
      AND coverage.provider_id = offering.provider_id
      AND coverage.is_active IS TRUE
    ORDER BY
      CASE WHEN $3::double precision IS NULL THEN 0 ELSE
        6371 * 2 * asin(sqrt(LEAST(1,
          power(sin(radians(candidate_location.latitude::double precision - $3::double precision) / 2), 2)
          + cos(radians($3::double precision))
          * cos(radians(candidate_location.latitude::double precision))
          * power(sin(radians(candidate_location.longitude::double precision - $4::double precision) / 2), 2)
        ))) END ASC,
      candidate_location.is_primary DESC,
      candidate_location.id ASC
    LIMIT 1
  ) location ON service_mode.mode <> 'remote'
  LEFT JOIN LATERAL (
    SELECT pricing_model,currency,min_amount,max_amount,duration_minutes,conditions
    FROM public.provider_service_pricing
    WHERE offering_id = offering.id AND is_active IS TRUE
    ORDER BY updated_at DESC, id
    LIMIT 1
  ) pricing ON TRUE
  LEFT JOIN LATERAL (
    SELECT fee_model,currency,min_amount,max_amount,included_distance_km,conditions
    FROM public.provider_travel_fee_rules
    WHERE offering_id = offering.id
      AND is_active IS TRUE
      AND (location_id IS NULL OR location_id = location.id)
    ORDER BY (location_id IS NOT NULL) DESC, updated_at DESC, id
    LIMIT 1
  ) travel ON TRUE
  LEFT JOIN LATERAL (
    SELECT media_url,alt_text
    FROM public.provider_service_media
    WHERE offering_id = offering.id AND is_public IS TRUE
    ORDER BY sort_order,id
    LIMIT 1
  ) media ON TRUE
  WHERE offering.status = 'published'
),
eligible AS (
  SELECT *
  FROM eligible_rows
  WHERE
    (mode = 'remote' OR location_id IS NOT NULL)
    AND (
      $3::double precision IS NULL
      OR mode = 'remote'
      OR (
      distance_km IS NOT NULL
      AND (
        (mode = 'provider_location' AND distance_km <= $5::double precision)
        OR (
          mode = 'client_location'
          AND (
            (distance_km <= $5::double precision AND distance_km <= COALESCE(radius_km,0))
            OR (
              willingness_to_travel IS TRUE
              AND distance_km <= COALESCE(max_travel_km,radius_km,0)
            )
          )
        )
      )
    )
)
`;

export function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store', ...headers },
  });
}

function discoverySecret() {
  const secret = process.env.DISCOVERY_TOKEN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_DB_RUNTIME_URL;
  if (!secret || secret.length < 32) throw new Error('A discovery signing secret is not configured.');
  return secret;
}

export async function parseDiscoveryInput(request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Choose a service to search for.' };
  }
  const categorySlug = typeof body.categorySlug === 'string' ? body.categorySlug : '';
  const subcategorySlug = typeof body.subcategorySlug === 'string' ? body.subcategorySlug : '';
  if (!SLUG_PATTERN.test(categorySlug) || !SLUG_PATTERN.test(subcategorySlug)) {
    return { error: 'Choose a valid service.' };
  }

  const hasLatitude = body.latitude !== null && body.latitude !== undefined;
  const hasLongitude = body.longitude !== null && body.longitude !== undefined;
  if (hasLatitude !== hasLongitude) {
    return { error: 'Share an approximate location to search by distance.' };
  }
  const rawLatitude = hasLatitude ? Number(body.latitude) : null;
  const rawLongitude = hasLongitude ? Number(body.longitude) : null;
  if (rawLatitude !== null && (!Number.isFinite(rawLatitude) || rawLatitude < -90 || rawLatitude > 90)) {
    return { error: 'The approximate latitude is invalid.' };
  }
  if (rawLongitude !== null && (!Number.isFinite(rawLongitude) || rawLongitude < -180 || rawLongitude > 180)) {
    return { error: 'The approximate longitude is invalid.' };
  }
  // Coarsen geolocation to roughly kilometre-level precision before it reaches SQL or the signed token.
  const latitude = rawLatitude === null ? null : Math.round(rawLatitude * 100) / 100;
  const longitude = rawLongitude === null ? null : Math.round(rawLongitude * 100) / 100;

  const radiusKm = body.radiusKm === undefined ? 20 : Number(body.radiusKm);
  if (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 200) {
    return { error: 'Choose a search radius between 1 and 200 km.' };
  }
  const mode = typeof body.mode === 'string' ? body.mode : null;
  if (mode && !MODES.has(mode)) return { error: 'Choose a valid appointment mode.' };

  return { categorySlug, subcategorySlug, latitude, longitude, radiusKm, mode };
}

export function createDiscoveryToken(input, now = Date.now()) {
  const payload = {
    v: 1,
    categorySlug: input.categorySlug,
    subcategorySlug: input.subcategorySlug,
    latitude: input.latitude,
    longitude: input.longitude,
    radiusKm: input.radiusKm,
    mode: input.mode,
    expiresAt: now + 10 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', discoverySecret()).update(encoded).digest('base64url');
  return encoded + '.' + signature;
}

export function verifyDiscoveryToken(token, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    const expected = createHmac('sha256', discoverySecret()).update(parts[0]).digest();
    const actual = Buffer.from(parts[1], 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (payload.v !== 1 || !Number.isFinite(payload.expiresAt) || payload.expiresAt <= now) return null;
    if (!SLUG_PATTERN.test(payload.categorySlug) || !SLUG_PATTERN.test(payload.subcategorySlug)) return null;
    if (payload.mode !== null && !MODES.has(payload.mode)) return null;
    if (!Number.isFinite(payload.radiusKm) || payload.radiusKm < 1 || payload.radiusKm > 200) return null;
    if ((payload.latitude === null) !== (payload.longitude === null)) return null;
    if (payload.latitude !== null && (!Number.isFinite(payload.latitude) || payload.latitude < -90 || payload.latitude > 90)) return null;
    if (payload.longitude !== null && (!Number.isFinite(payload.longitude) || payload.longitude < -180 || payload.longitude > 180)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function consumeDiscoveryRateLimit(pool, request, scope, limit) {
  const realIp = request.headers.get('x-real-ip');
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const clientIp = (realIp || forwarded.split(',').at(-1) || 'unknown').trim().slice(0, 80) || 'unknown';
  const keyHash = createHmac('sha256', discoverySecret()).update(scope + ':' + clientIp).digest('hex');
  const result = await pool.query(
    `INSERT INTO public.provider_discovery_rate_limits(key_hash,window_started_at,request_count,updated_at)
     VALUES ($1,date_trunc('minute',now()),1,now())
     ON CONFLICT (key_hash) DO UPDATE SET
       request_count = CASE
         WHEN provider_discovery_rate_limits.window_started_at < date_trunc('minute',now()) THEN 1
         ELSE provider_discovery_rate_limits.request_count + 1
       END,
       window_started_at = date_trunc('minute',now()),
       updated_at = now()
     RETURNING request_count`,
    [keyHash],
  );
  return result.rows[0]?.request_count <= limit;
}

export function discoveryQueryParams(input) {
  return [
    input.categorySlug,
    input.subcategorySlug,
    input.latitude,
    input.longitude,
    input.radiusKm,
    input.mode,
  ];
}
