import { requireProviderMember } from './provider-auth.mjs';
import { requireVerifiedCustomer } from './customer-auth.mjs';

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const deliveryModes = new Set(['at_provider', 'at_customer', 'remote', 'venue', 'hybrid']);
const validInstant = (value) => typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value));

function publicError(error) {
  if (error?.code === 'P0001' && String(error?.message || '').includes('Insufficient provider commission balance')) {
    let commission = {};
    try { commission = JSON.parse(error.detail || '{}'); } catch {}
    const shortfall = Number(commission.shortfall_minor);
    return json({
      error: Number.isSafeInteger(shortfall) && shortfall >= 0
        ? `Insufficient commission balance. Top-up required: R${(shortfall / 100).toFixed(2)}.`
        : 'Insufficient provider commission balance.',
      commission,
    }, 409);
  }
  if (error?.code === '42501') return json({ error: 'You are not authorised for this provider operation.' }, 403);
  if (error?.code === 'P0002') return json({ error: 'The requested service request was not found.' }, 404);
  if (error?.code === '40001' || error?.code === '23505') return json({ error: error.message || 'The request has changed. Refresh and try again.' }, 409);
  if (error?.code === '55000') return json({ error: 'Service requests are not enabled until the marketplace policies are configured.' }, 503);
  if (error?.code === '22023' || error?.code === '23514') return json({ error: error.message || 'The supplied request details are invalid.' }, 400);
  return json({ error: 'Service request operations are temporarily unavailable.' }, 500);
}

async function createRequest(request, pool, body) {
  const auth = await requireVerifiedCustomer(request);
  if (auth.error) return json({ error: auth.error }, auth.status);

  const categorySlug = String(body.categorySlug || '');
  const subcategorySlug = body.subcategorySlug == null || body.subcategorySlug === ''
    ? null : String(body.subcategorySlug);
  const deliveryMode = String(body.deliveryMode || '');
  const locality = typeof body.locality === 'string' ? body.locality.trim() : '';
  const administrativeArea = typeof body.administrativeArea === 'string' ? body.administrativeArea.trim() : null;
  const countryCode = String(body.countryCode || 'ZA').toUpperCase();
  const startsAt = body.startsAt;
  const endsAt = body.endsAt;
  const timezone = String(body.timezone || 'Africa/Johannesburg');
  const radiusKm = body.radiusKm == null || body.radiusKm === '' ? null : Number(body.radiusKm);
  const latitude = body.latitude == null || body.latitude === '' ? null : Number(body.latitude);
  const longitude = body.longitude == null || body.longitude === '' ? null : Number(body.longitude);
  const publicBudgetMinor = body.publicBudgetMinor == null ? null : Number(body.publicBudgetMinor);
  const privateBudgetCeilingMinor = body.privateBudgetCeilingMinor == null ? null : Number(body.privateBudgetCeilingMinor);
  const idempotencyKey = request.headers.get('idempotency-key') || body.idempotencyKey || '';
  const contactName = typeof body.contactName === 'string' ? body.contactName.trim() : '';
  const exactAddress = typeof body.exactAddressLine1 === 'string' ? body.exactAddressLine1.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  const disclosureConsent = body.disclosureConsent === true;

  if (!slugPattern.test(categorySlug) || (subcategorySlug && !slugPattern.test(subcategorySlug))) {
    return json({ error: 'A valid service category and subcategory are required.' }, 400);
  }
  if (!deliveryModes.has(deliveryMode)) return json({ error: 'A supported service delivery mode is required.' }, 400);
  if (locality.length < 2 || locality.length > 120 || !/^[A-Z]{2}$/.test(countryCode)) {
    return json({ error: 'A valid locality and two-letter country code are required.' }, 400);
  }
  if (!validInstant(startsAt) || !validInstant(endsAt) || Date.parse(endsAt) <= Date.parse(startsAt)
    || Date.parse(startsAt) <= Date.now() || Date.parse(endsAt) - Date.parse(startsAt) > 7 * 24 * 60 * 60 * 1000) {
    return json({ error: 'Choose a future service time window no longer than seven days.' }, 400);
  }
  if (idempotencyKey.length < 8 || idempotencyKey.length > 120) {
    return json({ error: 'An Idempotency-Key of 8 to 120 characters is required.' }, 400);
  }
  if (contactName.length < 2 || contactName.length > 120 || notes.length > 2000
    || /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|https?:\/\/|\+?\d[\d\s()\-]{6,}\d/i.test(notes)
    || /\b(?:street|road|avenue|drive|unit|flat)\s+\w+/i.test(notes)) {
    return json({ error: 'Contact name or service notes are invalid.' }, 400);
  }
  if (deliveryMode === 'at_customer' && (exactAddress.length < 5 || exactAddress.length > 240)) {
    return json({ error: 'An exact service address is required for an at-customer request.' }, 400);
  }
  if (deliveryMode === 'at_customer' && !disclosureConsent) {
    return json({ error: 'Consent is required to release the exact service address to the accepted provider.' }, 400);
  }
  if (exactAddress.length > 240) return json({ error: 'The exact address is too long.' }, 400);
  if ((latitude === null) !== (longitude === null)
    || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
    return json({ error: 'A valid latitude and longitude pair is required.' }, 400);
  }
  if (radiusKm !== null && (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 100 || latitude === null)) {
    return json({ error: 'A radius from 1 to 100 km requires a valid coordinate pair.' }, 400);
  }
  if (publicBudgetMinor !== null && (!Number.isSafeInteger(publicBudgetMinor) || publicBudgetMinor < 0)
    || privateBudgetCeilingMinor !== null && (!Number.isSafeInteger(privateBudgetCeilingMinor) || privateBudgetCeilingMinor < 0)) {
    return json({ error: 'Budget amounts must be non-negative integer minor units.' }, 400);
  }
  if (publicBudgetMinor !== null && privateBudgetCeilingMinor !== null
    && privateBudgetCeilingMinor < publicBudgetMinor) {
    return json({ error: 'Your private maximum budget cannot be lower than the public budget you share.' }, 400);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query(
      `SELECT id, request_status, expires_at FROM public.service_requests
       WHERE requester_auth_user_id = $1 AND idempotency_key = $2`,
      [auth.user.id, idempotencyKey],
    );
    if (existing.rowCount) {
      await client.query('COMMIT');
      return json({ request: existing.rows[0], idempotent_replay: true });
    }

    const policy = await client.query(
      `SELECT request_expiry_minutes, max_offer_rounds
       FROM public.service_request_policies WHERE id = 1 AND is_active IS TRUE
         AND request_expiry_minutes IS NOT NULL`,
    );
    const commission = await client.query(
      `SELECT commission_basis_points FROM public.provider_commission_policies
       WHERE is_active IS TRUE AND effective_from <= NOW()
         AND (effective_until IS NULL OR effective_until > NOW())
       ORDER BY effective_from DESC LIMIT 1`,
    );
    if (!policy.rowCount || !commission.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Service requests are not enabled until expiry and commission policies are configured.' }, 503);
    }

    const timezoneCheck = await client.query(
      'SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = $1 AND (position(\'/\' IN name) > 0 OR name = \'UTC\')) AS valid',
      [timezone],
    );
    if (!timezoneCheck.rows[0]?.valid) {
      await client.query('ROLLBACK');
      return json({ error: 'A valid IANA timezone is required.' }, 400);
    }

    const category = await client.query(
      `SELECT c.slug FROM public.service_taxonomy_categories c
       LEFT JOIN public.service_taxonomy_subcategories sc
         ON sc.category_slug = c.slug AND sc.slug = $2
       WHERE c.slug = $1 AND c.booking_request_enabled IS TRUE
         AND ($2::text IS NULL OR (sc.slug IS NOT NULL AND sc.booking_request_enabled IS TRUE))`,
      [categorySlug, subcategorySlug],
    );
    if (!category.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This service category is not accepting booking requests.' }, 409);
    }

    const customerAccount = await client.query(
      `SELECT id FROM public.customer_accounts
       WHERE auth_user_id = $1 AND account_status = 'active' LIMIT 1`,
      [auth.user.id],
    );
    const inserted = await client.query(
      `INSERT INTO public.service_requests (
         requester_auth_user_id, customer_account_id, category_slug, subcategory_slug,
         delivery_mode, country_code, administrative_area, locality, postal_code,
         latitude, longitude, radius_km, requested_starts_at, requested_ends_at, timezone,
         public_budget_minor, public_notes, expires_at, idempotency_key
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,
         NOW() + make_interval(mins => $18),$19
       ) RETURNING id, request_status, expires_at, category_slug, subcategory_slug`,
      [
        auth.user.id, customerAccount.rows[0]?.id || null, categorySlug, subcategorySlug,
        deliveryMode, countryCode, administrativeArea || null, locality,
        typeof body.postalCode === 'string' ? body.postalCode.trim().slice(0, 20) || null : null,
        latitude, longitude, radiusKm, startsAt, endsAt, timezone,
        publicBudgetMinor, notes || null, policy.rows[0].request_expiry_minutes, idempotencyKey,
      ],
    );
    const serviceRequest = inserted.rows[0];

    await client.query(
      `INSERT INTO public.service_request_private_details (
         request_id, contact_name, contact_email, contact_phone, exact_address_line_1,
         exact_address_line_2, private_budget_ceiling_minor, disclosure_consent
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        serviceRequest.id, contactName, auth.user.email || null, auth.phone, exactAddress || null,
        typeof body.exactAddressLine2 === 'string' ? body.exactAddressLine2.trim().slice(0, 240) || null : null,
        privateBudgetCeilingMinor, disclosureConsent,
      ],
    );

    const recipients = await client.query(
      `WITH eligible AS (
         SELECT DISTINCT ON (s.provider_id)
           s.provider_id, s.id AS service_id,
           CASE WHEN $3 <> 'remote' AND s.delivery_mode <> 'remote'
               AND $13::numeric IS NOT NULL AND loc.latitude IS NOT NULL
             THEN round((6371 * acos(LEAST(1.0, GREATEST(-1.0,
               sin(radians($13::numeric)) * sin(radians(loc.latitude))
               + cos(radians($13::numeric)) * cos(radians(loc.latitude))
               * cos(radians(loc.longitude) - radians($14::numeric))
             )))::numeric, 2) ELSE NULL END AS distance_km
         FROM public.provider_services s
         JOIN public.providers p ON p.id = s.provider_id AND p.status = 'approved'
         JOIN public.provider_profiles pp ON pp.provider_id = p.id AND pp.profile_status = 'published'
         JOIN public.provider_service_taxonomy_categories pc
           ON pc.provider_id = p.id AND pc.category_slug = s.service_category_slug
          AND pc.participation_status = 'approved'
         JOIN public.service_taxonomy_categories c
           ON c.slug = s.service_category_slug AND c.booking_request_enabled IS TRUE
         LEFT JOIN public.service_taxonomy_subcategories sc
           ON sc.category_slug = c.slug AND sc.slug = s.service_subcategory_slug
         LEFT JOIN LATERAL (
           SELECT l.latitude, l.longitude, l.locality, l.administrative_area, l.country_code
           FROM public.store_service_locations l
           WHERE l.provider_id = p.id AND l.is_active IS TRUE AND l.country_code = $8
             AND EXISTS (
               SELECT 1 FROM public.provider_service_coverage location_coverage
               WHERE location_coverage.provider_id = p.id
                 AND location_coverage.service_id = s.id
                 AND location_coverage.location_id = l.id
                 AND location_coverage.coverage_type = 'location'
                 AND location_coverage.is_active IS TRUE
             )
           ORDER BY
             CASE WHEN $12::numeric IS NULL THEN
               CASE WHEN lower(l.locality) = lower($6)
                 AND ($7::text IS NULL OR lower(l.administrative_area) = lower($7)) THEN 0 ELSE 1 END
             ELSE 0 END,
             CASE WHEN $12::numeric IS NOT NULL AND l.latitude IS NOT NULL AND l.longitude IS NOT NULL
               THEN 6371 * acos(LEAST(1.0, GREATEST(-1.0,
                 sin(radians($13::numeric)) * sin(radians(l.latitude))
                 + cos(radians($13::numeric)) * cos(radians(l.latitude))
                 * cos(radians(l.longitude) - radians($14::numeric))
               ))) ELSE 999999 END,
             l.created_at ASC LIMIT 1
         ) loc ON TRUE
         WHERE s.status = 'published'
           AND s.service_category_slug = $1
           AND ($2::text IS NULL OR s.service_subcategory_slug = $2)
           AND ($3 = 'hybrid' OR s.delivery_mode = $3 OR s.delivery_mode = 'hybrid')
           AND (s.service_subcategory_slug IS NULL OR (
             sc.slug IS NOT NULL AND sc.booking_request_enabled IS TRUE
           ))
           AND EXISTS (
             SELECT 1 FROM public.provider_members m
             WHERE m.provider_id = p.id AND m.membership_status = 'active'
               AND m.member_role IN ('owner','admin','operations','worker')
           )
           AND EXISTS (
             SELECT 1 FROM public.provider_service_prices price
             WHERE price.service_id = s.id AND price.provider_id = s.provider_id
               AND price.is_active IS TRUE AND price.valid_from <= NOW()
               AND (price.valid_until IS NULL OR price.valid_until > NOW())
           )
           AND public.provider_service_slot_is_available(s.id, $4::timestamptz, $5::timestamptz)
           AND (
             ($3 = 'remote' OR ($3 = 'hybrid' AND s.delivery_mode = 'remote'))
             OR (($3 = 'at_provider' OR ($3 = 'hybrid' AND s.delivery_mode = 'at_provider')) AND (
               ($12::numeric IS NOT NULL AND loc.latitude IS NOT NULL
                 AND 6371 * acos(LEAST(1.0, GREATEST(-1.0,
                   sin(radians($13::numeric)) * sin(radians(loc.latitude))
                   + cos(radians($13::numeric)) * cos(radians(loc.latitude))
                   * cos(radians(loc.longitude) - radians($14::numeric))
                 ))) <= $15::numeric)
               OR ($12::numeric IS NULL AND loc.country_code = $8 AND lower(loc.locality) = lower($6)
                 AND ($7::text IS NULL OR lower(loc.administrative_area) = lower($7)))
             ))
             OR (($3 IN ('at_customer','venue') OR ($3 = 'hybrid' AND s.delivery_mode IN ('at_customer','venue','hybrid'))) AND EXISTS (
               SELECT 1 FROM public.provider_service_coverage cov
               WHERE cov.provider_id = p.id AND cov.service_id = s.id AND cov.is_active IS TRUE
                 AND (cov.country_code = $8 OR (cov.coverage_type = 'location' AND EXISTS (
                   SELECT 1 FROM public.store_service_locations country_loc
                   WHERE country_loc.id = cov.location_id AND country_loc.provider_id = p.id
                     AND country_loc.country_code = $8
                 )))
                 AND (
                   ($12::numeric IS NULL AND (
                     lower(cov.locality) = lower($6)
                     OR (cov.coverage_type = 'location' AND EXISTS (
                       SELECT 1 FROM public.store_service_locations locality_loc
                       WHERE locality_loc.id = cov.location_id AND locality_loc.provider_id = p.id
                         AND lower(locality_loc.locality) = lower($6)
                         AND ($7::text IS NULL OR lower(locality_loc.administrative_area) = lower($7))
                     ))
                     OR (cov.locality IS NULL AND $7::text IS NOT NULL
                       AND lower(cov.administrative_area) = lower($7))
                   ))
                   OR ($13::numeric IS NOT NULL AND cov.location_id IS NOT NULL AND EXISTS (
                     SELECT 1 FROM public.store_service_locations cl
                     WHERE cl.id = cov.location_id AND cl.provider_id = p.id
                       AND cl.latitude IS NOT NULL AND cl.longitude IS NOT NULL
                       AND 6371 * acos(LEAST(1.0, GREATEST(-1.0,
                         sin(radians($13::numeric)) * sin(radians(cl.latitude))
                         + cos(radians($13::numeric)) * cos(radians(cl.latitude))
                         * cos(radians(cl.longitude) - radians($14::numeric))
                       ))) <= $15::numeric
                   ))
                 )
             ))
           )
         ORDER BY s.provider_id, s.id
       )
       INSERT INTO public.service_request_recipients (request_id, provider_id, service_id, distance_km)
       SELECT $9, provider_id, service_id, distance_km FROM eligible
       RETURNING id, provider_id, service_id`,
      [
        categorySlug, subcategorySlug, deliveryMode, startsAt, endsAt, locality,
        administrativeArea || null, countryCode, serviceRequest.id, null, null,
        radiusKm, latitude, longitude, radiusKm,
      ],
    );

    if (!recipients.rowCount) {
      const waitlistCapability = await client.query(
        `SELECT c.waitlist_enabled AS category_waitlist,
                COALESCE(sc.waitlist_enabled, FALSE) AS subcategory_waitlist
         FROM public.service_taxonomy_categories c
         LEFT JOIN public.service_taxonomy_subcategories sc
           ON sc.category_slug = c.slug AND sc.slug = $2
         WHERE c.slug = $1`,
        [categorySlug, subcategorySlug],
      );
      let waitlistCount = 0;
      if (waitlistCapability.rows[0]?.category_waitlist
        && (subcategorySlug === null || waitlistCapability.rows[0]?.subcategory_waitlist)) {
        const waitlisted = await client.query(
          `INSERT INTO public.service_waitlist_entries(request_id, provider_id, service_id)
           SELECT DISTINCT ON (s.provider_id) $1, s.provider_id, s.id
           FROM public.provider_services s
           JOIN public.providers p ON p.id = s.provider_id AND p.status = 'approved'
           JOIN public.provider_profiles pp ON pp.provider_id = p.id AND pp.profile_status = 'published'
           JOIN public.provider_service_taxonomy_categories pc
             ON pc.provider_id = p.id AND pc.category_slug = s.service_category_slug
            AND pc.participation_status = 'approved'
           JOIN public.service_taxonomy_categories c
             ON c.slug = s.service_category_slug AND c.waitlist_enabled IS TRUE
           LEFT JOIN public.service_taxonomy_subcategories sc
             ON sc.category_slug = c.slug AND sc.slug = s.service_subcategory_slug
           WHERE s.status = 'published'
             AND s.service_category_slug = $2
             AND ($3::text IS NULL OR s.service_subcategory_slug = $3)
             AND ($4 = 'hybrid' OR s.delivery_mode = $4 OR s.delivery_mode = 'hybrid')
             AND (s.service_subcategory_slug IS NULL OR sc.waitlist_enabled IS TRUE)
             AND EXISTS (
               SELECT 1 FROM public.provider_members m
               WHERE m.provider_id = p.id AND m.membership_status = 'active'
                 AND m.member_role IN ('owner','admin','operations','worker')
             )
             AND EXISTS (
               SELECT 1 FROM public.provider_service_prices price
               WHERE price.service_id = s.id AND price.provider_id = s.provider_id
                 AND price.is_active IS TRUE AND price.valid_from <= NOW()
                 AND (price.valid_until IS NULL OR price.valid_until > NOW())
             )
             AND NOT public.provider_service_slot_is_available(s.id, $5::timestamptz, $6::timestamptz)
             AND (
               $4 = 'remote'
               OR ($4 = 'hybrid' AND s.delivery_mode = 'remote')
               OR (
                 ($4 = 'at_provider' OR ($4 = 'hybrid' AND s.delivery_mode IN ('at_provider','hybrid')))
                 AND EXISTS (
                   SELECT 1 FROM public.provider_service_coverage cov
                   JOIN public.store_service_locations l
                     ON l.id = cov.location_id AND l.provider_id = cov.provider_id
                   WHERE cov.provider_id = p.id AND cov.service_id = s.id
                     AND cov.coverage_type = 'location' AND cov.is_active IS TRUE
                     AND l.country_code = $8
                     AND (
                       ($10::numeric IS NULL AND lower(l.locality) = lower($7)
                         AND ($9::text IS NULL OR lower(l.administrative_area) = lower($9)))
                       OR ($10::numeric IS NOT NULL AND $11::numeric IS NOT NULL
                         AND l.latitude IS NOT NULL AND l.longitude IS NOT NULL
                         AND 6371 * acos(LEAST(1.0, GREATEST(-1.0,
                           sin(radians($11::numeric)) * sin(radians(l.latitude))
                           + cos(radians($11::numeric)) * cos(radians(l.latitude))
                           * cos(radians(l.longitude) - radians($12::numeric))
                         ))) <= $10::numeric)
                     )
                 )
               )
               OR (
                 ($4 IN ('at_customer','venue') OR ($4 = 'hybrid' AND s.delivery_mode IN ('at_customer','venue','hybrid')))
                 AND EXISTS (
                   SELECT 1 FROM public.provider_service_coverage cov
                   WHERE cov.provider_id = p.id AND cov.service_id = s.id AND cov.is_active IS TRUE
                     AND (
                       ($10::numeric IS NULL AND (
                         (cov.country_code = $8 AND (
                           lower(cov.locality) = lower($7)
                           OR (cov.locality IS NULL AND $9::text IS NOT NULL
                             AND lower(cov.administrative_area) = lower($9))
                         ))
                         OR (cov.coverage_type = 'location' AND EXISTS (
                           SELECT 1 FROM public.store_service_locations l
                           WHERE l.id = cov.location_id AND l.provider_id = p.id
                             AND l.country_code = $8 AND lower(l.locality) = lower($7)
                             AND ($9::text IS NULL OR lower(l.administrative_area) = lower($9))
                         ))
                       ))
                       OR ($10::numeric IS NOT NULL AND $11::numeric IS NOT NULL
                         AND cov.coverage_type = 'location' AND EXISTS (
                           SELECT 1 FROM public.store_service_locations l
                           WHERE l.id = cov.location_id AND l.provider_id = p.id
                             AND l.country_code = $8 AND l.latitude IS NOT NULL AND l.longitude IS NOT NULL
                             AND 6371 * acos(LEAST(1.0, GREATEST(-1.0,
                               sin(radians($11::numeric)) * sin(radians(l.latitude))
                               + cos(radians($11::numeric)) * cos(radians(l.latitude))
                               * cos(radians(l.longitude) - radians($12::numeric))
                             ))) <= $10::numeric
                         ))
                     )
                 )
               )
             )
           ORDER BY s.provider_id, s.id
           ON CONFLICT (request_id, provider_id) DO NOTHING
           RETURNING id`,
          [serviceRequest.id, categorySlug, subcategorySlug, deliveryMode, startsAt, endsAt,
            locality, countryCode, administrativeArea || null, radiusKm, latitude, longitude],
        );
        waitlistCount = waitlisted.rowCount;
      }
      if (!waitlistCount) {
        await client.query('ROLLBACK');
        return json({ error: 'No eligible provider currently matches this service, area and time. No request was created.' }, 422);
      }
      await client.query(
        `INSERT INTO public.service_request_events
          (request_id, actor_type, actor_user_id, event_type, event_payload)
         VALUES ($1,'customer',$2,'request.waitlisted',$3::jsonb)`,
        [serviceRequest.id, auth.user.id, JSON.stringify({
          category_slug: categorySlug, subcategory_slug: subcategorySlug,
          delivery_mode: deliveryMode, locality, waitlist_count: waitlistCount,
        })],
      );
      await client.query('COMMIT');
      return json({
        request: serviceRequest, recipient_count: 0, waitlist_count: waitlistCount,
        matching: { distance_calculated: latitude !== null && deliveryMode !== 'remote', exact_address_shared: false },
      }, 201);
    }
    await client.query(
      `INSERT INTO public.service_request_events
        (request_id, actor_type, actor_user_id, event_type, event_payload)
       VALUES ($1,'customer',$2,'request.created',$3::jsonb)`,
      [serviceRequest.id, auth.user.id, JSON.stringify({
        category_slug: categorySlug,
        subcategory_slug: subcategorySlug,
        delivery_mode: deliveryMode,
        locality,
        recipient_count: recipients.rowCount,
      })],
    );
    await client.query('COMMIT');
    return json({
      request: serviceRequest,
      recipient_count: recipients.rowCount,
      matching: { distance_calculated: latitude !== null, exact_address_shared: false },
    }, 201);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error?.code === '23505') {
      const replay = await pool.query(
        'SELECT id, request_status, expires_at FROM public.service_requests WHERE requester_auth_user_id = $1 AND idempotency_key = $2',
        [auth.user.id, idempotencyKey],
      ).catch(() => ({ rows: [] }));
      if (replay.rows[0]) return json({ request: replay.rows[0], idempotent_replay: true });
    }
    console.error('[service-requests] create failed', error?.code || error?.message);
    return publicError(error);
  } finally {
    client.release();
  }
}

async function requestFeed(request, pool) {
  const url = new URL(request.url);
  const providerId = url.searchParams.get('providerId');
  const auth = await requireProviderMember(request, pool, { providerId });
  if (auth.error) return json({ error: auth.error }, auth.status);
  try {
    await pool.query(
      `WITH expired AS (
         UPDATE public.service_requests
         SET request_status = 'expired', updated_at = NOW()
         WHERE request_status IN ('open','offered') AND expires_at <= NOW()
         RETURNING id
       ), expired_waitlist AS (
         UPDATE public.service_waitlist_entries w
         SET waitlist_status = 'expired', updated_at = NOW()
         FROM expired e WHERE w.request_id = e.id AND w.waitlist_status IN ('waiting','offered')
         RETURNING w.request_id
       ), expired_offers AS (
         UPDATE public.service_request_offers o
         SET offer_status = 'expired', responded_at = NOW()
         FROM expired e WHERE o.request_id = e.id AND o.offer_status = 'proposed'
         RETURNING o.request_id
       ), expired_recipients AS (
         UPDATE public.service_request_recipients rr
         SET recipient_status = 'expired', responded_at = NOW()
         FROM expired e
         WHERE rr.request_id = e.id AND rr.recipient_status = 'pending'
         RETURNING rr.request_id
       )
       INSERT INTO public.service_request_events(request_id, actor_type, event_type, event_payload)
       SELECT DISTINCT request_id, 'system', 'request.expired', '{}'::jsonb
       FROM (
         SELECT request_id FROM expired_recipients
         UNION ALL SELECT request_id FROM expired_waitlist
         UNION ALL SELECT request_id FROM expired_offers
       ) expired_requests`,
    );
    const result = await pool.query(
      `SELECT r.id AS request_id, r.category_slug, c.name AS category_name,
              r.subcategory_slug, sc.name AS subcategory_name, r.delivery_mode,
              r.country_code, r.administrative_area, r.locality,
              r.requested_starts_at, r.requested_ends_at, r.timezone,
              r.public_budget_minor, r.public_notes, r.expires_at,
              rr.id AS recipient_id, rr.recipient_status, rr.distance_km,
              s.id AS service_id, s.name AS service_name,
              price.price_type, COALESCE(counter.amount_minor, price.amount_minor) AS service_amount_minor,
              commission.commission_policy_id,
              commission.commission_basis_points,
              COALESCE(commission_account.available_minor, 0) AS commission_available_minor,
              CASE WHEN COALESCE(counter.amount_minor, price.amount_minor) IS NOT NULL AND commission.commission_basis_points IS NOT NULL
                THEN round(COALESCE(counter.amount_minor, price.amount_minor) * commission.commission_basis_points / 10000.0)::bigint
                ELSE NULL END AS estimated_commission_minor,
              CASE WHEN COALESCE(counter.amount_minor, price.amount_minor) IS NOT NULL AND commission.commission_basis_points IS NOT NULL
                THEN COALESCE(counter.amount_minor, price.amount_minor) - round(COALESCE(counter.amount_minor, price.amount_minor) * commission.commission_basis_points / 10000.0)::bigint
                ELSE NULL END AS estimated_provider_net_minor,
              CASE WHEN COALESCE(counter.amount_minor, price.amount_minor) IS NOT NULL AND commission.commission_basis_points IS NOT NULL
                THEN GREATEST(round(COALESCE(counter.amount_minor, price.amount_minor) * commission.commission_basis_points / 10000.0)::bigint - COALESCE(commission_account.available_minor,0), 0)
                ELSE NULL END AS commission_topup_required_minor,
              (s.negotiation_enabled AND c.negotiation_enabled
                AND COALESCE(sc.negotiation_enabled, FALSE)) AS negotiation_enabled,
              counter.offer_id AS customer_counter_offer_id,
              counter.amount_minor AS customer_counter_offer_minor
       FROM public.service_request_recipients rr
       JOIN public.service_requests r ON r.id = rr.request_id
       JOIN public.provider_services s ON s.id = rr.service_id AND s.provider_id = rr.provider_id
       JOIN public.service_taxonomy_categories c ON c.slug = r.category_slug
       LEFT JOIN public.service_taxonomy_subcategories sc
         ON sc.category_slug = c.slug AND sc.slug = r.subcategory_slug
       LEFT JOIN LATERAL (
         SELECT price_type, amount_minor FROM public.provider_service_prices p
         WHERE p.service_id = s.id AND p.provider_id = s.provider_id
           AND p.is_active IS TRUE AND p.is_primary IS TRUE
           AND p.valid_from <= NOW() AND (p.valid_until IS NULL OR p.valid_until > NOW())
         ORDER BY p.valid_from DESC LIMIT 1
       ) price ON TRUE
       LEFT JOIN LATERAL (
         SELECT o.id AS offer_id, o.amount_minor
         FROM public.service_request_offers o
         WHERE o.request_id = r.id AND o.recipient_id = rr.id
           AND o.created_by_type = 'customer' AND o.offer_status = 'proposed'
         ORDER BY o.created_at DESC LIMIT 1
       ) counter ON TRUE
       LEFT JOIN LATERAL (
         SELECT p.id AS commission_policy_id, p.commission_basis_points
         FROM public.provider_commission_policies p
         JOIN public.provider_commission_policy_approvals approval
           ON approval.policy_id=p.id AND approval.approval_status='approved'
         WHERE p.is_active IS TRUE AND p.effective_from <= NOW()
           AND (p.effective_until IS NULL OR p.effective_until > NOW())
         ORDER BY p.effective_from DESC LIMIT 1
       ) commission ON TRUE
       LEFT JOIN public.provider_commission_accounts commission_account
         ON commission_account.provider_id=rr.provider_id AND commission_account.currency_code='ZAR'
       WHERE rr.provider_id = $1 AND rr.recipient_status = 'pending'
         AND r.request_status IN ('open','offered') AND r.expires_at > NOW()
       ORDER BY r.expires_at ASC, rr.matched_at ASC
       LIMIT 100`,
      [auth.membership.provider_id],
    );
    return json({
      requests: result.rows,
      provider: { id: auth.membership.provider_id, role: auth.membership.member_role },
      privacy: { exact_address_included: false, contact_details_included: false, private_budget_included: false },
      matching: { radius_distance_is_estimate: true, no_coordinates_label: 'Distance unavailable' },
    });
  } catch (error) {
    console.error('[service-requests] feed failed', error?.code || error?.message);
    return publicError(error);
  }
}


async function requestProviderCategory(request, pool, body) {
  const providerId = String(body.providerId || '');
  const auth = await requireProviderMember(request, pool, { providerId, allowedRoles: ['owner', 'admin'] });
  if (auth.error) return json({ error: auth.error }, auth.status);
  const categorySlug = String(body.categorySlug || '');
  if (!slugPattern.test(categorySlug)) return json({ error: 'A valid categorySlug is required.' }, 400);
  try {
    const result = await pool.query(
      `INSERT INTO public.provider_service_taxonomy_categories(provider_id, category_slug, participation_status)
       SELECT $1, c.slug, 'pending'
       FROM public.service_taxonomy_categories c
       WHERE c.slug = $2 AND c.provider_onboarding_enabled IS TRUE
       ON CONFLICT (provider_id, category_slug) DO UPDATE
         SET requested_at = CASE WHEN provider_service_taxonomy_categories.participation_status = 'rejected'
           THEN NOW() ELSE provider_service_taxonomy_categories.requested_at END,
             participation_status = CASE WHEN provider_service_taxonomy_categories.participation_status = 'rejected'
           THEN 'pending' ELSE provider_service_taxonomy_categories.participation_status END
       RETURNING provider_id, category_slug, participation_status, requested_at`,
      [auth.membership.provider_id, categorySlug],
    );
    if (!result.rowCount) return json({ error: 'This category is not currently accepting provider applications.' }, 409);
    return json({ participation: result.rows[0] }, 202);
  } catch (error) {
    return publicError(error);
  }
}

async function createProviderService(request, pool, body) {
  const providerId = String(body.providerId || '');
  const auth = await requireProviderMember(request, pool, { providerId, allowedRoles: ['owner', 'admin', 'operations'] });
  if (auth.error) return json({ error: auth.error }, auth.status);
  const categorySlug = String(body.categorySlug || '');
  const subcategorySlug = body.subcategorySlug == null || body.subcategorySlug === '' ? null : String(body.subcategorySlug);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const deliveryMode = String(body.deliveryMode || '');
  const deliveryModel = String(body.deliveryModel || 'appointment');
  const durationMinutes = body.durationMinutes == null ? null : Number(body.durationMinutes);
  const priceType = String(body.priceType || '');
  const amountMinor = body.amountMinor == null || body.amountMinor === '' ? null : Number(body.amountMinor);
  const negotiationEnabled = body.negotiationEnabled === true;
  const slug = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);
  if (!slugPattern.test(categorySlug) || (subcategorySlug && !slugPattern.test(subcategorySlug))
    || name.length < 2 || name.length > 160 || description.length > 10000
    || !deliveryModes.has(deliveryMode)
    || !['appointment', 'on_demand', 'consultation', 'project', 'recurring', 'experience'].includes(deliveryModel)
    || (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 10080))
    || !['fixed', 'starting_at', 'hourly', 'per_person', 'package', 'recurring', 'quote_required', 'free'].includes(priceType)
    || (priceType === 'quote_required' ? amountMinor !== null : !Number.isSafeInteger(amountMinor) || amountMinor < 0)
    || (priceType === 'free' && amountMinor !== 0)) {
    return json({ error: 'Service name, category, delivery, duration or price details are invalid.' }, 400);
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const provider = await client.query(
      'SELECT id, legacy_store_id, status FROM public.providers WHERE id = $1 FOR UPDATE',
      [auth.membership.provider_id],
    );
    if (!provider.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Provider not found.' }, 404);
    }
    const capabilities = await client.query(
      `SELECT c.negotiation_enabled AS category_negotiation,
              COALESCE(sc.negotiation_enabled,FALSE) AS subcategory_negotiation
       FROM public.service_taxonomy_categories c
       LEFT JOIN public.service_taxonomy_subcategories sc
         ON sc.category_slug = c.slug AND sc.slug = $2
       JOIN public.provider_service_taxonomy_categories pc
         ON pc.provider_id = $3 AND pc.category_slug = c.slug
        AND pc.participation_status = 'approved'
       WHERE c.slug = $1 AND c.service_publishing_enabled IS TRUE
         AND ($2::text IS NULL OR (
           sc.slug IS NOT NULL AND sc.service_publishing_enabled IS TRUE
         ))`,
      [categorySlug, subcategorySlug, auth.membership.provider_id],
    );
    if (!capabilities.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Provider category participation must be approved before adding services.' }, 409);
    }
    if (negotiationEnabled && (!capabilities.rows[0].category_negotiation || !capabilities.rows[0].subcategory_negotiation)) {
      await client.query('ROLLBACK');
      return json({ error: 'Negotiation is not enabled for this service category.' }, 403);
    }
    const created = await client.query(
      `INSERT INTO public.provider_services (
         store_id, provider_id, name, slug, description, marketplace_category_id,
         marketplace_subcategory_id, service_category_slug, service_subcategory_slug,
         delivery_model, delivery_mode, duration_minutes, requires_approval,
         status, negotiation_enabled
       ) VALUES ($1,$2,$3,$4,$5,NULL,NULL,$6,$7,$8,$9,$10,TRUE,'draft',$11)
       RETURNING id, provider_id, name, slug, description, service_category_slug,
                 service_subcategory_slug, delivery_model, delivery_mode,
                 duration_minutes, status, negotiation_enabled, created_at`,
      [
        provider.rows[0].legacy_store_id, auth.membership.provider_id, name, slug,
        description || null, categorySlug, subcategorySlug, deliveryModel,
        deliveryMode, durationMinutes, negotiationEnabled,
      ],
    );
    const service = created.rows[0];
    await client.query(
      `INSERT INTO public.provider_service_prices (
         service_id, provider_id, price_type, amount_minor, currency_code,
         is_primary, is_active, valid_from
       ) VALUES ($1,$2,$3,$4,'ZAR',TRUE,TRUE,NOW())`,
      [service.id, auth.membership.provider_id, priceType, amountMinor],
    );
    await client.query('COMMIT');
    return json({ service }, 201);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[service-requests] service creation failed', error?.code || error?.message);
    return publicError(error);
  } finally {
    client.release();
  }
}



async function setNegotiationBounds(request, pool, body) {
  const auth = await requireProviderMember(request, pool, {
    providerId: String(body.providerId || ''), allowedRoles: ['owner', 'admin'],
  });
  if (auth.error) return json({ error: auth.error }, auth.status);
  if (!uuidPattern.test(String(body.serviceId || ''))) return json({ error: 'A valid serviceId is required.' }, 400);
  const minimum = body.minimumOfferMinor == null || body.minimumOfferMinor === '' ? null : Number(body.minimumOfferMinor);
  const maximum = body.maximumOfferMinor == null || body.maximumOfferMinor === '' ? null : Number(body.maximumOfferMinor);
  if (minimum === null && maximum === null
    || (minimum !== null && (!Number.isSafeInteger(minimum) || minimum < 0))
    || (maximum !== null && (!Number.isSafeInteger(maximum) || maximum < 0))
    || (minimum !== null && maximum !== null && maximum < minimum)) {
    return json({ error: 'Set a valid minimum or maximum offer bound in ZAR minor units.' }, 400);
  }
  try {
    const result = await pool.query(
      `INSERT INTO public.provider_service_negotiation_settings
        (provider_id, service_id, minimum_offer_minor, maximum_offer_minor, updated_at)
       SELECT s.provider_id, s.id, $3, $4, NOW()
       FROM public.provider_services s
       JOIN public.service_taxonomy_categories c ON c.slug = s.service_category_slug
       LEFT JOIN public.service_taxonomy_subcategories sc
         ON sc.category_slug = c.slug AND sc.slug = s.service_subcategory_slug
       WHERE s.id = $1 AND s.provider_id = $2 AND s.negotiation_enabled IS TRUE
         AND c.negotiation_enabled IS TRUE AND COALESCE(sc.negotiation_enabled,FALSE) IS TRUE
       ON CONFLICT (provider_id, service_id) DO UPDATE SET
         minimum_offer_minor = EXCLUDED.minimum_offer_minor,
         maximum_offer_minor = EXCLUDED.maximum_offer_minor,
         updated_at = NOW()
       RETURNING provider_id, service_id, minimum_offer_minor IS NOT NULL AS minimum_configured,
                 maximum_offer_minor IS NOT NULL AS maximum_configured`,
      [body.serviceId, auth.membership.provider_id, minimum, maximum],
    );
    if (!result.rowCount) return json({ error: 'Negotiation is not enabled for this provider service.' }, 409);
    return json({ negotiation_bounds: result.rows[0] });
  } catch (error) {
    return publicError(error);
  }
}

async function saveProviderLocation(request, pool, body) {
  const auth = await requireProviderMember(request, pool, {
    providerId: String(body.providerId || ''), allowedRoles: ['owner', 'admin', 'operations'],
  });
  if (auth.error) return json({ error: auth.error }, auth.status);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const locality = typeof body.locality === 'string' ? body.locality.trim() : '';
  const countryCode = String(body.countryCode || 'ZA').toUpperCase();
  const locationType = String(body.locationType || 'business');
  const latitude = body.latitude == null || body.latitude === '' ? null : Number(body.latitude);
  const longitude = body.longitude == null || body.longitude === '' ? null : Number(body.longitude);
  if (name.length < 1 || name.length > 120 || locality.length < 1 || locality.length > 120
    || !/^[A-Z]{2}$/.test(countryCode)
    || !['business','venue','service_base','remote_contact'].includes(locationType)
    || (latitude === null) !== (longitude === null)
    || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
    return json({ error: 'Location name, type, locality, country and optional coordinates are invalid.' }, 400);
  }
  if (locationType === 'remote_contact' && (body.addressLine1 || body.addressLine2)) {
    return json({ error: 'Remote contact locations cannot contain a physical address.' }, 400);
  }
  try {
    const result = await pool.query(
      `INSERT INTO public.store_service_locations (
         store_id, provider_id, name, location_type, address_line_1, address_line_2,
         locality, administrative_area, postal_code, country_code, public_address,
         is_active, latitude, longitude
       )
       SELECT p.legacy_store_id, p.id, $2, $3, $4, $5, $6, $7, $8, $9,
              FALSE, TRUE, $10, $11
       FROM public.providers p WHERE p.id = $1
       RETURNING id, provider_id, name, location_type, locality, administrative_area,
                 postal_code, country_code, public_address, latitude IS NOT NULL AS has_coordinates`,
      [
        auth.membership.provider_id, name, locationType,
        typeof body.addressLine1 === 'string' ? body.addressLine1.trim().slice(0, 240) || null : null,
        typeof body.addressLine2 === 'string' ? body.addressLine2.trim().slice(0, 240) || null : null,
        locality, typeof body.administrativeArea === 'string' ? body.administrativeArea.trim().slice(0, 120) || null : null,
        typeof body.postalCode === 'string' ? body.postalCode.trim().slice(0, 20) || null : null,
        countryCode, latitude, longitude,
      ],
    );
    if (!result.rowCount) return json({ error: 'Provider not found.' }, 404);
    return json({ location: result.rows[0] }, 201);
  } catch (error) {
    return publicError(error);
  }
}

async function saveServiceCoverage(request, pool, body) {
  const auth = await requireProviderMember(request, pool, {
    providerId: String(body.providerId || ''), allowedRoles: ['owner', 'admin', 'operations'],
  });
  if (auth.error) return json({ error: auth.error }, auth.status);
  if (!uuidPattern.test(String(body.serviceId || ''))) return json({ error: 'A valid serviceId is required.' }, 400);
  const coverageType = String(body.coverageType || '');
  const countryCode = String(body.countryCode || 'ZA').toUpperCase();
  const administrativeArea = typeof body.administrativeArea === 'string' ? body.administrativeArea.trim() : null;
  const locality = typeof body.locality === 'string' ? body.locality.trim() : null;
  const postalCode = typeof body.postalCode === 'string' ? body.postalCode.trim() : null;
  const locationId = body.locationId == null || body.locationId === '' ? null : String(body.locationId);
  if (!['location','country','administrative_area','locality','postal_code'].includes(coverageType)) {
    return json({ error: 'A supported service coverage type is required.' }, 400);
  }
  if (coverageType === 'location' && !uuidPattern.test(String(locationId || ''))) return json({ error: 'A valid locationId is required.' }, 400);
  if (coverageType !== 'location' && !/^[A-Z]{2}$/.test(countryCode)) return json({ error: 'A two-letter country code is required.' }, 400);
  if (coverageType === 'administrative_area' && (!administrativeArea || administrativeArea.length > 120)
    || coverageType === 'locality' && (!locality || locality.length > 120)
    || coverageType === 'postal_code' && (!postalCode || postalCode.length > 20)) {
    return json({ error: 'The selected coverage area is incomplete.' }, 400);
  }
  try {
    const result = await pool.query(
      `INSERT INTO public.provider_service_coverage (
         store_id, provider_id, service_id, location_id, coverage_type,
         country_code, administrative_area, locality, postal_code, is_active
       )
       SELECT p.legacy_store_id, p.id, s.id, $3, $4,
              CASE WHEN $4 = 'location' THEN NULL ELSE $5 END,
              CASE WHEN $4 = 'administrative_area' THEN $6 ELSE NULL END,
              CASE WHEN $4 = 'locality' THEN $7 ELSE NULL END,
              CASE WHEN $4 = 'postal_code' THEN $8 ELSE NULL END,
              TRUE
       FROM public.providers p
       JOIN public.provider_services s ON s.provider_id = p.id AND s.id = $2
       WHERE p.id = $1
         AND ($4 <> 'location' OR EXISTS (
           SELECT 1 FROM public.store_service_locations l
           WHERE l.id = $3 AND l.provider_id = p.id AND l.is_active IS TRUE
         ))
       RETURNING id, provider_id, service_id, location_id, coverage_type,
                 country_code, administrative_area, locality, postal_code, is_active`,
      [auth.membership.provider_id, body.serviceId, locationId, coverageType,
        coverageType === 'location' ? null : countryCode,
        administrativeArea, locality, postalCode],
    );
    if (!result.rowCount) return json({ error: 'Provider service or location not found.' }, 404);
    return json({ coverage: result.rows[0] }, 201);
  } catch (error) {
    return publicError(error);
  }
}

async function saveProviderAvailability(request, pool, body) {
  const providerId = String(body.providerId || '');
  const auth = await requireProviderMember(request, pool, { providerId, allowedRoles: ['owner', 'admin', 'operations'] });
  if (auth.error) return json({ error: auth.error }, auth.status);
  if (!uuidPattern.test(String(body.serviceId || ''))) return json({ error: 'A valid serviceId is required.' }, 400);
  const weekday = Number(body.weekday);
  const startTime = String(body.startLocalTime || '');
  const endTime = String(body.endLocalTime || '');
  const timezone = String(body.timezone || 'Africa/Johannesburg');
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6
    || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)
    || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)
    || endTime <= startTime) {
    return json({ error: 'A valid weekday and same-day availability interval are required.' }, 400);
  }
  try {
    const result = await pool.query(
      `INSERT INTO public.service_availability_rules (
         store_id, provider_id, service_id, weekday, start_local_time, end_local_time,
         timezone, is_active
       )
       SELECT p.legacy_store_id, p.id, s.id, $3, $4::time, $5::time, $6, TRUE
       FROM public.providers p
       JOIN public.provider_services s ON s.provider_id = p.id AND s.id = $2
       WHERE p.id = $1 AND s.status IN ('draft','pending_review','published')
       RETURNING id, service_id, weekday, start_local_time, end_local_time, timezone, is_active`,
      [auth.membership.provider_id, body.serviceId, weekday, startTime, endTime, timezone],
    );
    if (!result.rowCount) return json({ error: 'Provider service not found.' }, 404);
    return json({ availability: result.rows[0] }, 201);
  } catch (error) {
    return publicError(error);
  }
}

async function providerAction(request, pool, body) {
  const providerId = String(body.providerId || '');
  const auth = await requireProviderMember(request, pool, { providerId, allowedRoles: ['owner', 'admin', 'operations', 'worker'] });
  if (auth.error) return json({ error: auth.error }, auth.status);
  if (!['submit_service_for_review', 'claim_waitlist'].includes(body.action) && !uuidPattern.test(String(body.requestId || ''))) return json({ error: 'A valid requestId is required.' }, 400);
  const provider = auth.membership.provider_id;
  const actor = auth.user.id;
  const idempotencyKey = request.headers.get('idempotency-key') || body.idempotencyKey || '';
  if (['claim_waitlist', 'accept_offer', 'accept_request', 'decline_request', 'propose_price'].includes(body.action)
    && (idempotencyKey.length < 8 || idempotencyKey.length > 120)) {
    return json({ error: 'An Idempotency-Key is required.' }, 400);
  }

  if (body.action === 'claim_waitlist') {
    if (!uuidPattern.test(String(body.waitlistId || ''))) return json({ error: 'A valid waitlistId is required.' }, 400);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const waitlist = await client.query(
        `SELECT w.id, w.request_id, w.service_id, w.waitlist_status,
                r.request_status, r.requested_starts_at, r.requested_ends_at, r.expires_at
         FROM public.service_waitlist_entries w
         JOIN public.service_requests r ON r.id = w.request_id
         WHERE w.id = $1 AND w.provider_id = $2
         FOR UPDATE OF w, r`,
        [body.waitlistId, provider],
      );
      if (!waitlist.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'This waitlist request is no longer available.' }, 409);
      }
      const row = waitlist.rows[0];
      const replay = await client.query(
        `SELECT id FROM public.service_request_events
         WHERE request_id = $1 AND actor_user_id = $2 AND event_type = 'waitlist.provider_offered'
           AND idempotency_key = $3 LIMIT 1`,
        [row.request_id, actor, idempotencyKey],
      );
      if (replay.rowCount) {
        await client.query('COMMIT');
        return json({ offered: true, request_id: row.request_id, idempotent_replay: true });
      }
      if (row.waitlist_status !== 'waiting' || row.request_status !== 'open'
        || new Date(row.expires_at).getTime() <= Date.now()) {
        await client.query('ROLLBACK');
        return json({ error: 'This waitlist request is no longer available.' }, 409);
      }
      const available = await client.query(
        'SELECT public.provider_service_slot_is_available($1,$2::timestamptz,$3::timestamptz) AS available',
        [row.service_id, row.requested_starts_at, row.requested_ends_at],
      );
      if (!available.rows[0]?.available) {
        await client.query('ROLLBACK');
        return json({ error: 'The requested time is still unavailable.' }, 409);
      }
      await client.query(
        `INSERT INTO public.service_request_recipients(request_id, provider_id, service_id)
         VALUES ($1,$2,$3) ON CONFLICT (request_id, provider_id) DO NOTHING`,
        [row.request_id, provider, row.service_id],
      );
      await client.query(
        `UPDATE public.service_waitlist_entries
         SET waitlist_status = 'offered', updated_at = NOW() WHERE id = $1`,
        [row.id],
      );
      await client.query(
        `INSERT INTO public.service_request_events
          (request_id, actor_type, actor_user_id, provider_id, event_type, event_payload, idempotency_key)
         VALUES ($1,'provider',$2,$3,'waitlist.provider_offered',$4::jsonb,$5)`,
        [row.request_id, actor, provider, JSON.stringify({ waitlist_id: row.id }), idempotencyKey],
      );
      await client.query('COMMIT');
      return json({ offered: true, request_id: row.request_id });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      return publicError(error);
    } finally { client.release(); }
  }

  if (body.action === 'submit_service_for_review') {
    if (!uuidPattern.test(String(body.serviceId || ''))) return json({ error: 'A valid serviceId is required.' }, 400);
    try {
      const result = await pool.query(
        `UPDATE public.provider_services
         SET status = 'pending_review', updated_at = NOW()
         WHERE id = $1 AND provider_id = $2 AND status = 'draft'
         RETURNING id, name, status, updated_at`,
        [body.serviceId, provider],
      );
      if (!result.rowCount) return json({ error: 'Draft service not found or not eligible for review.' }, 409);
      return json({ service: result.rows[0] }, 202);
    } catch (error) {
      return publicError(error);
    }
  }

  if (body.action === 'accept_offer') {
    if (!uuidPattern.test(String(body.offerId || ''))) return json({ error: 'A valid offerId is required.' }, 400);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const offer = await client.query(
        `SELECT o.id, o.recipient_id, o.offer_status, o.created_by_type,
                rr.recipient_status, r.request_status, r.accepted_provider_id, r.booking_id, r.expires_at
         FROM public.service_request_offers o
         JOIN public.service_request_recipients rr
           ON rr.id = o.recipient_id AND rr.provider_id = o.provider_id
         JOIN public.service_requests r ON r.id = o.request_id
         WHERE o.id = $1 AND o.request_id = $2 AND o.provider_id = $3
         FOR UPDATE OF o, rr, r`,
        [body.offerId, body.requestId, provider],
      );
      if (offer.rowCount && offer.rows[0].request_status === 'accepted'
        && offer.rows[0].accepted_provider_id === provider && offer.rows[0].booking_id) {
        await client.query('COMMIT');
        return json({ accepted: true, booking_id: offer.rows[0].booking_id, idempotent_replay: true });
      }
      if (!offer.rowCount || offer.rows[0].offer_status !== 'proposed'
        || offer.rows[0].created_by_type !== 'customer'
        || offer.rows[0].recipient_status !== 'pending'
        || new Date(offer.rows[0].expires_at).getTime() <= Date.now()) {
        await client.query('ROLLBACK');
        return json({ error: 'A pending customer counter-offer is required.' }, 409);
      }
      await client.query(
        "UPDATE public.service_request_offers SET offer_status = 'accepted', responded_at = NOW() WHERE id = $1",
        [body.offerId],
      );
      const accepted = await client.query(
        'SELECT public.accept_service_request($1,$2,$3,$4) AS booking_id',
        [body.requestId, provider, actor, idempotencyKey],
      );
      await client.query('COMMIT');
      return json({ accepted: true, booking_id: accepted.rows[0].booking_id });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('[service-requests] customer counter-offer acceptance failed', error?.code || error?.message);
      return publicError(error);
    } finally {
      client.release();
    }
  }

  if (body.action === 'accept_request') {
    try {
      const result = await pool.query(
        'SELECT public.accept_service_request($1,$2,$3,$4) AS booking_id',
        [body.requestId, provider, actor, idempotencyKey],
      );
      return json({ accepted: true, booking_id: result.rows[0].booking_id });
    } catch (error) {
      console.error('[service-requests] accept failed', error?.code || error?.message);
      return publicError(error);
    }
  }

  if (body.action === 'decline_request') {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const replay = await client.query(
        `SELECT id FROM public.service_request_events
         WHERE request_id = $1 AND actor_user_id = $2 AND event_type = 'recipient.declined'
           AND idempotency_key = $3 LIMIT 1`,
        [body.requestId, actor, idempotencyKey],
      );
      if (replay.rowCount) {
        await client.query('COMMIT');
        return json({ declined: true, idempotent_replay: true });
      }
      const recipient = await client.query(
        `UPDATE public.service_request_recipients rr
         SET recipient_status = 'declined', responded_at = NOW()
         FROM public.service_requests r
         WHERE rr.request_id = r.id AND rr.request_id = $1 AND rr.provider_id = $2
           AND rr.recipient_status = 'pending' AND r.request_status IN ('open','offered')
           AND r.expires_at > NOW()
         RETURNING rr.id`,
        [body.requestId, provider],
      );
      if (!recipient.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'This request is no longer available to this provider.' }, 409);
      }
      await client.query(
        `UPDATE public.service_request_offers SET offer_status = 'rejected', responded_at = NOW()
         WHERE recipient_id = $1 AND offer_status = 'proposed'`,
        [recipient.rows[0].id],
      );
      await client.query(
        `UPDATE public.service_requests r SET request_status = 'open', updated_at = NOW()
         WHERE r.id = $1 AND r.request_status = 'offered'
           AND NOT EXISTS (
             SELECT 1 FROM public.service_request_offers o
             WHERE o.request_id = r.id AND o.offer_status = 'proposed'
           )`,
        [body.requestId],
      );
      await client.query(
        `UPDATE public.service_waitlist_entries SET waitlist_status = 'withdrawn', updated_at = NOW()
         WHERE request_id = $1 AND provider_id = $2 AND waitlist_status = 'offered'`,
        [body.requestId, provider],
      );
      await client.query(
        `INSERT INTO public.service_request_events
          (request_id, actor_type, actor_user_id, provider_id, event_type, event_payload, idempotency_key)
         VALUES ($1,'provider',$2,$3,'recipient.declined','{}'::jsonb,$4)`,
        [body.requestId, actor, provider, idempotencyKey],
      );
      await client.query('COMMIT');
      return json({ declined: true });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      return publicError(error);
    } finally { client.release(); }
  }

  if (body.action === 'propose_price') {
    const amount = Number(body.amountMinor);
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!Number.isSafeInteger(amount) || amount < 0 || message.length > 1000) {
      return json({ error: 'A valid ZAR amount and optional short message are required.' }, 400);
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const eligible = await client.query(
        `SELECT rr.id AS recipient_id, rr.service_id, r.request_status, r.expires_at,
                s.negotiation_enabled, c.negotiation_enabled AS category_negotiation,
                COALESCE(sc.negotiation_enabled,FALSE) AS subcategory_negotiation,
                policy.max_offer_rounds,
                setting.minimum_offer_minor, setting.maximum_offer_minor
         FROM public.service_request_recipients rr
         JOIN public.service_requests r ON r.id = rr.request_id
         JOIN public.provider_services s ON s.id = rr.service_id AND s.provider_id = rr.provider_id
         JOIN public.service_taxonomy_categories c ON c.slug = r.category_slug
         LEFT JOIN public.service_taxonomy_subcategories sc
           ON sc.category_slug = c.slug AND sc.slug = r.subcategory_slug
         JOIN public.service_request_policies policy ON policy.id = 1 AND policy.is_active IS TRUE
         LEFT JOIN public.provider_service_negotiation_settings setting
           ON setting.provider_id = rr.provider_id AND setting.service_id = s.id
         WHERE rr.request_id = $1 AND rr.provider_id = $2
           AND rr.recipient_status = 'pending' AND r.expires_at > NOW()
         FOR UPDATE OF rr, r`,
        [body.requestId, provider],
      );
      if (!eligible.rowCount) {
        await client.query('ROLLBACK');
        return json({ error: 'This request is no longer available to this provider.' }, 409);
      }
      const row = eligible.rows[0];
      const replay = await client.query(
        `SELECT id, offer_round, amount_minor, currency_code, offer_status, created_at
         FROM public.service_request_offers
         WHERE recipient_id = $1 AND created_by_type = 'provider' AND idempotency_key = $2 LIMIT 1`,
        [row.recipient_id, idempotencyKey],
      );
      if (replay.rowCount) {
        await client.query('COMMIT');
        return json({ offer: replay.rows[0], idempotent_replay: true });
      }
      if (!row.negotiation_enabled || !row.category_negotiation || !row.subcategory_negotiation) {
        await client.query('ROLLBACK');
        return json({ error: 'Negotiation is not enabled for this service.' }, 403);
      }
      if (row.minimum_offer_minor !== null && amount < Number(row.minimum_offer_minor)
        || row.maximum_offer_minor !== null && amount > Number(row.maximum_offer_minor)) {
        await client.query('ROLLBACK');
        return json({ error: 'The proposed amount is outside the provider’s configured offer range.' }, 400);
      }
      const rounds = await client.query(
        'SELECT count(*)::integer AS total FROM public.service_request_offers WHERE request_id = $1 AND recipient_id = $2',
        [body.requestId, row.recipient_id],
      );
      const nextRound = rounds.rows[0].total + 1;
      if (nextRound > row.max_offer_rounds) {
        await client.query('ROLLBACK');
        return json({ error: 'The maximum number of negotiation rounds has been reached.' }, 409);
      }
      await client.query(
        `UPDATE public.service_request_offers SET offer_status = 'superseded', responded_at = NOW()
         WHERE request_id = $1 AND recipient_id = $2 AND offer_status = 'proposed'`,
        [body.requestId, row.recipient_id],
      );
      const offer = await client.query(
        `INSERT INTO public.service_request_offers
          (request_id, recipient_id, provider_id, created_by_type, created_by_user_id,
           offer_round, amount_minor, message, idempotency_key)
         VALUES ($1,$2,$3,'provider',$4,$5,$6,$7,$8)
         RETURNING id, offer_round, amount_minor, currency_code, offer_status, created_at`,
        [body.requestId, row.recipient_id, provider, actor, nextRound, amount, message || null, idempotencyKey],
      );
      await client.query(
        "UPDATE public.service_requests SET request_status = 'offered', updated_at = NOW() WHERE id = $1",
        [body.requestId],
      );
      await client.query(
        `INSERT INTO public.service_request_events
          (request_id, actor_type, actor_user_id, provider_id, event_type, event_payload, idempotency_key)
         VALUES ($1,'provider',$2,$3,'offer.proposed',$4::jsonb,$5)`,
        [body.requestId, actor, provider, JSON.stringify({ offer_id: offer.rows[0].id, round: nextRound }), idempotencyKey],
      );
      await client.query('COMMIT');
      return json({ offer: offer.rows[0] }, 201);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      return publicError(error);
    } finally { client.release(); }
  }
  return json({ error: 'Unsupported provider request action.' }, 400);
}


async function customerCounterOffer(request, pool, body) {
  const auth = await requireVerifiedCustomer(request);
  if (auth.error) return json({ error: auth.error }, auth.status);
  if (!uuidPattern.test(String(body.requestId || '')) || !uuidPattern.test(String(body.offerId || ''))) {
    return json({ error: 'A valid requestId and offerId are required.' }, 400);
  }
  const idempotencyKey = request.headers.get('idempotency-key') || body.idempotencyKey || '';
  if (idempotencyKey.length < 8 || idempotencyKey.length > 120) return json({ error: 'An Idempotency-Key is required.' }, 400);
  const amount = Number(body.amountMinor);
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!Number.isSafeInteger(amount) || amount < 0 || message.length > 1000) {
    return json({ error: 'A valid ZAR amount and optional short message are required.' }, 400);
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const replay = await client.query(
      `SELECT id, offer_round, amount_minor, currency_code, offer_status, created_at
       FROM public.service_request_offers
       WHERE request_id = $1 AND created_by_user_id = $2
         AND created_by_type = 'customer' AND idempotency_key = $3 LIMIT 1`,
      [body.requestId, auth.user.id, idempotencyKey],
    );
    if (replay.rowCount) {
      await client.query('COMMIT');
      return json({ offer: replay.rows[0], idempotent_replay: true });
    }
    const source = await client.query(
      `SELECT r.id, r.request_status, r.expires_at, o.recipient_id, o.provider_id,
              o.offer_status, o.created_by_type, policy.max_offer_rounds,
              d.private_budget_ceiling_minor,
              s.negotiation_enabled, c.negotiation_enabled AS category_negotiation,
              COALESCE(sc.negotiation_enabled,FALSE) AS subcategory_negotiation
       FROM public.service_requests r
       JOIN public.service_request_offers o ON o.request_id = r.id
       JOIN public.service_request_recipients rr
         ON rr.id = o.recipient_id AND rr.provider_id = o.provider_id
       JOIN public.provider_services s ON s.id = rr.service_id AND s.provider_id = rr.provider_id
       JOIN public.service_taxonomy_categories c ON c.slug = r.category_slug
       LEFT JOIN public.service_taxonomy_subcategories sc
         ON sc.category_slug = c.slug AND sc.slug = r.subcategory_slug
       JOIN public.service_request_private_details d ON d.request_id = r.id
       JOIN public.service_request_policies policy ON policy.id = 1 AND policy.is_active IS TRUE
       WHERE r.id = $1 AND o.id = $2 AND r.requester_auth_user_id = $3
         AND r.request_status IN ('open','offered') AND r.expires_at > NOW()
         AND rr.recipient_status = 'pending'
       FOR UPDATE OF r, o, rr`,
      [body.requestId, body.offerId, auth.user.id],
    );
    if (!source.rowCount || source.rows[0].offer_status !== 'proposed'
      || source.rows[0].created_by_type !== 'provider') {
      await client.query('ROLLBACK');
      return json({ error: 'A current provider proposal is required to make a counter-offer.' }, 409);
    }
    const row = source.rows[0];
    if (!row.negotiation_enabled || !row.category_negotiation || !row.subcategory_negotiation) {
      await client.query('ROLLBACK');
      return json({ error: 'Negotiation is not enabled for this service.' }, 403);
    }
    if (row.private_budget_ceiling_minor !== null && amount > Number(row.private_budget_ceiling_minor)) {
      await client.query('ROLLBACK');
      return json({ error: 'The counter-offer exceeds your private budget ceiling.' }, 400);
    }
    const rounds = await client.query(
      'SELECT count(*)::integer AS total FROM public.service_request_offers WHERE request_id = $1 AND recipient_id = $2',
      [body.requestId, row.recipient_id],
    );
    const nextRound = rounds.rows[0].total + 1;
    if (nextRound > row.max_offer_rounds) {
      await client.query('ROLLBACK');
      return json({ error: 'The maximum number of negotiation rounds has been reached.' }, 409);
    }
    await client.query(
      "UPDATE public.service_request_offers SET offer_status = 'superseded', responded_at = NOW() WHERE id = $1",
      [body.offerId],
    );
    const offer = await client.query(
      `INSERT INTO public.service_request_offers
        (request_id, recipient_id, provider_id, created_by_type, created_by_user_id,
         offer_round, amount_minor, message, idempotency_key)
       VALUES ($1,$2,$3,'customer',$4,$5,$6,$7,$8)
       RETURNING id, offer_round, amount_minor, currency_code, offer_status, created_at`,
      [body.requestId, row.recipient_id, row.provider_id, auth.user.id, nextRound, amount, message || null, idempotencyKey],
    );
    await client.query(
      `INSERT INTO public.service_request_events
        (request_id, actor_type, actor_user_id, provider_id, event_type, event_payload, idempotency_key)
       VALUES ($1,'customer',$2,$3,'offer.countered',$4::jsonb,$5)`,
      [body.requestId, auth.user.id, row.provider_id, JSON.stringify({ offer_id: offer.rows[0].id, round: nextRound }), idempotencyKey],
    );
    await client.query('COMMIT');
    return json({ offer: offer.rows[0] }, 201);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error?.code === '23505') {
      const replay = await pool.query(
        `SELECT id, offer_round, amount_minor, currency_code, offer_status, created_at
         FROM public.service_request_offers
         WHERE request_id = $1 AND created_by_user_id = $2
           AND created_by_type = 'customer' AND idempotency_key = $3 LIMIT 1`,
        [body.requestId, auth.user.id, idempotencyKey],
      ).catch(() => ({ rows: [] }));
      if (replay.rows[0]) return json({ offer: replay.rows[0], idempotent_replay: true });
    }
    return publicError(error);
  } finally {
    client.release();
  }
}

async function cancelCustomerRequest(request, pool, body) {
  const auth = await requireVerifiedCustomer(request);
  if (auth.error) return json({ error: auth.error }, auth.status);
  if (!uuidPattern.test(String(body.requestId || ''))) return json({ error: 'A valid requestId is required.' }, 400);
  const idempotencyKey = request.headers.get('idempotency-key') || body.idempotencyKey || '';
  if (idempotencyKey.length < 8 || idempotencyKey.length > 120) return json({ error: 'An Idempotency-Key is required.' }, 400);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query(
      `SELECT id, request_status, expires_at FROM public.service_requests
       WHERE id = $1 AND requester_auth_user_id = $2 FOR UPDATE`,
      [body.requestId, auth.user.id],
    );
    if (!current.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'This request cannot be cancelled.' }, 409);
    }
    const replay = await client.query(
      `SELECT id FROM public.service_request_events
       WHERE request_id = $1 AND actor_user_id = $2 AND event_type = 'request.cancelled'
         AND idempotency_key = $3 LIMIT 1`,
      [body.requestId, auth.user.id, idempotencyKey],
    );
    if (replay.rowCount) {
      await client.query('COMMIT');
      return json({ cancelled: true, idempotent_replay: true });
    }
    if (!['open', 'offered'].includes(current.rows[0].request_status)
      || new Date(current.rows[0].expires_at).getTime() <= Date.now()) {
      await client.query('ROLLBACK');
      return json({ error: 'This request cannot be cancelled.' }, 409);
    }
    await client.query(
      `UPDATE public.service_requests SET request_status = 'cancelled', updated_at = NOW()
       WHERE id = $1`,
      [body.requestId],
    );
    await client.query(
      `UPDATE public.service_request_recipients
       SET recipient_status = 'withdrawn', responded_at = NOW()
       WHERE request_id = $1 AND recipient_status = 'pending'`,
      [body.requestId],
    );
    await client.query(
      `UPDATE public.service_waitlist_entries SET waitlist_status = 'withdrawn', updated_at = NOW()
       WHERE request_id = $1 AND waitlist_status IN ('waiting','offered')`,
      [body.requestId],
    );
    await client.query(
      `UPDATE public.service_request_offers SET offer_status = 'expired', responded_at = NOW()
       WHERE request_id = $1 AND offer_status = 'proposed'`,
      [body.requestId],
    );
    await client.query(
      `INSERT INTO public.service_request_events
        (request_id, actor_type, actor_user_id, event_type, event_payload, idempotency_key)
       VALUES ($1,'customer',$2,'request.cancelled','{}'::jsonb,$3)`,
      [body.requestId, auth.user.id, idempotencyKey],
    );
    await client.query('COMMIT');
    return json({ cancelled: true });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return publicError(error);
  } finally {
    client.release();
  }
}

async function acceptOffer(request, pool, body) {
  const auth = await requireVerifiedCustomer(request);
  if (auth.error) return json({ error: auth.error }, auth.status);
  if (!uuidPattern.test(String(body.requestId || '')) || !uuidPattern.test(String(body.offerId || ''))) {
    return json({ error: 'A valid requestId and offerId are required.' }, 400);
  }
  const idempotencyKey = request.headers.get('idempotency-key') || body.idempotencyKey || '';
  try {
    const result = await pool.query(
      'SELECT public.accept_service_request_offer($1,$2,$3,$4) AS booking_id',
      [body.requestId, body.offerId, auth.user.id, idempotencyKey],
    );
    return json({ accepted: true, booking_id: result.rows[0].booking_id });
  } catch (error) {
    console.error('[service-requests] offer acceptance failed', error?.code || error?.message);
    return publicError(error);
  }
}



async function providerOverview(request, pool, view) {
  const url = new URL(request.url);
  const providerId = url.searchParams.get('providerId');
  const auth = await requireProviderMember(request, pool, { providerId });
  if (auth.error) return json({ error: auth.error }, auth.status);
  const id = auth.membership.provider_id;
  try {
    if (view === 'provider_locations') {
      const result = await pool.query(
        `SELECT id, name, location_type, locality, administrative_area, postal_code,
                country_code, public_address, latitude IS NOT NULL AS has_coordinates,
                is_active, created_at
         FROM public.store_service_locations WHERE provider_id = $1
         ORDER BY created_at DESC`,
        [id],
      );
      return json({ locations: result.rows });
    }
    if (view === 'waitlist_feed') {
      const result = await pool.query(
        `SELECT w.id AS waitlist_id, r.id AS request_id, w.service_id,
                s.name AS service_name, c.name AS category_name, sc.name AS subcategory_name,
                r.delivery_mode, r.locality, r.administrative_area, r.requested_starts_at,
                r.requested_ends_at, r.timezone, r.public_budget_minor, r.public_notes,
                r.expires_at, w.waitlist_status
         FROM public.service_waitlist_entries w
         JOIN public.service_requests r ON r.id = w.request_id
         JOIN public.provider_services s ON s.id = w.service_id AND s.provider_id = w.provider_id
         JOIN public.service_taxonomy_categories c ON c.slug = r.category_slug
         LEFT JOIN public.service_taxonomy_subcategories sc
           ON sc.category_slug = c.slug AND sc.slug = r.subcategory_slug
         WHERE w.provider_id = $1 AND w.waitlist_status = 'waiting'
           AND r.request_status = 'open' AND r.expires_at > NOW()
         ORDER BY r.expires_at ASC, w.created_at ASC LIMIT 100`,
        [id],
      );
      return json({ waitlist: result.rows });
    }
    if (view === 'provider_categories') {
      const result = await pool.query(
        `SELECT pc.category_slug, c.name, pc.participation_status, pc.requested_at, pc.reviewed_at
         FROM public.provider_service_taxonomy_categories pc
         JOIN public.service_taxonomy_categories c ON c.slug = pc.category_slug
         WHERE pc.provider_id = $1 ORDER BY c.sort_order, c.name`,
        [id],
      );
      return json({ categories: result.rows });
    }
    if (view === 'provider_services') {
      const result = await pool.query(
        `SELECT s.id, s.name, s.slug, s.description, s.service_category_slug,
                c.name AS category_name, s.service_subcategory_slug,
                sc.name AS subcategory_name, s.delivery_model, s.delivery_mode,
                s.duration_minutes, s.status, s.negotiation_enabled,
                COALESCE(prices.items,'[]'::json) AS prices,
                EXISTS (SELECT 1 FROM public.service_availability_rules ar
                  WHERE ar.service_id = s.id AND ar.provider_id = s.provider_id AND ar.is_active IS TRUE) AS has_availability
         FROM public.provider_services s
         JOIN public.service_taxonomy_categories c ON c.slug = s.service_category_slug
         LEFT JOIN public.service_taxonomy_subcategories sc
           ON sc.category_slug = c.slug AND sc.slug = s.service_subcategory_slug
         LEFT JOIN LATERAL (
           SELECT json_agg(json_build_object(
             'id', p.id, 'price_type', p.price_type, 'amount_minor', p.amount_minor,
             'currency_code', p.currency_code, 'is_primary', p.is_primary, 'is_active', p.is_active
           ) ORDER BY p.is_primary DESC, p.created_at) AS items
           FROM public.provider_service_prices p
           WHERE p.service_id = s.id AND p.provider_id = s.provider_id
         ) prices ON TRUE
         WHERE s.provider_id = $1 ORDER BY s.created_at DESC`,
        [id],
      );
      return json({ services: result.rows });
    }
    if (view === 'provider_bookings') {
      const result = await pool.query(
        `SELECT b.id, b.booking_number, b.service_id, s.name AS service_name,
                CASE WHEN $2::text = 'assistant' THEN 'Customer' ELSE b.customer_name END AS customer_name,
                CASE WHEN $2::text = 'assistant' THEN NULL ELSE b.customer_email END AS customer_email,
                CASE WHEN $2::text = 'assistant' THEN NULL ELSE b.customer_phone END AS customer_phone,
                b.starts_at, b.ends_at, b.timezone, b.status, b.amount_minor,
                b.currency_code, b.is_test_data, b.request_id, b.created_at
         FROM public.provider_service_bookings b
         JOIN public.provider_services s ON s.id = b.service_id AND s.provider_id = b.provider_id
         WHERE b.provider_id = $1 AND b.is_test_data IS FALSE
         ORDER BY b.starts_at DESC LIMIT 100`,
        [id, auth.membership.member_role],
      );
      return json({ bookings: result.rows });
    }
  } catch (error) {
    console.error('[service-requests] provider overview failed', error?.code || error?.message);
    return publicError(error);
  }
  return json({ error: 'Unsupported provider overview.' }, 400);
}

async function customerBookings(request, pool) {
  const auth = await requireVerifiedCustomer(request);
  if (auth.error) return json({ error: auth.error }, auth.status);
  try {
    const result = await pool.query(
      `SELECT b.id, b.booking_number, b.service_id, s.name AS service_name,
              p.display_name AS provider_name, b.starts_at, b.ends_at, b.timezone,
              b.status, b.amount_minor, b.currency_code, b.request_id, b.created_at
       FROM public.provider_service_bookings b
       JOIN public.service_requests r ON r.id = b.request_id
       JOIN public.provider_services s ON s.id = b.service_id AND s.provider_id = b.provider_id
       JOIN public.providers p ON p.id = b.provider_id
       WHERE r.requester_auth_user_id = $1 AND b.is_test_data IS FALSE
       ORDER BY b.starts_at DESC LIMIT 100`,
      [auth.user.id],
    );
    return json({ bookings: result.rows });
  } catch (error) {
    return publicError(error);
  }
}

async function customerRequests(request, pool) {
  const auth = await requireVerifiedCustomer(request);
  if (auth.error) return json({ error: auth.error }, auth.status);
  try {
    const result = await pool.query(
      `SELECT r.id, r.category_slug, c.name AS category_name,
              r.subcategory_slug, sc.name AS subcategory_name, r.delivery_mode,
              r.locality, r.administrative_area, r.requested_starts_at, r.requested_ends_at,
              r.timezone, r.public_budget_minor, r.public_notes,
              CASE WHEN r.request_status IN ('open','offered') AND r.expires_at <= NOW() THEN 'expired' ELSE r.request_status END AS request_status,
              r.expires_at, r.accepted_provider_id, r.booking_id, r.created_at,
              COALESCE(offers.items,'[]'::json) AS offers,
              COALESCE(waitlist.provider_count,0)::integer AS waitlist_provider_count
       FROM public.service_requests r
       JOIN public.service_taxonomy_categories c ON c.slug = r.category_slug
       LEFT JOIN public.service_taxonomy_subcategories sc
         ON sc.category_slug = c.slug AND sc.slug = r.subcategory_slug
       LEFT JOIN LATERAL (
         SELECT json_agg(json_build_object(
           'id', o.id, 'provider_id', o.provider_id, 'provider_name', p.display_name, 'amount_minor', o.amount_minor,
           'currency_code', o.currency_code, 'message', o.message,
           'offer_round', o.offer_round, 'created_by_type', o.created_by_type,
           'offer_status', CASE WHEN r.expires_at <= NOW() AND o.offer_status = 'proposed' THEN 'expired' ELSE o.offer_status END, 'created_at', o.created_at
         ) ORDER BY o.created_at DESC) AS items
         FROM public.service_request_offers o
         JOIN public.providers p ON p.id = o.provider_id
         WHERE o.request_id = r.id
       ) offers ON TRUE
       LEFT JOIN LATERAL (
         SELECT count(*) AS provider_count FROM public.service_waitlist_entries w
         WHERE w.request_id = r.id AND w.waitlist_status IN ('waiting','offered') AND r.expires_at > NOW()
       ) waitlist ON TRUE
       WHERE r.requester_auth_user_id = $1
       ORDER BY r.created_at DESC LIMIT 100`,
      [auth.user.id],
    );
    return json({ requests: result.rows });
  } catch (error) {
    return publicError(error);
  }
}

async function providerBookingAction(request, pool, body) {
  const providerId = String(body.providerId || '');
  const auth = await requireProviderMember(request, pool, { providerId, allowedRoles: ['owner', 'admin', 'operations', 'worker'] });
  if (auth.error) return json({ error: auth.error }, auth.status);
  if (!uuidPattern.test(String(body.bookingId || ''))) return json({ error: 'A valid bookingId is required.' }, 400);
  const provider = auth.membership.provider_id;
  const actor = auth.user.id;
  const idempotencyKey = request.headers.get('idempotency-key') || body.idempotencyKey || '';
  if (idempotencyKey.length < 8 || idempotencyKey.length > 120) return json({ error: 'An Idempotency-Key is required.' }, 400);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query(
      `SELECT id, service_id, request_id, status, starts_at, ends_at, timezone
       FROM public.provider_service_bookings
       WHERE id = $1 AND provider_id = $2 AND is_test_data IS FALSE
       FOR UPDATE`,
      [body.bookingId, provider],
    );
    if (!current.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Booking not found for this provider.' }, 404);
    }
    const booking = current.rows[0];
    const expectedEventType = body.action === 'reschedule_booking' ? 'booking.rescheduled' : `booking.${body.action}`;
    const replay = await client.query(
      'SELECT id FROM public.provider_service_booking_events WHERE booking_id = $1 AND event_type = $2 AND idempotency_key = $3 LIMIT 1',
      [booking.id, expectedEventType, idempotencyKey],
    );
    if (replay.rowCount) {
      await client.query('COMMIT');
      return json({ booking, idempotent_replay: true });
    }

    if (body.action === 'mark_no_show' && Date.parse(booking.ends_at) > Date.now()) {
      await client.query('ROLLBACK');
      return json({ error: 'A booking can only be marked no-show after its scheduled end time.' }, 409);
    }

    if (body.action === 'reschedule_booking') {
      if (booking.status !== 'confirmed' || !validInstant(body.startsAt) || !validInstant(body.endsAt)
        || Date.parse(body.endsAt) <= Date.parse(body.startsAt) || Date.parse(body.startsAt) <= Date.now()) {
        await client.query('ROLLBACK');
        return json({ error: 'Only a confirmed booking can be rescheduled to a valid future time.' }, 409);
      }
      await client.query(
        'SELECT id FROM public.provider_services WHERE id = $1 AND provider_id = $2 FOR UPDATE',
        [booking.service_id, provider],
      );
      await client.query(
        `SELECT resource.id
         FROM public.store_service_resources resource
         JOIN public.provider_service_assignments a
           ON a.resource_id = resource.id AND a.provider_id = resource.provider_id
         WHERE a.service_id = $1 AND a.provider_id = $2
           AND a.is_active IS TRUE AND resource.is_active IS TRUE
         ORDER BY resource.id FOR UPDATE OF resource`,
        [booking.service_id, provider],
      );
      await client.query(
        `SELECT person.id
         FROM public.store_service_people person
         JOIN public.provider_service_assignments a
           ON a.person_id = person.id AND a.provider_id = person.provider_id
         WHERE a.service_id = $1 AND a.provider_id = $2
           AND a.is_active IS TRUE AND person.is_active IS TRUE
         ORDER BY person.id FOR UPDATE OF person`,
        [booking.service_id, provider],
      );
      const available = await client.query(
        'SELECT public.provider_service_slot_is_available($1,$2::timestamptz,$3::timestamptz,$4) AS available',
        [booking.service_id, body.startsAt, body.endsAt, booking.id],
      );
      if (!available.rows[0]?.available) {
        await client.query('ROLLBACK');
        return json({ error: 'The replacement time is not available.' }, 409);
      }
      const updated = await client.query(
        `UPDATE public.provider_service_bookings
         SET starts_at = $1, ends_at = $2, updated_at = NOW()
         WHERE id = $3 RETURNING id, starts_at, ends_at, timezone, status`,
        [body.startsAt, body.endsAt, booking.id],
      );
      if (booking.request_id) {
        await client.query(
          'UPDATE public.service_requests SET requested_starts_at = $1, requested_ends_at = $2, updated_at = NOW() WHERE id = $3',
          [body.startsAt, body.endsAt, booking.request_id],
        );
      }
      await client.query(
        `INSERT INTO public.provider_service_booking_events
          (booking_id, provider_id, actor_type, actor_user_id, event_type,
           previous_status, next_status, event_payload, idempotency_key)
         VALUES ($1,$2,'provider',$3,'booking.rescheduled',$4,$4,$5::jsonb,$6)`,
        [booking.id, provider, actor, booking.status, JSON.stringify({
          previous_starts_at: booking.starts_at, previous_ends_at: booking.ends_at,
          starts_at: body.startsAt, ends_at: body.endsAt,
        }), idempotencyKey],
      );
      await client.query('COMMIT');
      return json({ booking: updated.rows[0] });
    }

    const nextStatus = {
      start_booking: 'in_progress',
      complete_booking: 'completed',
      cancel_booking: 'cancelled',
      mark_no_show: 'no_show',
      dispute_booking: 'disputed',
    }[body.action];
    const allowed = {
      requested: [],
      confirmed: ['in_progress', 'cancelled', 'no_show', 'disputed'],
      in_progress: ['completed', 'cancelled', 'disputed'],
      completed: ['disputed'],
      cancelled: [],
      declined: [],
      no_show: ['disputed'],
      disputed: [],
    };
    if (!nextStatus || !allowed[booking.status]?.includes(nextStatus)) {
      await client.query('ROLLBACK');
      return json({ error: 'This booking transition is not permitted.' }, 409);
    }
    const updated = await client.query(
      `UPDATE public.provider_service_bookings
       SET status = $1, updated_at = NOW()
       WHERE id = $2 RETURNING id, status, starts_at, ends_at`,
      [nextStatus, booking.id],
    );
    await client.query(
      `INSERT INTO public.provider_service_booking_events
        (booking_id, provider_id, actor_type, actor_user_id, event_type,
         previous_status, next_status, event_payload, idempotency_key)
       VALUES ($1,$2,'provider',$3,$4,$5,$6,'{}'::jsonb,$7)`,
      [booking.id, provider, actor, `booking.${body.action}`, booking.status, nextStatus, idempotencyKey],
    );
    if (booking.request_id && nextStatus === 'cancelled') {
      await client.query("UPDATE public.service_requests SET request_status = 'cancelled', updated_at = NOW() WHERE id = $1 AND request_status = 'accepted'", [booking.request_id]);
    }
    if (booking.request_id && nextStatus === 'completed') {
      await client.query("UPDATE public.service_requests SET request_status = 'completed', updated_at = NOW() WHERE id = $1 AND request_status = 'accepted'", [booking.request_id]);
    }
    if (booking.request_id && nextStatus === 'no_show') {
      await client.query("UPDATE public.service_requests SET request_status = 'no_show', updated_at = NOW() WHERE id = $1 AND request_status = 'accepted'", [booking.request_id]);
    }
    if (booking.request_id && nextStatus === 'disputed') {
      await client.query("UPDATE public.service_requests SET request_status = 'disputed', updated_at = NOW() WHERE id = $1 AND request_status = 'accepted'", [booking.request_id]);
    }
    if (booking.request_id && nextStatus === 'disputed') {
      await client.query("UPDATE public.service_requests SET request_status = 'disputed', updated_at = NOW() WHERE id = $1 AND request_status = 'accepted'", [booking.request_id]);
    }
    await client.query('COMMIT');
    return json({ booking: updated.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[service-requests] booking transition failed', error?.code || error?.message);
    return publicError(error);
  } finally {
    client.release();
  }
}

async function customerBookingAction(request, pool, body) {
  const auth = await requireVerifiedCustomer(request);
  if (auth.error) return json({ error: auth.error }, auth.status);
  if (!uuidPattern.test(String(body.bookingId || ''))) return json({ error: 'A valid bookingId is required.' }, 400);
  const nextStatus = body.action === 'customer_cancel_booking' ? 'cancelled'
    : body.action === 'customer_dispute_booking' ? 'disputed' : null;
  if (!nextStatus) return json({ error: 'Unsupported customer booking action.' }, 400);
  const idempotencyKey = request.headers.get('idempotency-key') || body.idempotencyKey || '';
  if (idempotencyKey.length < 8 || idempotencyKey.length > 120) return json({ error: 'An Idempotency-Key is required.' }, 400);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query(
      `SELECT b.id, b.provider_id, b.status, b.starts_at, b.request_id
       FROM public.provider_service_bookings b
       JOIN public.service_requests r ON r.id = b.request_id
       WHERE b.id = $1 AND r.requester_auth_user_id = $2 AND b.is_test_data IS FALSE
       FOR UPDATE OF b`,
      [body.bookingId, auth.user.id],
    );
    if (!current.rowCount) {
      await client.query('ROLLBACK');
      return json({ error: 'Booking not found for this customer.' }, 404);
    }
    const booking = current.rows[0];
    const replay = await client.query(
      'SELECT id FROM public.provider_service_booking_events WHERE booking_id = $1 AND event_type = $2 AND idempotency_key = $3 LIMIT 1',
      [booking.id, `booking.${body.action}`, idempotencyKey],
    );
    if (replay.rowCount) {
      await client.query('COMMIT');
      return json({ booking, idempotent_replay: true });
    }
    const allowed = nextStatus === 'cancelled'
      ? ['requested', 'confirmed'].includes(booking.status) && new Date(booking.starts_at).getTime() > Date.now()
      : ['confirmed', 'in_progress', 'completed', 'no_show'].includes(booking.status);
    if (!allowed) {
      await client.query('ROLLBACK');
      return json({ error: 'This booking transition is not permitted.' }, 409);
    }
    const updated = await client.query(
      'UPDATE public.provider_service_bookings SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, status',
      [nextStatus, booking.id],
    );
    if (booking.request_id && nextStatus === 'cancelled') {
      await client.query(
        "UPDATE public.service_requests SET request_status = 'cancelled', updated_at = NOW() WHERE id = $1 AND request_status = 'accepted'",
        [booking.request_id],
      );
    }
    if (booking.request_id && nextStatus === 'disputed') {
      await client.query(
        "UPDATE public.service_requests SET request_status = 'disputed', updated_at = NOW() WHERE id = $1 AND request_status = 'accepted'",
        [booking.request_id],
      );
    }
    await client.query(
      `INSERT INTO public.provider_service_booking_events
        (booking_id, provider_id, actor_type, actor_user_id, event_type,
         previous_status, next_status, event_payload, idempotency_key)
       VALUES ($1,$2,'customer',$3,$4,$5,$6,'{}'::jsonb,$7)`,
      [booking.id, booking.provider_id, auth.user.id, `booking.${body.action}`, booking.status, nextStatus, idempotencyKey],
    );
    await client.query('COMMIT');
    return json({ booking: updated.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return publicError(error);
  } finally {
    client.release();
  }
}

async function bookingPrivateDetails(request, pool) {
  const url = new URL(request.url);
  const providerId = url.searchParams.get('providerId');
  const bookingId = url.searchParams.get('bookingId');
  if (!uuidPattern.test(String(bookingId || ''))) return json({ error: 'A valid bookingId is required.' }, 400);
  const auth = await requireProviderMember(request, pool, { providerId, allowedRoles: ['owner', 'admin', 'operations', 'worker'] });
  if (auth.error) return json({ error: auth.error }, auth.status);
  const result = await pool.query(
    `SELECT d.contact_name, d.contact_email, d.contact_phone,
            d.exact_address_line_1, d.exact_address_line_2,
            d.released_at
     FROM public.provider_service_bookings b
     JOIN public.service_request_private_details d ON d.request_id = b.request_id
     WHERE b.id = $1 AND b.provider_id = $2
       AND d.released_to_provider_id = $2 AND d.released_at IS NOT NULL
     LIMIT 1`,
    [bookingId, auth.membership.provider_id],
  );
  if (!result.rowCount) return json({ error: 'Private customer details have not been released for this booking.' }, 404);
  return json({ details: result.rows[0] });
}

export async function handleServiceRequestRoute(request, pool, body = null) {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.searchParams.get('view') === 'request_feed') {
    return requestFeed(request, pool);
  }
  if (request.method === 'GET' && ['provider_categories','provider_services','provider_bookings','provider_locations','waitlist_feed'].includes(url.searchParams.get('view'))) {
    return providerOverview(request, pool, url.searchParams.get('view'));
  }
  if (request.method === 'GET' && url.searchParams.get('view') === 'my_requests') {
    return customerRequests(request, pool);
  }
  if (request.method === 'GET' && url.searchParams.get('view') === 'my_bookings') {
    return customerBookings(request, pool);
  }
  if (request.method === 'GET' && url.searchParams.get('view') === 'booking_private_details') {
    return bookingPrivateDetails(request, pool);
  }
  if (request.method === 'POST' && body?.action === 'request_service_category') {
    return requestProviderCategory(request, pool, body);
  }
  if (request.method === 'POST' && body?.action === 'create_service') {
    return createProviderService(request, pool, body);
  }
  if (request.method === 'POST' && body?.action === 'set_negotiation_bounds') {
    return setNegotiationBounds(request, pool, body);
  }
  if (request.method === 'POST' && body?.action === 'save_provider_location') {
    return saveProviderLocation(request, pool, body);
  }
  if (request.method === 'POST' && body?.action === 'save_service_coverage') {
    return saveServiceCoverage(request, pool, body);
  }
  if (request.method === 'POST' && body?.action === 'save_availability') {
    return saveProviderAvailability(request, pool, body);
  }
  if (request.method === 'POST' && body?.action === 'create_request') {
    return createRequest(request, pool, body);
  }
  if (request.method === 'POST' && body?.action === 'accept_offer') {
    return acceptOffer(request, pool, body);
  }
  if (request.method === 'POST' && body?.action === 'counter_offer') {
    return customerCounterOffer(request, pool, body);
  }
  if (request.method === 'POST' && body?.action === 'cancel_request') {
    return cancelCustomerRequest(request, pool, body);
  }
  if (request.method === 'PATCH' && body && ['accept_request', 'decline_request', 'propose_price', 'accept_offer', 'submit_service_for_review', 'claim_waitlist'].includes(body.action)) {
    return providerAction(request, pool, body);
  }
  if (request.method === 'PATCH' && body && ['start_booking', 'complete_booking', 'cancel_booking', 'mark_no_show', 'dispute_booking', 'reschedule_booking'].includes(body.action)) {
    return providerBookingAction(request, pool, body);
  }
  if (request.method === 'PATCH' && body && ['customer_cancel_booking', 'customer_dispute_booking'].includes(body.action)) {
    return customerBookingAction(request, pool, body);
  }
  return null;
}
