# Marketplace Discovery Data Architecture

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
