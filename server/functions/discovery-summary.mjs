import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
import {
  PROVIDER_DISCOVERY_CTE,
  consumeDiscoveryRateLimit,
  createDiscoveryToken,
  discoveryQueryParams,
  json,
  parseDiscoveryInput,
} from './_shared/provider-discovery.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

export default async function discoverySummary(request) {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  const input = await parseDiscoveryInput(request);
  if (input.error) return json({ error: input.error }, 400);

  try {
    const withinLimit = await consumeDiscoveryRateLimit(pool, request, 'summary', 30);
    if (!withinLimit) return json({ error: 'Too many discovery searches. Please try again shortly.' }, 429, { 'Retry-After': '60' });

    const params = discoveryQueryParams(input);
    const taxonomy = await pool.query(
      `SELECT 1
       FROM public.moodboard_categories category
       JOIN public.moodboard_subcategories subcategory ON subcategory.category_id = category.id
       WHERE category.slug = $1 AND subcategory.slug = $2
         AND category.is_active IS TRUE AND category.publication_status = 'published'
         AND subcategory.is_active IS TRUE AND subcategory.publication_status = 'published'
       LIMIT 1`,
      [input.categorySlug, input.subcategorySlug],
    );
    if (!taxonomy.rowCount) return json({ error: 'That service is not currently available.' }, 404);

    const [totals, modes, prices, travelCountsResult, travelRanges] = await Promise.all([
      pool.query(
        PROVIDER_DISCOVERY_CTE + `
        SELECT
          COUNT(DISTINCT provider_id)::int AS eligible_specialists,
          COUNT(DISTINCT offering_id)::int AS eligible_services,
          COUNT(DISTINCT offering_id) FILTER (WHERE pricing_model = 'quote')::int AS quote_required_services,
          COUNT(DISTINCT offering_id) FILTER (WHERE pricing_model IS NULL)::int AS missing_price_services,
          COUNT(DISTINCT provider_id) FILTER (WHERE has_published_schedule)::int AS providers_with_published_schedules
        FROM eligible`,
        params,
      ),
      pool.query(
        PROVIDER_DISCOVERY_CTE + `
        SELECT mode, COUNT(DISTINCT provider_id)::int AS provider_count
        FROM eligible
        GROUP BY mode
        ORDER BY mode`,
        params,
      ),
      pool.query(
        PROVIDER_DISCOVERY_CTE + `
        SELECT currency,
               MIN(min_amount)::numeric AS minimum_amount,
               MAX(max_amount)::numeric AS maximum_amount,
               percentile_cont(0.5) WITHIN GROUP (ORDER BY min_amount)::numeric AS median_amount,
               COUNT(DISTINCT offering_id)::int AS priced_services
        FROM (
          SELECT DISTINCT offering_id,currency,min_amount,max_amount
          FROM eligible
          WHERE min_amount IS NOT NULL AND pricing_model <> 'quote'
        ) priced
        GROUP BY currency
        ORDER BY currency`,
        params,
      ),
      pool.query(
        PROVIDER_DISCOVERY_CTE + `
        SELECT
          COUNT(DISTINCT offering_id) FILTER (WHERE travel_fee_model = 'quote')::int AS quote_required,
          COUNT(DISTINCT offering_id) FILTER (WHERE travel_fee_model = 'none')::int AS no_travel_fee,
          COUNT(DISTINCT offering_id) FILTER (WHERE travel_fee_model IS NULL)::int AS not_specified
        FROM eligible`,
        params,
      ),
      pool.query(
        PROVIDER_DISCOVERY_CTE + `
        SELECT travel_currency AS currency,
               MIN(travel_min_amount)::numeric AS minimum_amount,
               MAX(travel_max_amount)::numeric AS maximum_amount,
               COUNT(DISTINCT offering_id)::int AS services_with_known_travel_fee
        FROM (
          SELECT DISTINCT offering_id,travel_currency,travel_min_amount,travel_max_amount
          FROM eligible
          WHERE travel_fee_model IN ('fixed','per_km','range')
            AND travel_min_amount IS NOT NULL
        ) fee
        GROUP BY travel_currency
        ORDER BY travel_currency`,
        params,
      ),
    ]);

    const total = totals.rows[0] || {};
    const travelCounts = travelCountsResult.rows[0] || {};
    const response = {
      discoveryToken: createDiscoveryToken(input),
      expiresInSeconds: 600,
      search: {
        categorySlug: input.categorySlug,
        subcategorySlug: input.subcategorySlug,
        preferredRadiusKm: input.radiusKm,
        locationProvided: input.latitude !== null,
        appointmentMode: input.mode,
      },
      market: {
        eligibleSpecialists: Number(total.eligible_specialists || 0),
        eligibleServices: Number(total.eligible_services || 0),
        quoteRequiredServices: Number(total.quote_required_services || 0),
        missingPriceServices: Number(total.missing_price_services || 0),
        providersWithPublishedSchedules: Number(total.providers_with_published_schedules || 0),
        appointmentModes: modes.rows.map((row) => ({ mode: row.mode, providerCount: Number(row.provider_count) })),
        servicePriceRanges: prices.rows.map((row) => ({
          currency: String(row.currency).trim(),
          minimumAmount: row.minimum_amount === null ? null : Number(row.minimum_amount),
          maximumAmount: row.maximum_amount === null ? null : Number(row.maximum_amount),
          medianAmount: row.median_amount === null ? null : Number(row.median_amount),
          pricedServices: Number(row.priced_services),
        })),
        travelFeeRanges: travelRanges.rows.map((row) => ({
          currency: String(row.currency).trim(),
          minimumAmount: row.minimum_amount === null ? null : Number(row.minimum_amount),
          maximumAmount: row.maximum_amount === null ? null : Number(row.maximum_amount),
          servicesWithKnownTravelFee: Number(row.services_with_known_travel_fee),
        })),
        travelFees: {
          quoteRequired: Number(travelCounts.quote_required || 0),
          noTravelFee: Number(travelCounts.no_travel_fee || 0),
          notSpecified: Number(travelCounts.not_specified || 0),
        },
        availabilityLabel: 'Published schedule indicator only; providers must confirm current availability.',
      },
    };
    return json(response);
  } catch (error) {
    console.error('[provider-discovery-summary] failed', { name: error?.name || 'UnknownError' });
    return json({ error: 'Service discovery is temporarily unavailable.' }, 503);
  }
}
