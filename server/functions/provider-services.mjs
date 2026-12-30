import { Pool } from 'pg';
import { canViewMarketplaceTestFixtures } from './_shared/marketplace-test-fixtures.mjs';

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
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const fieldMap = {
  name: 'name',
  slug: 'slug',
  description: 'description',
  marketplaceCategoryId: 'marketplace_category_id',
  marketplaceSubcategoryId: 'marketplace_subcategory_id',
  serviceCategorySlug: 'service_category_slug',
  serviceSubcategorySlug: 'service_subcategory_slug',
  deliveryModel: 'delivery_model',
  deliveryMode: 'delivery_mode',
  durationMinutes: 'duration_minutes',
  bufferBeforeMinutes: 'buffer_before_minutes',
  bufferAfterMinutes: 'buffer_after_minutes',
  requiresApproval: 'requires_approval',
  leadTimeMinutes: 'lead_time_minutes',
  bookingWindowDays: 'booking_window_days',
  capacityPerSlot: 'capacity_per_slot',
  minimumParticipants: 'minimum_participants',
  maximumParticipants: 'maximum_participants',
};

function resolveStore(admin, request, body = {}) {
  if (admin.role === 'store_admin') return admin.store_id;
  const candidate = body.storeId || new URL(request.url).searchParams.get('storeId');
  return typeof candidate === 'string' && uuidPattern.test(candidate) ? candidate : null;
}

async function serviceTaxonomyEligibility(client, categorySlug, subcategorySlug, capability) {
  const result = await client.query(
    `SELECT category.provider_onboarding_enabled, category.service_publishing_enabled,
        subcategory.slug AS subcategory_slug,
        subcategory.provider_onboarding_enabled AS subcategory_onboarding_enabled,
        subcategory.service_publishing_enabled AS subcategory_publishing_enabled
      FROM public.service_taxonomy_categories category
      LEFT JOIN public.service_taxonomy_subcategories subcategory
        ON subcategory.category_slug = category.slug
       AND subcategory.slug = $2
      WHERE category.slug = $1
      FOR SHARE OF category`,
    [categorySlug, subcategorySlug || null],
  );
  if (!result.rowCount) return { ok: false, error: 'The selected service category is unavailable.' };
  const taxonomy = result.rows[0];
  if (subcategorySlug && !taxonomy.subcategory_slug) return { ok: false, error: 'The selected subcategory does not belong to this service category.' };
  if (capability === 'provider_onboarding'
      && (!taxonomy.provider_onboarding_enabled
        || (subcategorySlug && !taxonomy.subcategory_onboarding_enabled))) {
    return { ok: false, error: 'Provider onboarding is paused for the selected service classification.' };
  }
  if (capability === 'service_publishing'
      && (!taxonomy.service_publishing_enabled
        || (subcategorySlug && !taxonomy.subcategory_publishing_enabled))) {
    return { ok: false, error: 'Service publishing is paused for the selected service classification.' };
  }
  return { ok: true };
}

function validateCore(body) {
  if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 160) return 'Service name must contain 2 to 160 characters.';
  if (typeof body.slug !== 'string' || !slugPattern.test(body.slug)) return 'Service slug must use lowercase letters, numbers and hyphens.';
  if (!uuidPattern.test(String(body.marketplaceCategoryId || ''))) return 'A valid marketplaceCategoryId is required.';
  if (body.marketplaceSubcategoryId != null && !uuidPattern.test(String(body.marketplaceSubcategoryId))) return 'marketplaceSubcategoryId must be a valid UUID or null.';
  if (typeof body.serviceCategorySlug !== 'string' || !slugPattern.test(body.serviceCategorySlug)) return 'A canonical serviceCategorySlug is required.';
  if (body.serviceSubcategorySlug != null && (typeof body.serviceSubcategorySlug !== 'string' || !slugPattern.test(body.serviceSubcategorySlug))) return 'serviceSubcategorySlug must be a valid canonical slug or null.';
  if (!['appointment', 'on_demand', 'consultation', 'project', 'recurring', 'experience'].includes(body.deliveryModel)) return 'A supported deliveryModel is required.';
  if (!['at_provider', 'at_customer', 'remote', 'venue', 'hybrid'].includes(body.deliveryMode)) return 'A supported deliveryMode is required.';
  for (const field of ['durationMinutes', 'bufferBeforeMinutes', 'bufferAfterMinutes', 'leadTimeMinutes', 'bookingWindowDays', 'capacityPerSlot', 'minimumParticipants', 'maximumParticipants']) {
    if (body[field] !== undefined && body[field] !== null && (!Number.isSafeInteger(body[field]) || body[field] < 0)) return field + ' must be a non-negative integer.';
  }
  if (body.requiresApproval !== undefined && typeof body.requiresApproval !== 'boolean') return 'requiresApproval must be a boolean.';
  if (body.description != null && (typeof body.description !== 'string' || body.description.length > 10000)) return 'description must be 10000 characters or fewer.';
  if (body.price !== undefined) {
    const price = body.price;
    const allowedTypes = ['fixed', 'starting_at', 'hourly', 'per_person', 'package', 'recurring', 'quote_required', 'free'];
    const allowedUnits = ['session', 'hour', 'person', 'visit', 'project', 'month', 'package'];
    if (!price || typeof price !== 'object' || Array.isArray(price) || !allowedTypes.includes(price.priceType) || typeof price.currencyCode !== 'string' || !/^[A-Z]{3}$/.test(price.currencyCode)) return 'Initial price type and currency are invalid.';
    if (price.billingUnit != null && !allowedUnits.includes(price.billingUnit)) return 'Initial price billingUnit is invalid.';
    for (const amount of ['amountMinor', 'minimumAmountMinor', 'maximumAmountMinor']) {
      if (price[amount] != null && (!Number.isSafeInteger(price[amount]) || price[amount] < 0)) return 'Initial price amounts must be non-negative integers.';
    }
    if (price.priceType === 'quote_required' && (price.amountMinor != null || price.minimumAmountMinor != null || price.maximumAmountMinor != null)) return 'Quote-required pricing must not include an amount.';
    if (price.priceType === 'free' && (price.amountMinor !== 0 || price.minimumAmountMinor != null || price.maximumAmountMinor != null)) return 'Free pricing must use an amount of zero.';
    if (!['quote_required', 'free'].includes(price.priceType) && price.amountMinor == null) return 'An amount is required for this price type.';
    if (price.minimumAmountMinor != null && price.maximumAmountMinor != null && price.maximumAmountMinor < price.minimumAmountMinor) return 'Maximum price cannot be lower than minimum price.';
  }
  return null;
}

export default async function handler(request) {
  if (!['GET', 'POST', 'PATCH'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);

  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[provider-services] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);

  const body = request.method === 'GET' ? {} : await request.json().catch(() => null);
  if (request.method !== 'GET' && (!body || typeof body !== 'object' || Array.isArray(body))) return json({ error: 'A valid service object is required.' }, 400);
  if (request.method !== 'GET' && admin.role !== 'store_admin') return json({ error: 'Service catalogue changes must be made by the assigned provider administrator.' }, 403);

  const storeId = resolveStore(admin, request, body || {});
  if (!storeId || !uuidPattern.test(storeId)) return json({ error: 'A valid provider store is required.' }, 400);

  try {
    if (request.method === 'GET') {
      const [result, taxonomy] = await Promise.all([
        pool.query(
          `SELECT s.id, s.store_id, s.name, s.slug, s.description,
              s.marketplace_category_id, mc.name AS provider_approval_category_name,
              mc.slug AS provider_approval_category_slug, s.marketplace_subcategory_id,
              s.service_category_slug, service_category.name AS category_name,
              s.service_subcategory_slug, service_subcategory.name AS subcategory_name,
              s.delivery_model, s.delivery_mode, s.duration_minutes,
              s.buffer_before_minutes, s.buffer_after_minutes, s.requires_approval,
              s.lead_time_minutes, s.booking_window_days, s.capacity_per_slot,
              s.minimum_participants, s.maximum_participants, s.status,
              s.created_at, s.updated_at,
              COALESCE((SELECT json_agg(json_build_object(
                'id', p.id, 'price_type', p.price_type, 'amount_minor', p.amount_minor,
                'minimum_amount_minor', p.minimum_amount_minor, 'maximum_amount_minor', p.maximum_amount_minor,
                'currency_code', p.currency_code, 'billing_unit', p.billing_unit,
                'is_primary', p.is_primary, 'is_active', p.is_active
              ) ORDER BY p.is_primary DESC, p.created_at)
              FROM public.provider_service_prices p WHERE p.service_id = s.id), '[]'::json) AS prices,
              COALESCE((SELECT json_agg(json_build_object(
                'id', m.id, 'media_url', m.media_url, 'alt_text', m.alt_text,
                'caption', m.caption, 'sort_order', m.sort_order
              ) ORDER BY m.sort_order)
              FROM public.provider_service_media m WHERE m.service_id = s.id), '[]'::json) AS media
            FROM public.provider_services s
            JOIN public.marketplace_categories mc ON mc.id = s.marketplace_category_id
            LEFT JOIN public.service_taxonomy_categories service_category
              ON service_category.slug = s.service_category_slug
            LEFT JOIN public.service_taxonomy_subcategories service_subcategory
              ON service_subcategory.slug = s.service_subcategory_slug
             AND service_subcategory.category_slug = service_category.slug
            WHERE s.store_id = $1 AND ($2::boolean IS TRUE OR s.slug NOT LIKE 'test-%')
            ORDER BY s.updated_at DESC, s.name`,
          [storeId, canViewMarketplaceTestFixtures()],
        ),
        pool.query(`
          SELECT
            COALESCE((SELECT json_agg(json_build_object(
              'slug', category.slug, 'name', category.name, 'description', category.description,
              'sort_order', category.sort_order,
              'service_publishing_enabled', category.service_publishing_enabled
            ) ORDER BY category.sort_order, category.slug)
            FROM public.service_taxonomy_categories category
            WHERE category.provider_onboarding_enabled IS TRUE), '[]'::json) AS categories,
            COALESCE((SELECT json_agg(json_build_object(
              'slug', subcategory.slug, 'category_slug', subcategory.category_slug,
              'name', subcategory.name, 'sort_order', subcategory.sort_order,
              'service_publishing_enabled', subcategory.service_publishing_enabled
            ) ORDER BY subcategory.category_slug, subcategory.sort_order, subcategory.slug)
            FROM public.service_taxonomy_subcategories subcategory
            JOIN public.service_taxonomy_categories category
              ON category.slug = subcategory.category_slug
            WHERE subcategory.provider_onboarding_enabled IS TRUE
              AND category.provider_onboarding_enabled IS TRUE), '[]'::json) AS subcategories
        `),
      ]);
      return json({
        services: result.rows,
        serviceTaxonomy: taxonomy.rows[0] || { categories: [], subcategories: [] },
      });
    }

    if (request.method === 'POST' && body.action === 'submit') {
      const serviceId = typeof body.serviceId === 'string' ? body.serviceId : '';
      if (!uuidPattern.test(serviceId)) return json({ error: 'A valid serviceId is required.' }, 400);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const service = await client.query(
          'SELECT id, status FROM public.provider_services WHERE id = $1 AND store_id = $2 FOR UPDATE',
          [serviceId, storeId],
        );
        if (!service.rowCount || service.rows[0].status !== 'draft') {
          await client.query('ROLLBACK');
          return json({ error: 'Draft service not found or no longer eligible for submission.' }, 409);
        }
        const taxonomy = await client.query(
          `SELECT s.service_category_slug, s.service_subcategory_slug
            FROM public.provider_services s WHERE s.id = $1 AND s.store_id = $2`,
          [serviceId, storeId],
        );
        const eligibility = await serviceTaxonomyEligibility(
          client,
          taxonomy.rows[0]?.service_category_slug,
          taxonomy.rows[0]?.service_subcategory_slug,
          'service_publishing',
        );
        if (!eligibility.ok) {
          await client.query('ROLLBACK');
          return json({ error: eligibility.error }, 409);
        }
        const price = await client.query(
          'SELECT 1 FROM public.provider_service_prices WHERE service_id = $1 AND is_active IS TRUE AND valid_from <= NOW() AND (valid_until IS NULL OR valid_until > NOW()) LIMIT 1',
          [serviceId],
        );
        if (!price.rowCount) {
          await client.query('ROLLBACK');
          return json({ error: 'Add an active service price, including quote-required or free pricing, before submission.' }, 422);
        }
        const submitted = await client.query(
          "UPDATE public.provider_services SET status = 'pending_review', updated_at = NOW() WHERE id = $1 AND store_id = $2 RETURNING *",
          [serviceId, storeId],
        );
        await client.query('COMMIT');
        return json({ service: submitted.rows[0] }, 202);
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        if (['23514', '23503', '23502', '22P02', '22003'].includes(error?.code)) return json({ error: error.message }, 422);
        throw error;
      } finally {
        client.release();
      }
    }

    if (request.method === 'POST') {
      const validationError = validateCore(body);
      if (validationError) return json({ error: validationError }, 400);

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const eligibility = await serviceTaxonomyEligibility(
          client, body.serviceCategorySlug, body.serviceSubcategorySlug, 'provider_onboarding',
        );
        if (!eligibility.ok) {
          await client.query('ROLLBACK');
          return json({ error: eligibility.error }, 422);
        }
        const inserted = await client.query(
          'INSERT INTO public.provider_services (store_id, name, slug, description, marketplace_category_id, marketplace_subcategory_id, service_category_slug, service_subcategory_slug, delivery_model, delivery_mode, duration_minutes, buffer_before_minutes, buffer_after_minutes, requires_approval, lead_time_minutes, booking_window_days, capacity_per_slot, minimum_participants, maximum_participants) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19) RETURNING *',
          [storeId, body.name.trim(), body.slug, body.description ?? null, body.marketplaceCategoryId, body.marketplaceSubcategoryId ?? null, body.serviceCategorySlug, body.serviceSubcategorySlug ?? null, body.deliveryModel, body.deliveryMode, body.durationMinutes ?? null, body.bufferBeforeMinutes ?? 0, body.bufferAfterMinutes ?? 0, body.requiresApproval ?? true, body.leadTimeMinutes ?? 0, body.bookingWindowDays ?? null, body.capacityPerSlot ?? null, body.minimumParticipants ?? null, body.maximumParticipants ?? null],
        );
        if (body.price && typeof body.price === 'object') {
          const price = body.price;
          await client.query(
            'INSERT INTO public.provider_service_prices (service_id, price_type, amount_minor, minimum_amount_minor, maximum_amount_minor, currency_code, billing_unit, is_primary) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)',
            [inserted.rows[0].id, price.priceType, price.amountMinor ?? null, price.minimumAmountMinor ?? null, price.maximumAmountMinor ?? null, price.currencyCode, price.billingUnit ?? null],
          );
        }
        await client.query('COMMIT');
        return json({ service: inserted.rows[0] }, 201);
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        if (error?.code === '23505') return json({ error: 'A service with this slug already exists for the provider.' }, 409);
        if (['23514', '23503', '23502', '22P02', '22003'].includes(error?.code)) return json({ error: error.message }, 422);
        throw error;
      } finally {
        client.release();
      }
    }

    const serviceId = typeof body.serviceId === 'string' ? body.serviceId : '';
    if (!uuidPattern.test(serviceId)) return json({ error: 'A valid serviceId is required.' }, 400);
    const fields = Object.keys(fieldMap).filter((field) => Object.hasOwn(body, field));
    if (!fields.length) return json({ error: 'No editable service fields were supplied.' }, 400);
    if (Object.hasOwn(body, 'name') && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 160)) return json({ error: 'Service name must contain 2 to 160 characters.' }, 400);
    if (Object.hasOwn(body, 'slug') && (typeof body.slug !== 'string' || !slugPattern.test(body.slug))) return json({ error: 'Service slug must use lowercase letters, numbers and hyphens.' }, 400);
    if (Object.hasOwn(body, 'marketplaceCategoryId') && !uuidPattern.test(String(body.marketplaceCategoryId))) return json({ error: 'A valid marketplaceCategoryId is required.' }, 400);
    if (Object.hasOwn(body, 'marketplaceSubcategoryId') && body.marketplaceSubcategoryId !== null && !uuidPattern.test(String(body.marketplaceSubcategoryId))) return json({ error: 'marketplaceSubcategoryId must be a valid UUID or null.' }, 400);
    if (Object.hasOwn(body, 'serviceCategorySlug') && (typeof body.serviceCategorySlug !== 'string' || !slugPattern.test(body.serviceCategorySlug))) return json({ error: 'serviceCategorySlug must be a valid canonical slug.' }, 400);
    if (Object.hasOwn(body, 'serviceSubcategorySlug') && body.serviceSubcategorySlug !== null && (typeof body.serviceSubcategorySlug !== 'string' || !slugPattern.test(body.serviceSubcategorySlug))) return json({ error: 'serviceSubcategorySlug must be a valid canonical slug or null.' }, 400);

    if (Object.hasOwn(body, 'serviceCategorySlug') || Object.hasOwn(body, 'serviceSubcategorySlug')) {
      const current = await pool.query(
        'SELECT service_category_slug, service_subcategory_slug FROM public.provider_services WHERE id = $1 AND store_id = $2 AND status = \'draft\'',
        [serviceId, storeId],
      );
      if (!current.rowCount) return json({ error: 'Draft service not found or no longer editable.' }, 404);
      const categorySlug = body.serviceCategorySlug ?? current.rows[0].service_category_slug;
      const subcategorySlug = Object.hasOwn(body, 'serviceSubcategorySlug')
        ? body.serviceSubcategorySlug
        : current.rows[0].service_subcategory_slug;
      const eligibility = await serviceTaxonomyEligibility(pool, categorySlug, subcategorySlug, 'provider_onboarding');
      if (!eligibility.ok) return json({ error: eligibility.error }, 422);
    }

    const assignments = fields.map((field, index) => fieldMap[field] + ' = 
    const values = fields.map((field) => body[field]);
    const result = await pool.query(
      'UPDATE public.provider_services SET ' + assignments.join(', ') + ', updated_at = NOW() WHERE id = $1 AND store_id = $2 AND status = \'draft\' RETURNING *',
      [serviceId, storeId, ...values],
    );
    if (!result.rowCount) return json({ error: 'Draft service not found or no longer editable.' }, 404);
    return json({ service: result.rows[0] });
  } catch (error) {
    if (['23514', '23503', '23502', '22P02', '22003'].includes(error?.code)) return json({ error: error.message }, 422);
    console.error('[provider-services] request failed', error?.code || error?.message);
    return json({ error: 'Provider services are temporarily unavailable.' }, 500);
  }
}
 + (index + 3));
    const values = fields.map((field) => body[field]);
    const result = await pool.query(
      'UPDATE public.provider_services SET ' + assignments.join(', ') + ', updated_at = NOW() WHERE id = $1 AND store_id = $2 AND status = \'draft\' RETURNING *',
      [serviceId, storeId, ...values],
    );
    if (!result.rowCount) return json({ error: 'Draft service not found or no longer editable.' }, 404);
    return json({ service: result.rows[0] });
  } catch (error) {
    if (['23514', '23503', '23502', '22P02', '22003'].includes(error?.code)) return json({ error: error.message }, 422);
    console.error('[provider-services] request failed', error?.code || error?.message);
    return json({ error: 'Provider services are temporarily unavailable.' }, 500);
  }
}
