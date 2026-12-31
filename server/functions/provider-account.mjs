import { Pool } from 'pg';
import { requireAuthenticatedUser } from './_shared/auth.mjs';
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
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const serviceModes = new Set(['on_site', 'at_provider_location', 'remote', 'hybrid']);
const text = (value) => typeof value === 'string' ? value.trim() : '';
const validAvatar = (value) => {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 2048) return undefined;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
};
const validTerms = (value) => Array.isArray(value)
  && value.length <= 80
  && value.every((term) => typeof term === 'string' && term.trim().length > 0 && term.trim().length <= 100)
  ? [...new Set(value.map((term) => term.trim().toLocaleLowerCase()))]
  : undefined;

async function readProviderAccount(userId) {
  const [profile, services] = await Promise.all([
    pool.query(
      `SELECT id, display_name, bio, avatar_url, verification_status,
              is_discoverable, accepts_new_enquiries, created_at, updated_at
       FROM public.service_provider_profiles WHERE id=$1 LIMIT 1`,
      [userId],
    ),
    pool.query(
      `SELECT s.id, s.category_id, s.subcategory_id, s.title, s.description,
              s.capability_terms, s.service_mode, s.is_active, s.accepts_new_enquiries,
              s.booking_enabled, s.created_at, s.updated_at,
              c.slug AS category_slug, sc.slug AS subcategory_slug,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'id', cov.id, 'area_label', cov.area_label, 'city', cov.city,
                  'province', cov.province, 'country_code', cov.country_code,
                  'radius_km', cov.radius_km, 'is_active', cov.is_active
                ) ORDER BY cov.area_label)
                FROM public.provider_service_coverage cov
                WHERE cov.provider_service_id=s.id
              ), '[]'::json) AS coverage
       FROM public.provider_services s
       JOIN public.moodboard_categories c ON c.id=s.category_id
       JOIN public.moodboard_subcategories sc ON sc.id=s.subcategory_id
       WHERE s.provider_id=$1
       ORDER BY s.created_at DESC`,
      [userId],
    ),
  ]);
  return { profile: profile.rows[0] || null, services: services.rows };
}

async function saveProfile(userId, body, create) {
  const displayName = body.display_name === undefined && !create ? null : text(body.display_name);
  const bio = body.bio === undefined && !create ? null : text(body.bio);
  const avatarProvided = Object.prototype.hasOwnProperty.call(body, 'avatar_url');
  const avatarUrl = avatarProvided ? validAvatar(body.avatar_url) : null;
  const accepts = body.accepts_new_enquiries;
  if ((displayName !== null && (displayName.length < 2 || displayName.length > 120))
    || (bio !== null && bio.length > 4000)
    || (avatarProvided && avatarUrl === undefined)
    || (accepts !== undefined && typeof accepts !== 'boolean')
    || (!create && displayName === null && bio === null && !avatarProvided && accepts === undefined)) {
    return json({ error: 'Profile details are invalid.' }, 400);
  }
  if (create) {
    if (displayName === null || displayName.length < 2) return json({ error: 'A display name is required.' }, 400);
    const result = await pool.query(
      `INSERT INTO public.service_provider_profiles
         (id, display_name, bio, avatar_url, accepts_new_enquiries)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (id) DO NOTHING
       RETURNING id, display_name, bio, avatar_url, verification_status,
                 is_discoverable, accepts_new_enquiries, created_at, updated_at`,
      [userId, displayName, bio ?? '', avatarProvided ? avatarUrl : null, accepts ?? false],
    );
    if (!result.rowCount) return json({ error: 'A provider profile already exists.' }, 409);
    return json({ profile: result.rows[0] }, 201);
  }
  const result = await pool.query(
    `UPDATE public.service_provider_profiles
     SET display_name=COALESCE($2, display_name),
         bio=COALESCE($3, bio),
         avatar_url=CASE WHEN $4 THEN $5 ELSE avatar_url END,
         accepts_new_enquiries=COALESCE($6, accepts_new_enquiries),
         updated_at=now()
     WHERE id=$1
     RETURNING id, display_name, bio, avatar_url, verification_status,
               is_discoverable, accepts_new_enquiries, created_at, updated_at`,
    [userId, displayName, bio, avatarProvided, avatarUrl, accepts ?? null],
  );
  return result.rowCount ? json({ profile: result.rows[0] }) : json({ error: 'Provider profile not found.' }, 404);
}

async function saveService(userId, body, create) {
  const title = body.title === undefined && !create ? null : text(body.title);
  const description = body.description === undefined && !create ? null : text(body.description);
  const terms = body.capability_terms === undefined && !create ? null : validTerms(body.capability_terms ?? []);
  const mode = body.service_mode === undefined && !create ? null : text(body.service_mode || 'on_site');
  if ((title !== null && (title.length < 2 || title.length > 140))
    || (description !== null && description.length > 5000)
    || (terms === undefined)
    || (mode !== null && !serviceModes.has(mode))) {
    return json({ error: 'Service details are invalid.' }, 400);
  }

  if (create) {
    if (title === null || title.length < 2) return json({ error: 'A service title is required.' }, 400);
    const categorySlug = text(body.category_slug);
    const subcategorySlug = text(body.subcategory_slug);
    if (!slug.test(categorySlug) || !slug.test(subcategorySlug)) {
      return json({ error: 'A valid category and subcategory are required.' }, 400);
    }
    const result = await pool.query(
      `INSERT INTO public.provider_services
         (provider_id, category_id, subcategory_id, title, description, capability_terms, service_mode)
       SELECT $1, c.id, sc.id, $4, $5, $6::text[], $7
       FROM public.moodboard_categories c
       JOIN public.moodboard_subcategories sc ON sc.category_id=c.id
       WHERE c.slug=$2 AND sc.slug=$3
       RETURNING id, category_id, subcategory_id, title, description,
                 capability_terms, service_mode, is_active, accepts_new_enquiries, booking_enabled`,
      [userId, categorySlug, subcategorySlug, title, description ?? '', terms, mode ?? 'on_site'],
    );
    return result.rowCount ? json({ service: result.rows[0] }, 201)
      : json({ error: 'The selected service taxonomy entry was not found.' }, 404);
  }

  if (!uuid.test(text(body.id))) return json({ error: 'A valid service ID is required.' }, 400);
  const accepts = body.accepts_new_enquiries;
  if (accepts !== undefined && typeof accepts !== 'boolean') return json({ error: 'Enquiry preference is invalid.' }, 400);
  if (title === null && description === null && terms === null && mode === null && accepts === undefined) {
    return json({ error: 'At least one service field is required.' }, 400);
  }
  const result = await pool.query(
    `UPDATE public.provider_services
     SET title=COALESCE($3, title),
         description=COALESCE($4, description),
         capability_terms=COALESCE($5::text[], capability_terms),
         service_mode=COALESCE($6, service_mode),
         accepts_new_enquiries=CASE WHEN $7::boolean IS NULL
           THEN accepts_new_enquiries ELSE ($7 AND is_active IS TRUE) END,
         updated_at=now()
     WHERE id=$1 AND provider_id=$2
     RETURNING id, category_id, subcategory_id, title, description,
               capability_terms, service_mode, is_active, accepts_new_enquiries, booking_enabled`,
    [body.id, userId, title, description, terms, mode, accepts ?? null],
  );
  return result.rowCount ? json({ service: result.rows[0] }) : json({ error: 'Service not found.' }, 404);
}

async function saveCoverage(userId, body, create) {
  const serviceId = text(body.service_id);
  const areaLabel = text(body.area_label);
  const city = text(body.city) || null;
  const province = text(body.province) || null;
  const countryCode = text(body.country_code || 'ZA').toUpperCase();
  const latitude = body.center_latitude === null || body.center_latitude === undefined || body.center_latitude === '' ? null : Number(body.center_latitude);
  const longitude = body.center_longitude === null || body.center_longitude === undefined || body.center_longitude === '' ? null : Number(body.center_longitude);
  const radius = body.radius_km === undefined ? 25 : Number(body.radius_km);
  const active = body.is_active === undefined ? true : body.is_active;
  if (!uuid.test(serviceId) || areaLabel.length < 2 || areaLabel.length > 120
    || countryCode.length !== 2 || !/^[A-Z]{2}$/.test(countryCode)
    || (latitude === null) !== (longitude === null)
    || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90))
    || (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))
    || !Number.isFinite(radius) || radius <= 0 || radius > 500 || typeof active !== 'boolean') {
    return json({ error: 'Service coverage details are invalid.' }, 400);
  }

  if (create) {
    const result = await pool.query(
      `INSERT INTO public.provider_service_coverage
         (provider_service_id, area_label, city, province, country_code,
          center_latitude, center_longitude, radius_km, is_active)
       SELECT s.id, $3, $4, $5, $6, $7, $8, $9, $10
       FROM public.provider_services s
       WHERE s.id=$1 AND s.provider_id=$2
       RETURNING id, provider_service_id, area_label, city, province,
                 country_code, center_latitude, center_longitude, radius_km, is_active`,
      [serviceId, userId, areaLabel, city, province, countryCode, latitude, longitude, radius, active],
    );
    return result.rowCount ? json({ coverage: result.rows[0] }, 201)
      : json({ error: 'Service not found.' }, 404);
  }

  const coverageId = text(body.id);
  if (!uuid.test(coverageId)) return json({ error: 'A valid coverage ID is required.' }, 400);
  const result = await pool.query(
    `UPDATE public.provider_service_coverage cov
     SET area_label=$3, city=$4, province=$5, country_code=$6,
         center_latitude=$7, center_longitude=$8, radius_km=$9,
         is_active=$10, updated_at=now()
     FROM public.provider_services s
     WHERE cov.id=$1 AND cov.provider_service_id=s.id AND s.provider_id=$2
     RETURNING cov.id, cov.provider_service_id, cov.area_label, cov.city,
               cov.province, cov.country_code, cov.center_latitude,
               cov.center_longitude, cov.radius_km, cov.is_active`,
    [coverageId, userId, areaLabel, city, province, countryCode, latitude, longitude, radius, active],
  );
  return result.rowCount ? json({ coverage: result.rows[0] }) : json({ error: 'Coverage area not found.' }, 404);
}

export default async (request) => {
  let user;
  try {
    user = await requireAuthenticatedUser(request);
  } catch (error) {
    console.error('[provider-account] authentication unavailable', error?.message || 'unknown');
    return json({ error: 'Authentication is temporarily unavailable.' }, 503);
  }
  if (!user) return json({ error: 'Authentication required.' }, 401);

  if (request.method === 'GET') {
    try { return json(await readProviderAccount(user.id)); }
    catch (error) {
      console.error('[provider-account] read failed', error?.code || error?.message || 'unknown');
      return json({ error: 'Provider account could not be loaded.' }, 503);
    }
  }

  if (request.method === 'DELETE') {
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const id = url.searchParams.get('id') || '';
    if (!uuid.test(id) || !['service', 'coverage'].includes(type || '')) {
      return json({ error: 'A valid resource type and ID are required.' }, 400);
    }
    try {
      const result = type === 'service'
        ? await pool.query('DELETE FROM public.provider_services WHERE id=$1 AND provider_id=$2 AND is_active IS FALSE RETURNING id', [id, user.id])
        : await pool.query(
          `DELETE FROM public.provider_service_coverage cov
           USING public.provider_services s
           WHERE cov.id=$1 AND cov.provider_service_id=s.id AND s.provider_id=$2
             AND cov.is_active IS FALSE
           RETURNING cov.id`,
          [id, user.id],
        );
      return result.rowCount ? json({ deleted: true }) : json({ error: 'Resource not found.' }, 404);
    } catch (error) {
      console.error('[provider-account] delete failed', error?.code || error?.message || 'unknown');
      return json({ error: 'Provider resource could not be deleted.' }, 503);
    }
  }

  if (!['POST', 'PATCH'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'A valid JSON body is required.' }, 400); }
  try {
    if (body?.type === 'profile') return await saveProfile(user.id, body, request.method === 'POST');
    if (body?.type === 'service') return await saveService(user.id, body, request.method === 'POST');
    if (body?.type === 'coverage') return await saveCoverage(user.id, body, request.method === 'POST');
    return json({ error: 'A valid provider resource type is required.' }, 400);
  } catch (error) {
    console.error('[provider-account] write failed', error?.code || error?.message || 'unknown');
    return json({ error: 'Provider account changes could not be saved.' }, 503);
  }
};
