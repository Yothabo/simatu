# Marketplace Discovery Data Architecture

> **Authority notice (2026-12-27):** Product ownership, store selling, discovery visibility, checkout-channel eligibility, multi-store cart/order boundaries and the approved delivery sequence are governed by [Simatu Unified Marketplace and Commerce Architecture Baseline](SIMATU_UNIFIED_MARKETPLACE_COMMERCE_BASELINE.md). Where this historical document describes stores as service-only, excludes store-owned products, or couples marketplace visibility to checkout eligibility, that wording is superseded. Provider services and bookings remain a separate domain. This notice does not authorise schema changes or migration execution.

## Ownership boundaries

The Moodboard is a navigation and discovery surface, not a catalogue or transaction client. Keep the following data server/database-owned and load it only through the existing trusted APIs:

- Marketplace products, variants, attributes, prices, stock, publication state and availability
- Provider services, provider participation, service prices, booking availability and fulfilment
- Cart, checkout, orders, payments and customer identity/claims
- Discovery events, daily metrics, exposure counts and ranking inputs
- Administrator-managed category tile imagery and publication state

The frontend may own stable presentation metadata and a deterministic Moodboard manifest. That manifest must not become a substitute for product, service, price, inventory, permission or transaction records. Public browser code must not query RLS-protected marketplace tables directly.

## Fixed Moodboard manifest

`src/systems/homepage/discover/discovery-taxonomy.ts` exports `MOODBOARD_TILE_MANIFEST`, a stable 64-entry ordered manifest for the 8×8 Moodboard:

- 18 top-level category entries
- 46 subcategory entries selected in a deterministic round-robin across the 15 categories with subcategories
- Three subcategory entries per eligible category, with the 46th entry assigned to Home & Living (the largest subcategory group)
- Unique tile keys and unique image identifiers across all 64 static entries
- Explicit zero-based row/column positions for an 8×8 grid, fixed 1×1 tile shapes and typed category/subcategory destinations
- Category and subcategory entries are interleaved by fixed queue progress; no date seed, random shuffle or per-visit rearrangement

The Moodboard contains no ad inventory or paid-placement slots. All 87 taxonomy subcategories remain available to the category and administration flows; the Moodboard manifest is a curated 46-entry sample, not a deletion or restriction of the taxonomy. `DISCOVERY_CATEGORY_SLUG_BY_ID` explicitly maps the legacy frontend category id `spaces` to the database slug `home-living`; all other category ids map to their same-named slugs. Subcategory ids are stable slug keys. Backend APIs resolve these slugs to database UUIDs; product/provider foreign keys continue to reference database IDs and are not rewritten by the frontend manifest.

To update static discovery data, edit `DISCOVERY_MARKETS` or `DISCOVERY_SUBCATEGORIES`, update the explicit slug map only when a database slug differs, and run `tests/unit/discovery-taxonomy.test.ts`. That suite locks category coverage, 64 positions, 1×1 shapes, destinations, unique artwork and slug mapping. Ship these presentation changes through the normal `codex/simatu-work` branch build/deployment process; do not modify taxonomy tables or foreign keys to change tile order.

Administrator-managed category tile images remain dynamic. The public Moodboard makes one request to `/api/marketplace-discovery-tiles` and overlays returned category imagery on the fixed manifest. If the endpoint is empty or unavailable, the version-controlled category imagery remains the fallback. The three taxonomy, layout and product endpoints are not fetched by the normal Moodboard mount. The category/product pages continue to use their own live catalogue APIs. Category and subcategory metadata reads inside Moodboard are limited to `adminMode`; the public discovery-tile request is retained solely for administrator-managed category imagery.

## Taxonomy cache

The admin product-form taxonomy consumer uses `src/shared/api/marketplace-taxonomy-cache.ts`:

- In-memory cache only; no persistent user or catalogue data storage
- 60-second fresh TTL and up to five minutes of stale-if-error fallback
- One retry for transient network, HTTP 429 or 5xx failures
- In-flight request sharing to prevent concurrent duplicate fetches
- Explicit invalidation after successful admin category/subcategory mutations and Supabase sign-in, sign-out or user changes

The cache is an optimization only. The API remains authoritative and is still called after expiry or invalidation.

## Discovery analytics

Impression events are queued by `discovery-event-client.ts`, deduplicated by category/subcategory per UTC day and browser tab (session storage), then sent in batches of at most 50. A batch flushes at 12 events or after 500 ms, and a failed batch receives one retry. Click/save events retain the existing single-event endpoint contract. Server-side visitor hashing, validation, rate limiting and database uniqueness remain authoritative; client deduplication only avoids unnecessary repeat requests. Analytics failures never block discovery navigation.

## Fixed discovery zones

The four discovery zones are fixed 4×4 quadrants on the 8×8 grid: Recommended (top-left), Popular (top-right), New Arrivals (bottom-left) and Explore (bottom-right). The admin interface previews this geometry but no longer exposes position controls. The admin settings API always returns and persists the code-owned geometry; the layout endpoint also ignores legacy stored zone coordinates. Ranking weights, refresh interval, recency window, minimum impressions, category/store caps and the enabled flag remain operational database settings.

## Inspection evidence and limitations

At the read-only inspection on 7 December 2026, the production taxonomy contained 18 categories and 87 subcategories. No marketplace products, provider services, category/subcategory media or discovery-tile records were present at that time. Relevant marketplace tables had RLS enabled without direct browser read policies, so public reads must remain behind the existing API functions.

The discovery layout function previously issued five database queries per request (settings, categories, subcategories, daily metrics and recent products). The normal Moodboard no longer calls that layout function. `pg_stat_statements` provided database execution evidence, but production HTTP duration and response-size logs were not available during this inspection; no end-to-end latency improvement is claimed until measured after deployment. No schema migration, production data write, production configuration change or deployment is part of this implementation.


## Current public Moodboard data flow — 9 December 2026

This section supersedes earlier SIM-005-era statements in this document that the normal Moodboard does not fetch products or that its public product sections use a mock catalogue.

- The root discovery route is `DiscoveryPage`, which renders `KineticMoodboard`.
- A normal interactive public Moodboard mount requests `GET /api/marketplace-discovery-tiles` for administrator-managed category artwork and `GET /api/marketplace-products` for the live central marketplace catalogue. The product response is the shared source for category sections and predictive product search.
- Public category and subcategory labels still come from `DISCOVERY_MARKETS`, `DISCOVERY_SUBCATEGORIES` and the fixed 64-entry `MOODBOARD_TILE_MANIFEST`. The category/subcategory endpoints are fetched by the Moodboard only in `adminMode`; normal public mode does not yet treat database taxonomy as its runtime source of truth.
- Discovery-tile rows overlay category artwork on the fixed manifest. When no managed tile exists, the component retains code-owned artwork. The category and subcategory image-media tables and the `marketplace-media` bucket were empty at the 9 December inspection.
- The public products function uses a server-side PostgreSQL pool configured by `SUPABASE_DB_RUNTIME_URL`; browser code does not query protected marketplace tables directly. The public product query excludes test products and requires active, marketplace-visible products under active, published, general-audience categories and active, published subcategories. Pharmaceutical eligibility remains an additional server-side gate. Sales aggregation also excludes test orders.
- The Moodboard does not currently call `/api/provider-discovery`. The seven hard-coded Kids service offers have been removed; service-focused sections now show an empty state until published provider listings are wired to the provider-discovery endpoint.

### Live database inventory at inspection

The active Simatu Supabase project contained 19 active/published categories and 100 active/published subcategories; 24 marketplace product rows, all explicitly marked as test data; 36 test orders and 36 order items; 6 simulated test refunds; 12 test inventory balances; and 24 test inventory movements. There were no genuine `marketplace_products` rows, no provider-service rows, no managed discovery tiles, and no `marketplace_content_media` rows. The `marketplace-media` bucket contained zero objects.

Three legacy records remain in `public.products`, associated with the Yotaabo/Poshies stores, and 25 objects exist in the legacy `products` Storage bucket. These are not platform-owned marketplace products and must not be exposed by the central marketplace API without an explicit, governed migration. The repository's Pharmaceuticals product inserts are historical test-fixture migrations, not a genuine public catalogue seed.

### Runtime routing

Netlify Beta maps `/api/*` to Netlify Functions through `netlify.toml`; local `npm run dev:local` starts the function server and Vite proxy. Plain `npm run dev` starts Vite only. The current `vercel.json` configures a static build and routes unmatched paths to `index.html`; it does not define API functions or an API rewrite, so Vercel production does not currently route these `/api/*` requests to the Netlify handlers.


## Shared product loading and Beta fixture visibility — 12 December 2026

The public Moodboard, subcategory discovery page and product-detail page now share `src/shared/marketplace/marketplaceProducts.ts`:

- One in-flight request per catalogue URL; a 30-second in-memory cache avoids repeat catalogue requests during route transitions.
- The Moodboard and subcategory page consume the same unfiltered public catalogue response and apply category/subcategory filtering in memory.
- Product detail reuses the complete product record (including public variants and governed public attributes) from the loaded catalogue. A direct product URL without a cached catalogue still requests the product by ID.
- Stale catalogue data is returned immediately while a background refresh runs. Admin/private projections and customer/order data are not stored by this public cache.
- The API remains authoritative; checkout must continue validating current price, variant and stock server-side. The cache is not a checkout source of truth.

### Beta test fixture gate

The live database inventory on 12 December 2026 contains 208 marketplace product rows: 207 in the `marketplace-payment-simulation` test batch and one in the `sim-014-variant-model-qa` batch. There are zero non-test product rows. Of the payment-simulation batch, 195 are active and marketplace-visible in their stored records; they remain hidden from public discovery unless the explicit Beta fixture and simulated-payment gates are enabled.

Netlify may label the dedicated Beta deployment as `CONTEXT=production`. The fixture gate now permits that context only when `MARKETPLACE_ENVIRONMENT=beta` and `MARKETPLACE_BETA_FIXTURES_ENABLED=true` are explicitly configured; `VERCEL_ENV=production` remains blocked. Public test-product inclusion additionally requires `MARKETPLACE_PAYMENT_PROVIDER=simulated` and `MARKETPLACE_ALLOW_SIMULATED_PAYMENTS=true`. The batch defaults to `marketplace-payment-simulation` unless `MARKETPLACE_PAYMENT_TEST_BATCH_ID` is configured.

These flags must be set only on the dedicated Beta deployment. Do not enable them on the real production environment. This code change does not modify Netlify environment variables, database rows or deployments.
