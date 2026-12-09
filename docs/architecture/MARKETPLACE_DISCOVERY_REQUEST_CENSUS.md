# Marketplace Discovery Request Census and Database Inventory

**Inspection date:** 7 December 2026
**Evidence mode:** source inspection plus read-only production PostgreSQL queries. No production data or configuration was changed.

## Request census

Production HTTP duration and response byte counts were not available. PostgreSQL execution time is not end-to-end request latency.

| Endpoint | Consumer / action | Method and trigger | Current frequency | Success / error status | Cache policy | HTTP duration / bytes |
|---|---|---|---|---|---|---|
| `/api/marketplace-discovery-tiles` | `KineticMoodboard`; apply admin-managed category artwork to the fixed manifest | GET on normal interactive Moodboard mount; skipped for decorative-only or caller-supplied items | One request per mount, subject to browser/CDN cache | 200; 405 or 500 | `public, max-age=60, s-maxage=300, stale-while-revalidate=600` | Not captured |
| `/api/marketplace-categories` | Moodboard admin mode and taxonomy administration | GET when admin mode loads | Admin-only from Moodboard; once per admin-mode mount | 200; 405 or 500 | `public, max-age=60, s-maxage=300, stale-while-revalidate=600` | Not captured |
| `/api/marketplace-subcategories` | Moodboard admin mode and admin product-form taxonomy | GET when admin mode loads or taxonomy cache expires/invalidates | Admin-only from Moodboard; product forms share a 60-second in-memory cache and in-flight request | 200; 405 or 500 | `public, max-age=60, s-maxage=300, stale-while-revalidate=600`; client memory cache adds 60-second fresh / 5-minute stale-if-error | Not captured |
| `/api/marketplace-products` | Category/product pages and catalogue operations | GET when a category/product journey requests live inventory | No longer requested by Moodboard; retained for live catalogue consumers | 200; 400/500 as applicable | Public GET: `public, max-age=15, s-maxage=60`; admin scope: `private, no-store` | Not captured |
| `/api/marketplace-discovery-layout` | Former Moodboard layout consumer; no current Moodboard caller | GET formerly on Moodboard mount | Removed from normal Moodboard loading; endpoint retained but returns fixed zone geometry | 200; 405 or 500 | `public, max-age=15, s-maxage=60` | Not captured |
| `/api/marketplace-discovery-event` | Moodboard `IntersectionObserver`, tile click and save actions | POST; impressions are queued, deduplicated and batched; click/save remain single events | Impression batch: up to 50 events, flush at 12 or 500 ms, plus unmount/pagehide flush; click/save on interaction | 202 accepted; 400 validation errors; 500 write errors; 405 wrong method | `no-store` | Not captured |
| `/api/admin-marketplace-discovery-intelligence` | Super-admin discovery settings page | GET on page load; PUT on save | Admin interaction only | 200 on success; auth/validation/method/server errors as returned by handler | Admin responses are not stored in the client taxonomy cache | Not captured |

### Request-count change

Before this change, a normal Moodboard mount initiated five GET requests: categories, subcategories, discovery tiles, products and discovery layout. The live product response was not used by the Moodboard rendering path; the component replaced it with `MOCK_NETWORK_PRODUCTS`. The layout endpoint performed five database queries per request.

After this change, a normal Moodboard mount initiates one GET request for administrator-managed category artwork. Category and subcategory metadata are sourced from the typed frontend taxonomy manifest; category/subcategory administration reads remain available in `adminMode`. The live product and layout requests are removed from Moodboard. This is a source-verified reduction from five initial GETs to one (**80% fewer initial Moodboard GETs**), not a post-deployment HTTP measurement.

Category/product journeys continue to request live products through `/api/marketplace-products`; this change does not replace or cache products, prices, stock, services or bookings in the browser.

## Production database inventory

Row counts observed on the inspection date:

| Table | Rows | Ownership / classification |
|---|---:|---|
| `marketplace_categories` | 18 | Stable category identity, publication and audience metadata |
| `marketplace_subcategories` | 87 | Category-scoped taxonomy and product/service classification |
| `marketplace_discovery_tiles` | 0 | Admin-managed category artwork/destination records |
| `marketplace_content_media` | 0 | Category/subcategory media references and JPEG/JXL metadata; binaries remain in storage |
| `marketplace_discovery_engine_settings` | 1 | Operational ranking weights, refresh policy and exposure caps |
| `marketplace_discovery_events` | 597 | Pseudonymous impression/click event ledger |
| `marketplace_discovery_metrics_daily` | 480 | Daily tile/category aggregates |
| `marketplace_discovery_exposure` | 0 | Exposure/fairness accounting |
| `marketplace_products` | 0 | Platform-owned goods catalogue |
| `marketplace_product_variants` | 0 | Variant/SKU/price records |
| `marketplace_product_attribute_values` | 0 | Product-specific attribute values |
| `marketplace_inventory_balances`, `marketplace_inventory_movements`, `marketplace_inventory_reservations` | 0 each | Stock balances, audit movements and checkout reservations |
| `marketplace_orders`, `marketplace_order_items` | 0 each | Customer orders and line items |
| `marketplace_payment_verifications`, `marketplace_refund_verifications` | 0 each | Payment/refund verification evidence |
| `provider_services` | 0 | Bookable provider services linked to store and taxonomy |
| `provider_service_prices` | 0 | Service pricing and validity rules |
| `provider_service_assignments`, `provider_service_coverage`, `provider_service_media` | 0 each | Provider assignment, coverage and service media metadata |

The 597 discovery events comprise 480 impressions and 117 clicks across four pseudonymous visitor keys, observed from 29 November to 7 December 2026. No catalogue, inventory, order, service or service-price rows existed at inspection time. This does not change their required database/API ownership.

## RLS, views and browser-read decision

All 23 `marketplace_*` and `provider_*` public tables had RLS enabled and zero RLS policies. No matching public marketplace/provider views were present. Direct browser reads are therefore not selected. Public reads remain behind trusted Netlify functions; privileged, customer, stock, payment and order paths remain server-owned.

## Referential integrity, constraints and indexes

- `marketplace_categories`: UUID primary key, globally unique slug, validated slug/name/order/publication/audience fields; `image_media_id` references `marketplace_content_media` with `ON DELETE RESTRICT`.
- `marketplace_subcategories`: UUID primary key, unique `(marketplace_category_id, slug)` and unique `(id, marketplace_category_id)`; category and media FKs use `ON DELETE RESTRICT`.
- `marketplace_products`: category FK plus composite `(marketplace_subcategory_id, marketplace_category_id)` FK to the matching subcategory/category pair. This prevents a product from referencing a subcategory belonging to another category.
- `provider_services`: store FK, category FK and the same composite subcategory/category relationship; service prices reference `provider_services`.
- `marketplace_discovery_tiles`: category FK and unique `marketplace_category_id`, allowing at most one managed discovery tile per category.
- `marketplace_content_media`: exactly one category or subcategory owner; partial unique indexes allow one active media record per category/subcategory. JPEG and JXL paths are separately constrained.
- `marketplace_discovery_events`: unique daily deduplication index on `(event_type, tile_key, session_key, event_day)` for impression/click/save.
- `marketplace_discovery_metrics_daily`: primary key `(metric_date, tile_key)` plus category/date and tile/date indexes.
- `marketplace_order_items`: order, product and variant FKs plus quantity/monetary checks; `marketplace_orders` has a unique order number and customer-link constraints.

Relevant indexes include category/subcategory active-order indexes; product category/subcategory active indexes; featured/recommended product partial indexes; active variant index; discovery tile active-order index; event tile/time and type/time indexes; provider service category/status, store/status and subcategory indexes; active service-price and unique primary-price indexes; order customer-history, created-time and reservation-expiry indexes; and order-item order index. No speculative index or migration was added.

## Triggers and database functions

- Category/subcategory insert or update: deferred media-reference integrity validation.
- Media update: prevent owner changes and validate retirement references.
- Provider-service insert/update: enforce provider-service eligibility.
- Order update: capture order-state activity, guard customer linking, and require payment/refund verification where applicable.

Relevant functions include `validate_marketplace_media_reference_integrity`, `prevent_marketplace_media_owner_change`, `enforce_provider_service_eligibility`, `capture_marketplace_order_state_activity`, `guard_marketplace_order_customer_link`, `require_marketplace_payment_verification` and `require_marketplace_refund_verification`. No database function or trigger was changed.

## Analytics baseline and measurement limits

`pg_stat_statements` statistics had accumulated since 29 October 2026. The single-event insert (`INSERT ... ON CONFLICT DO NOTHING RETURNING id`) recorded 3,943 calls, 380 returned rows, 0.627 ms mean execution and 102.294 ms maximum execution. The batch impression statement recorded 446 calls, 446 returned rows, 1.513 ms mean and 51.401 ms maximum. The single-event call/row gap is consistent with daily uniqueness suppressing duplicate inserts; it is not an HTTP latency measurement.

No production Netlify request log or browser network trace was available. Per-endpoint HTTP duration, response size and after-change production request counts remain unknown. PostgreSQL execution time excludes network transfer, function startup, JSON serialization and browser rendering. The 80% initial-GET reduction is established from source request paths; duplicate impression reduction is covered by automated client tests but must be measured after deployment using request telemetry and the event ledger.

## Static-data update workflow

Update `DISCOVERY_MARKETS`, `DISCOVERY_SUBCATEGORIES` and `DISCOVERY_CATEGORY_SLUG_BY_ID` in `discovery-taxonomy.ts`; preserve category/subcategory slugs and database UUID relationships. The deterministic manifest derives 64 fixed positions, 1×1 shapes and category/subcategory destinations. Run taxonomy, discovery-event and taxonomy-cache unit tests, then task validation/guard, TypeScript, architecture checks, production build and the full unit suite. Deliver through `codex/simatu-work`; do not merge into `beta` without explicit instruction and never touch `main`.


## Current request and data-source correction — 9 December 2026

This addendum supersedes the earlier intermediate-state row that said the normal Moodboard did not request products and used a mock array. The current public interactive Moodboard performs these reads:

| Endpoint | Consumer | Trigger | Current source / result |
|---|---|---|---|
| `GET /api/marketplace-discovery-tiles` | `KineticMoodboard` | One request on normal interactive mount | `marketplace_discovery_tiles`; currently zero rows, so static manifest artwork remains |
| `GET /api/marketplace-products` | `KineticMoodboard` | One request on normal interactive mount | Live platform-owned catalogue, used by product sections and predictive search; currently zero eligible genuine products |
| `GET /api/marketplace-categories` | Moodboard administration | Admin mode only | Published database category taxonomy |
| `GET /api/marketplace-subcategories` | Moodboard administration and product-form taxonomy cache | Admin mode / cache invalidation | Published database subcategory taxonomy |
| `GET /api/provider-discovery` | No current Moodboard caller | Not requested by `KineticMoodboard` | Published bookable services; the database currently has zero `provider_services` rows |
| `POST /api/marketplace-discovery-event` | Moodboard event client | Impressions, clicks and saves | Database event ledger; 848 event rows existed, none linked to a product |

The product API's sales CTE now excludes `marketplace_orders.is_test_data = true`, in addition to the public product query's test-product exclusion. The public taxonomy remains code-owned in normal Moodboard mode, despite matching the inspected database's current 19-category / 100-subcategory counts.

At inspection, the central catalogue contained 24 test products and no genuine marketplace products; there were 36 test orders, 36 order items, 6 simulated refunds, 12 test inventory balances and 24 test inventory movements. No product-linked discovery events or daily product metrics existed. A cleanup migration was added to remove those test rows; it has not yet been applied.

Netlify Beta routes `/api/*` to Netlify Functions. Local development requires `npm run dev:local` for the function server and Vite proxy; `npm run dev` alone does not start functions. Vercel's current static-only `vercel.json` has no matching API functions or rewrite and routes unmatched paths to `index.html`.
