# SIM-018 Current-State API, Data and Operations Audit

**Audit date:** 2026-12-13  
**Branch:** `codex/simatu-work`  
**Source baseline:** `ec631e9746af19bf95cf285a42fd91b13f4bb074`  
**Status:** Implementation evidence; endpoint-to-client verification remains open.

## Migration decision and implementation status

The owner has authorised complete Netlify retirement and Vercel-only application hosting/API execution on the existing Hobby plan. Supabase remains the managed database/Auth/Storage provider and supplies Cron scheduling through `pg_cron` + `pg_net` to invoke the authenticated Vercel reservation-expiry endpoint. Netlify is transitional only. Git integration produces Preview deployments from `codex/simatu-work`; no production cutover, hosted secret change, domain/DNS operation, database extension activation/migration or Netlify scheduler deactivation is authorised by this source implementation.

**Implemented in source on `codex/simatu-work`:**
- All 43 request-handler modules have been copied into `server/functions`.
- The 12 shared runtime modules have been copied into `server/functions/_shared`.
- All ten grouped API handlers now import their route handlers from `server/functions`; the Vercel API route-map regression test requires this Vercel-owned source location.
- A Vercel-native reservation-expiry handler and authenticated API entry point have been added. It requires `Authorization: Bearer <CRON_SECRET>` and `MARKETPLACE_RESERVATION_EXPIRY_ENABLED=true`, fails closed when credentials, explicit enablement or runtime DB configuration are missing, and returns a structured execution result. The existing Netlify scheduler runs every five minutes. The replacement operator-run SQL template at `supabase/operations/marketplace-reservation-expiry-cron.sql` uses Supabase Cron every five minutes and `pg_net` to invoke the Vercel endpoint; secrets are read from Supabase Vault. The active `vercel.json` intentionally contains no Vercel Cron configuration. No extension or schedule has been enabled in the hosted database.
- The unused standalone `api/marketplace-reservation-expiry.mjs` wrapper was removed because the public endpoint is dispatched through `api/core.mjs`. The route-map test now requires the physical `api/*.mjs` inventory to match the ten grouped entrypoints exactly, preventing accidental extra Hobby Functions.
- Unit tests cover schedule authentication, method handling, reservation-expiry invocation, the Hobby-safe Vercel configuration, the five-minute Supabase Cron SQL template, Vault-backed bearer authentication, the existing grouped Vercel route, Vercel proxy-header visitor fingerprinting and database-backed discovery-event rate limiting.

**Current verification and remaining work:** the Vercel-owned handlers use `vercel/_shared/request-adapter.mjs`, a Vercel Node-to-Web Request/Response boundary with no Netlify runtime dependency. Discovery-event visitor fingerprinting uses Vercel proxy IP headers instead of Netlify `context.ip`. `dev:local` and `dev:vercel` start `vercel dev`; the Vite `/api` proxy targets port 3000. `netlify.toml`, `public/_redirects`, the 44 Netlify function source copies and their 12 shared modules remain temporarily as migration references. `netlify-cli` and `concurrently` have been removed from `package.json`. The Vercel Hobby Firewall currently has one active fixed-window rule protecting `/api/marketplace-orders` at 10 requests per minute per IP. A second WAF rate-limit rule is not available on the current plan; discovery-event ingestion now uses an atomic Supabase-backed fixed-window limiter at 60 requests per minute per trusted IP. It uses a purpose-separated daily HMAC fingerprint and stores no raw IP. The SQL setup at `supabase/operations/marketplace-discovery-event-rate-limit.sql` is prepared but has not been applied to the hosted database. The handler returns 429 when limited and fails closed with 503 if the limiter is unavailable. Apply and verify this SQL in Preview before deleting the Netlify rate-limit configuration. The reservation-expiry replacement is a five-minute Supabase Cron job invoking the Vercel endpoint through `pg_net`; the SQL template is committed but is not active. A read-only database inspection found Vault installed (0.3.1), while `pg_cron` and `pg_net` are not installed and `cron.job` / `net._http_response` are absent. No hosted extension, secret, job, Firewall, billing or environment setting has been changed. The latest previously verified branch-head Preview `8599a205d12942fe9b0281eec33c16b9931225f1` passed GitHub task validation, scope guard, TypeScript, architecture, production build, full unit suite (83 test files / 615 tests) and the Supabase read-only audit. Its Preview returned 200 for the SPA shell, categories, products (194 records, with no fixture markers in the public response), subcategories (100), discovery layout and provider discovery; businesses without the required category returned expected 400; unauthenticated reservation expiry returned expected fail-closed 503. Vercel reported no runtime error clusters for those sampled routes in the last hour; runtime-log retention prevented a separate full-hour query. These checks do not establish authenticated admin/checkout readiness or scheduled execution. Netlify retirement remains gated on full API/auth/email/commerce parity, discovery-event rate-limit parity, activation and verification of Supabase Cron, authenticated execution verification and a complete client-contract matrix. Production traffic cutover, Netlify scheduler deactivation and hosted secret/extension changes require separate explicit approval.

## Executive findings

The January 2027 pilot baseline is one React/Vite frontend, a Vercel Hobby Node.js Functions backend and one shared non-production Supabase testing database. `vercel.json` pins Functions to `dub1` (Dublin), geographically aligned with the active Supabase project in `eu-west-1` (Ireland). Complete Netlify retirement without introducing NestJS, a second application backend, production environment split, release-branch topology, domain purchase, database migration, hosted schema mutation, deployment or destructive action.

The repository has 44 Netlify Function entry points (43 request handlers and one scheduled reservation-expiry handler) and 12 shared modules. The inspected Supabase database has 62 public tables, all with RLS enabled. Commerce records are synthetic: 208 marketplace products, 299 marketplace orders, 291 simulated payment attempts, 12 synthetic customers and 24 test bookings.

Highest-priority risks:
- Vercel now declares 44 `/api/*` route paths (43 business handlers plus the scheduled-operation endpoint), grouped into ten Node.js Function entry points; all business handlers import Vercel-owned source modules. Local/preview integration remains unverified until the new runtime is exercised end to end.
- Only nine public-table RLS policies exist. `service_role` bypasses RLS, so privileged API paths must enforce auth, role, ownership and store context.
- PostgreSQL pools are instantiated per serverless function, generally `max: 2`; connection budgets must account for concurrent instances.
- Store-owned storefront product administration and customer purchase routes are absent. Preserve legacy data and the dormant listing migration.
- Product media is WebP-only; JXL is not implemented end to end.
- Provider booking notifications, durable email outbox/retries and payment webhook reconciliation are not current runtime capabilities.

## 1. Runtime and routing

- Frontend: React/Vite.
- Backend target: Vercel Node.js Functions with shared Web Request/Response handlers in `server/functions`; Netlify remains a legacy source/configuration during migration.
- Data services: Supabase PostgreSQL, Auth and Storage.
- Runtime DB URL: `SUPABASE_DB_RUNTIME_URL`, separate from migration-only `SUPABASE_DB_URL`.
- Hosted DB runtime uses Supavisor transaction pooling (port 6543) with TLS certificate verification and the bundled Supabase root CA.

Historically, `netlify.toml` mapped `/api/*` to Netlify Functions. The current `vercel.json` maps 44 public API paths to ten grouped Vercel Node.js Function entry points. Reservation expiry is routed through the Vercel core group; its replacement scheduler is Supabase Cron + `pg_net`, described in the Hobby runbook and operator SQL template. The SPA fallback follows the explicit API routes. Preview smoke tests cover only the public SPA and selected read-only APIs; authenticated admin/checkout and scheduled execution remain unverified.

Previously inspected Vercel metadata showed the connected team on Hobby and the `simatu` project marked `live: false`. The Preview deployment for commit `8599a205d12942fe9b0281eec33c16b9931225f1` reached READY. Active `vercel.json` has no Cron declaration; Supabase Cron is the selected replacement scheduler, but the operator SQL template is not active. The legacy Netlify scheduler remains active pending explicit approval and successful replacement verification. The earlier task-guard scope issue for `server/functions/_shared/admin-invitation-email.mjs` has been corrected. The branch-head build and Supabase read-only audit passed at the time recorded. Preview metadata included runtime Supabase and Resend settings but no `CRON_SECRET`; Production metadata lacked `SUPABASE_DB_RUNTIME_URL`, Resend configuration and `CRON_SECRET`. No secret values were retrieved. The Preview domains were SSO-protected and accessed through the authenticated Vercel integration. The active Netlify pilot origin remains unverified. No production deployment or promotion was performed.

`src/config/api.ts` retains a legacy `VITE_YOTHABO_API` default of `http://localhost:5000/api`; its current caller usage needs a focused follow-up.

## 2. Netlify function inventory

**Administration, identity and operations (18):** `activity`, `admin-context`, `admin-delete`, `admin-invitations-accept`, `admin-invitations-resend`, `admin-invitations-revoke`, `admin-marketplace-discovery-intelligence`, `admin-marketplace-discovery-tiles`, `admin-marketplace-media-audit`, `admin-marketplace-media`, `admin-marketplace-taxonomy`, `admin-provider-category-reviews`, `admin-provider-network`, `admin-provider-profile-reviews`, `admin-provider-service-reviews`, `admin-session`, `admin-store-marketplace-taxonomy`, `admins`.

**Business/customer (2):** `business-center`, `customer-account`.

**Marketplace (12):** `marketplace-businesses`, `marketplace-categories`, `marketplace-category-assignments`, `marketplace-customers`, `marketplace-discovery-event`, `marketplace-discovery-layout`, `marketplace-discovery-tiles`, `marketplace-inventory`, `marketplace-orders`, `marketplace-products`, `marketplace-reservation-expiry`, `marketplace-subcategories`.

**Provider services/bookings (9):** `provider-bookings`, `provider-category-participation`, `provider-delivery-config`, `provider-discovery`, `provider-profile`, `provider-service-availability`, `provider-service-media`, `provider-service-prices`, `provider-services`.

**Platform (3):** `simatu-platform-ads`, `simatu-platform-campaigns`, `simatu-platform-services`.

The 12 shared modules cover administrator invitation email, administrator/customer authentication, database TLS/connection configuration, marketplace order email, fixture gating, organic ranking, PostgreSQL pool telemetry, pharmaceutical eligibility, product validation, Resend delivery and the Supabase root CA.

### Sampled frontend-to-API map

| Frontend caller | API path | Observed method / credential |
|---|---|---|
| Admin authorisation | `/api/admin-context` | GET, Bearer access token |
| Admin session | `/api/admin-session` | POST, Bearer access token |
| Admin order management | `/api/marketplace-orders` | GET/PATCH via admin API client |
| Admin product management | `/api/marketplace-products?scope=admin` | Admin API client; platform catalogue |
| Checkout | `/api/marketplace-orders` | POST without Authorization header |
| Customer account association | `/api/customer-account` | POST; Bearer when customer is authenticated |
| Provider booking administration | `/api/provider-bookings` | GET/PATCH, Bearer access token |
| Marketplace customer administration | `/api/marketplace-customers` | GET, Bearer access token |
| Inventory administration | `/api/marketplace-inventory` | GET/POST, Bearer access token |
| Taxonomy cache | `/api/marketplace-subcategories` | GET |
| Public product discovery/detail | `/api/marketplace-products` | GET; detail uses `id` query parameter |

Customer identity also uses Supabase Auth directly. The old `/api/products` store-owned product client path is absent. This is a sampled map, not a complete contract matrix. Sampled server code uses `requireAdmin` for administrator operations; marketplace product/order handlers combine public/customer and administrator paths; provider booking management is admin-authenticated. Complete per-route method, permission, store-context, request/response and error contracts remain outstanding.

### Complete function method and access inventory

| Function | Methods / trigger | Access boundary |
|---|---|---|
| `activity` | GET | Authenticated admin; store-admin activity is store-scoped |
| `admin-context` | GET | Authenticated administrator context |
| `admin-delete` | POST | `super_admin` |
| `admin-invitations-accept` | POST | One-time invitation token; no pre-existing admin session |
| `admin-invitations-resend` | POST | `super_admin` |
| `admin-invitations-revoke` | POST | `super_admin` |
| `admin-marketplace-discovery-intelligence` | GET, PUT | `super_admin` |
| `admin-marketplace-discovery-tiles` | GET, POST, PATCH, DELETE | `super_admin` |
| `admin-marketplace-media-audit` | GET | `super_admin` |
| `admin-marketplace-media` | POST | `super_admin` |
| `admin-marketplace-taxonomy` | GET, POST, PATCH, DELETE | `super_admin` |
| `admin-provider-category-reviews` | GET, PATCH | `super_admin` |
| `admin-provider-network` | GET | `super_admin` |
| `admin-provider-profile-reviews` | GET, PATCH | `super_admin` |
| `admin-provider-service-reviews` | GET, PATCH | `super_admin` |
| `admin-session` | POST | Authenticated administrator |
| `admin-store-marketplace-taxonomy` | GET | Authenticated admin; `store_admin` bound to own store |
| `admins` | GET, POST | `super_admin` |
| `business-center` | GET, POST | `store_admin` own store; `super_admin` platform scope |
| `customer-account` | GET, POST, PATCH | Authenticated customer account |
| `marketplace-businesses` | GET | Public read |
| `marketplace-categories` | GET | Public read; general-audience categories |
| `marketplace-category-assignments` | GET, POST | `super_admin` |
| `marketplace-customers` | GET | `super_admin` |
| `marketplace-discovery-event` | POST | Public event ingestion; 60 requests per IP per 60 seconds |
| `marketplace-discovery-layout` | GET | Public read |
| `marketplace-discovery-tiles` | GET | Public read |
| `marketplace-inventory` | GET, POST | `super_admin` |
| `marketplace-orders` | POST, GET, PATCH | Guest checkout POST; `super_admin` GET/PATCH |
| `marketplace-products` | GET, POST, PATCH, DELETE | Public GET; `super_admin` writes/archive |
| `marketplace-reservation-expiry` | Scheduled every 5 minutes | Internal scheduled invocation |
| `marketplace-subcategories` | GET | Public read; general-audience taxonomy |
| `provider-bookings` | GET, PATCH | `store_admin` own store; `super_admin` GET only |
| `provider-category-participation` | GET, POST | `store_admin` own store |
| `provider-delivery-config` | GET, POST, PATCH | Authenticated admin read; `store_admin` writes |
| `provider-discovery` | GET | Public read |
| `provider-profile` | GET, POST, PATCH | `store_admin` own store |
| `provider-service-availability` | GET, POST, PATCH | `store_admin` own store |
| `provider-service-media` | GET, POST, DELETE | `store_admin` own store |
| `provider-service-prices` | GET, POST, PATCH | `store_admin` own store |
| `provider-services` | GET, POST, PATCH | `store_admin` own store |
| `simatu-platform-ads` | GET, POST, PATCH | `super_admin` |
| `simatu-platform-campaigns` | GET, POST, PATCH | `super_admin` |
| `simatu-platform-services` | GET, POST, PATCH | `super_admin` |

The method/access inventory is based on each current handler's method guards and auth/role checks. Store-scoped handlers resolve `store_id` from the authenticated administrator rather than trusting an arbitrary client store ID for store-admin writes. Super-admin access is platform-wide where explicitly allowed. Invitation acceptance is token-bound, guest checkout is rate-limited, and the reservation expiry handler is scheduled rather than a customer-facing API.

**Caching and request controls:** public category/subcategory responses use short browser/shared-cache lifetimes with stale-while-revalidate; business discovery has a shorter cache lifetime. Admin responses use private/no-store. Discovery-event ingestion is limited to 60 requests per IP per minute; guest order creation is limited to 10 requests per IP per minute and has an additional phone-based hourly throttle. These controls do not replace idempotency keys for safe client retries.

### Core commerce ownership and route contracts

| Flow | API and access boundary | Authoritative records | Observed ownership/behaviour |
|---|---|---|---|
| Platform product catalogue | `marketplace-products`: GET public; POST/PATCH/DELETE require `super_admin` | `marketplace_products`, `marketplace_product_variants`, `product_attribute_definitions`, `marketplace_attribute_rules`, `marketplace_product_attribute_values`, `marketplace_variant_attribute_values`, `marketplace_attribute_verification_events` | Simatu owns marketplace product identity. DELETE archives by clearing active/visible flags rather than deleting historical records. Parent product and purchasable variant data are separate. |
| Store-owned product discovery | `marketplace-businesses`: public GET; `admin-store-marketplace-taxonomy`: authenticated GET, store-admin scoped | `stores`, `store_marketplace_categories`, legacy `products`, marketplace category/subcategory tables | Business discovery still derives eligible store listings from legacy `products` rows and approved store/category participation. The store-owned product CRUD/detail route is absent, so discovery and a complete store product journey are not equivalent. |
| Marketplace stock | `marketplace-inventory`: GET/POST; requires `super_admin` | `marketplace_inventory_balances`, `marketplace_inventory_movements`, product/variant tables | Opening stock and adjustments use row locks and a transaction. Variant products require stock against a variant. Orders separately reserve, commit or release stock. |
| Marketplace checkout and orders | `marketplace-orders`: guest POST checkout; GET/PATCH require `super_admin` | `marketplace_orders`, `marketplace_order_items`, inventory reservations/balances/movements | Checkout creates immutable line snapshots, reserves inventory and uses a transaction. The endpoint has an IP rate limit of 10 requests per 60 seconds and a phone-based hourly throttle protected by an advisory transaction lock. No explicit client idempotency-key contract was found; rate limiting is not equivalent to idempotent retry handling. |
| Payment | Within `marketplace-orders`; simulated path is gated by explicit test environment/provider/opt-in controls | `marketplace_payment_attempts`, `marketplace_payment_verifications` | The pilot path is simulated and records no real funds. Non-test/manual payment confirmation requires an exact-amount verification record, transaction reference, note and administrator attestation. The live database currently has zero payment-verification rows. |
| Refund | Within admin `marketplace-orders` PATCH; simulated refunds restricted to delivered test orders | `marketplace_refund_attempts`, `marketplace_refund_verifications`, `marketplace_test_refunds` | Non-test refunds require a verified amount/reference/note and administrator attestation. The simulated path creates a successful simulated refund attempt with `no_funds_transferred`; it does not represent a real transfer. Refund-verification and test-refund table counts are currently zero. |
| Provider services | `provider-services`: GET/POST/PATCH; writes restricted to the assigned `store_admin` | `provider_services`, `provider_service_prices`, `provider_service_media`, marketplace taxonomy | Provider service ownership is store-scoped. Service submission moves a draft into review; it does not create a product record. |
| Provider pricing and availability | `provider-service-prices`: GET/POST/PATCH; `provider-service-availability`: GET/POST/PATCH; writes require `store_admin` | `provider_service_prices`, `service_availability_rules`, `service_availability_exceptions` | Every query/write is scoped to the administrator's store and service. |
| Provider bookings | `provider-bookings`: GET for authorised admins; PATCH only for the assigned `store_admin` | `provider_service_bookings`, `provider_services` | Booking reads can be filtered by store; store admins are bound to their own `store_id`. Status changes lock the booking row and validate the allowed transition. This is a separate booking domain, not product inventory or orders. |
| Transactional notifications | Shared Resend adapter from administrator invitation and marketplace order flows | Admin invitation records and marketplace order email status/message fields | Provider booking email/in-app notification dispatch was not found. There is no durable notification outbox/queue or provider callback reconciliation in the current runtime. |

The latest exact order aggregates are all test data: payment states are 250 paid, 31 pending, 14 failed, one refunded and three unpaid. Order lifecycle states are 130 delivered, 42 shipped, 42 processing, 42 confirmed, 28 pending and 15 cancelled. The 251 successful simulated payment attempts correspond to the 250 paid orders plus the one refunded order. Payment-verification, refund-verification and `marketplace_test_refunds` tables each contain zero rows. These values are snapshots of the shared test database, not live commerce activity.

### Scheduled work and connection pools

- `marketplace-reservation-expiry` runs every five minutes, calls private `expire_marketplace_inventory_reservations(25, NULL)` and uses pool max 1.
- Inspected request handlers generally use pool max 2; `provider-discovery` uses max 3.
- Limits are per warm function instance, not global; concurrency can multiply aggregate DB connections.
- `marketplace-db-ssl.mjs` fails closed if the runtime DB URL is missing or malformed and enforces certificate verification.
- A shared low-cardinality pool telemetry helper exists; adoption across every pool was not established.

No standalone webhook-named entry point was found. Payment webhooks, durable retry/idempotency and external-event reconciliation remain open design work. Payments remain simulated only.

## 3. Transactional communications

The Vercel-owned transactional email module is `server/functions/_shared/resend-email.mjs`; it uses server-only `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and optional `RESEND_REPLY_TO_EMAIL`. The Netlify copy is transitional.

The current adapter uses a 10-second timeout, trims/minimally validates recipients, rejects CR/LF in subjects, returns generic provider/network errors and performs no automatic retry. No retry is intentional until idempotency can prevent duplicate invitation/receipt sends after ambiguous outcomes.

Administrator invitation creation/resend uses the existing Store Administration email design. Resend happens before the replacement invitation transaction commits; delivery failure rolls back the replacement. Marketplace order confirmation/receipt is attempted after order commit; failure is recorded and does not undo the order. A provider acceptance ID does not prove recipient receipt or reading.

No provider-booking email/in-app notification path was found in the inspected booking handler. Reservation expiry does not dispatch customer notification. The notification architecture correctly treats durable queue/outbox processing, retries and provider webhook reconciliation as future capabilities, not current guarantees.

## 4. Supabase schema and security

The read-only inspection used metadata and aggregate counts only. No application rows or personal contact fields were selected.

| Measure | Observed |
|---|---:|
| Public tables / partitioned tables | 62 |
| Public tables with RLS enabled | 62 |
| Public tables with FORCE RLS | 0 |
| Public RLS policies | 9 |
| Public indexes | 238 |
| Public constraints | 447 |
| Public non-internal triggers | 32 |
| Public table privilege entries | 869 |
| Recorded Supabase migrations | 29 |

The nine policies are one SELECT policy on `admins`, four CRUD policies on legacy `orders`, and four CRUD policies on legacy `products`. The 869 privilege entries comprise 434 for `postgres`, 434 for `service_role`, and one `authenticated` SELECT on `admins`; no `anon` table grants were found. `postgres` and `service_role` have BYPASSRLS; `authenticated` and `anon` do not.

**Security consequence:** RLS is enabled on all public tables, but most marketplace/provider tables have no browser-role policies or grants. Their primary boundary is the trusted server API. Because `service_role` bypasses RLS, API authentication, role checks, resource ownership and store-context checks are mandatory. RLS enabled is not equivalent to complete tenant isolation; FORCE RLS is not enabled.

All 14 read-only security posture assertions passed. They cover browser privilege minimisation, RLS enablement, future function execute grants, legacy order/product browser-access revocation, archive/audit controls, guest checkout throttling, order-state audit, payment verification, platform-admin-only media mutation, private reservation expiry and WebP bucket limits.

### Exact aggregate counts

| Table/domain | Records |
|---|---:|
| Stores / admins / admin invitations | 2 / 2 / 6 |
| Legacy products / orders / order_items | 3 / 0 / 0 |
| Legacy inventory balances / movements / reservations | 3 / 0 / 0 |
| Marketplace categories / subcategories | 19 / 100 |
| Product attribute definitions / rules | 92 / 538 |
| Marketplace products / variants / attribute values | 208 / 197 / 1,431 |
| Marketplace orders / order items | 299 / 299 |
| Marketplace inventory balances / reservations / movements | 209 / 275 / 1,466 |
| Marketplace payment attempts / refund attempts | 291 / 1 |
| Synthetic marketplace customers | 12 |
| Provider services / prices / availability rules | 7 / 7 / 35 |
| Provider service bookings | 24 |
| Discovery events / daily metrics | 2,107 / 791 |
| Discovery tiles / content media / exposure rows | 0 / 0 / 0 |

### Fixture classification

- All 208 marketplace products are test data: 195 platform-source in `marketplace-payment-simulation`, one platform-source in `sim-014-variant-model-qa`, and 12 seed-source in `marketplace-payment-simulation`.
- All 299 marketplace orders are test data: 297 in `marketplace-payment-simulation`, two in `sim-014-variant-model-qa`.
- All 291 payment attempts are simulated/test: 251 succeeded, 27 pending, 13 failed.
- The single refund attempt is simulated/test and succeeded; `marketplace_test_refunds` has zero rows.
- All 12 synthetic customers are in the fixed `marketplace-payment-simulation` batch and use `example.invalid` addresses.
- All 24 provider bookings are test data in `marketplace-payment-simulation`: four requested, four confirmed, one in progress, four completed, three cancelled, four declined and four no-show.

These records must never be represented as real catalogue stock, customer orders or collected funds. Fixture visibility requires `MARKETPLACE_ENVIRONMENT=testing` and `MARKETPLACE_TEST_FIXTURES_ENABLED=true`; production hosting context always denies it. Simulated payments also require the explicit provider and opt-in controls. `.env.example` defaults fixtures off, provider manual and simulated payments off.

## 5. Product ownership, legacy storefront and JXL

The approved model has three distinct domains:
1. Simatu-owned marketplace products.
2. Independently store-owned storefront products, with each store authoritative for its product identity, variants, price, stock, publication and fulfilment.
3. Provider services as a separate booking domain.

The current branch lacks `src/systems/storefront` and `netlify/functions/products.mjs`; the legacy `/api/products` route and former storefront client path are absent. The existing admin form targets `/api/marketplace-products`, which manages platform-owned marketplace products, not store-owned product CRUD.

The repository contains `database/migrations/20261127_006_store_product_listings_foundation.sql`, but it is absent from `supabase/migrations`; the live database has no `public.store_product_listings` table and the 29-entry ledger does not record it. It is dormant repository material, not installed schema or permission to execute it.

Legacy `public.products` still has three rows and remains referenced by legacy inventory/order structures. Preserve records, identifiers, inventory references, constraints and security controls until a separately approved mapping and rollback plan exists.

The current uploader accepts JPEG, PNG and WebP and converts uploads to WebP. The legacy `products` bucket is limited to 5 MiB and `image/webp`. JXL is not implemented end to end. Future JXL work must cover validation, encoding/decoding or safe original-file handling, MIME policy, object metadata, CDN content type, previews/fallbacks and regression tests. Do not silently convert JXL to WebP or claim support before end-to-end verification.

## 6. Historical task reconciliation

- Remote `tasks/register.json` has `activeTaskId = SIM-018`; SIM-018 is active at IMPLEMENT with the approved pre-pilot scope.
- The remote register has no SIM-016 record. Historical conversation evidence indicates SIM-016 was created locally for shared marketplace data loading, caching and instant product-detail hydration, initially active at INSPECT and later paused at INSPECT while SIM-015 was resumed. A checkpoint was misattributed. Preserve its source commits/evidence; do not recreate or activate it automatically.
- SIM-017 remains historical/blocked evidence and is marked superseded by SIM-018; retain its verification history.
- The user-provided push at `882dd87a` is not the current remote head. Subsequent `codex/simatu-work` commits include Resend hardening, regression tests and communications documentation. Fast-forward the local checkout before local verification; never force-push or touch `main` or `beta`.
- This audit does not activate SIM-019.

## 7. Verification and remaining sequence

At source baseline `d7b88e8354ac14dbf14aa85285df99a77719f29c`, CI passed task validation, changed-file scope guard, task-controller tests, TypeScript and production build; 579 tests passed and six failed. The in-scope order-email expectation was corrected in commit `360fd5390d94c4c970e1dd28107f2e5f93b1f721`. CI run `49170249053` on that commit again passed task validation, scope guard, task-controller tests, TypeScript and production build; the unit suite improved to 580 passed and five failed. The remaining failures are four in `MarketplaceProductDetailPage.test.tsx` and one in `MarketplaceProductCard.test.tsx`; they remain outside SIM-018 scope. Supabase read-only audit run `49170249057` passed.

The Supabase read-only audit passed all 14 security assertions. Additional schema and aggregate queries were SELECT-only; no database schema or application data was modified.

Remaining SIM-018 sequence:
1. Rerun the order-email regression and CI after the expectation correction.
2. Complete the endpoint-to-frontend caller matrix: methods, public/customer/admin roles, permissions, store context, request/response contracts, DB writes and errors.
3. Verify the active frontend origin and `/api/*` destination; change routing only with explicit approval if the pilot path is affected.
4. Establish a PostgreSQL connection budget from function concurrency and pool telemetry; retain transaction pooling.
5. Reconcile the missing SIM-016 local register evidence before closing SIM-018.
6. Only after SIM-018 completion and owner-approved task activation, define store-owned product schema/API and migration crosswalk; preserve legacy records.
7. Deliver JXL through a verified end-to-end media pipeline.

This audit records current state and risks. It does not authorise feature rewrites, schema changes, migration execution, fixture seeding, live payment activation, deployment or protected-branch operations.


## 8. Latest branch verification snapshot

**Checked:** 2026-12-14  
**Branch head:** `ec631e9746af19bf95cf285a42fd91b13f4bb074`

The branch ref resolves to the expected `codex/simatu-work` head. GitHub reports the latest check suite as follows:

| Check | Result |
|---|---|
| Vercel Preview Comments | Passed; no unresolved feedback |
| Inspect Supabase schema safely | Passed |
| Task governance, tests and production build | Failed |

The failed workflow is not a deployment failure and does not change the earlier recorded test breakdown: 580 tests passed and five marketplace UI tests failed. The four product-detail failures overlap the paused SIM-016 data-loading/detail-hydration work; the remaining product-card failure is a separate presentation assertion. They remain visible and are not suppressed or reclassified as passing.

The runtime database URL is deliberately separate from the migration URL: Vercel-owned handlers use `SUPABASE_DB_RUNTIME_URL`, require a PostgreSQL host, explicit port and database, and enforce TLS certificate verification. The inspected `activity` and `admin-context` pools each set `max: 2`, a 10-second idle timeout and a 10-second connection timeout. The previously inventoried `provider-discovery` pool is max 3 and scheduled reservation expiry is max 1. These are per-process pool caps, not a global connection ceiling. An aggregate connection budget cannot be calculated responsibly without the deployed function concurrency/instance ceiling and Supavisor limits.

The shared admin request helper obtains the current Supabase session before sending the bearer token, attaches request/flow correlation IDs, parses JSON responses and logs request timing. The sampled helper is currently typed for the products and orders resources; this is not evidence that every admin/discovery caller has been migrated to the common contract. The sampled caller map above therefore remains explicitly partial.

The active pilot origin and API destination remain unverified. Do not infer that Vercel is the active pilot host from source configuration alone. Verify the actual customer-facing origin and corresponding `/api/*` responses after a separately authorised preview deployment and before any production cutover.

No repository deployment, protected-branch operation, database mutation or migration execution was performed during this verification snapshot.


## 8. Follow-up verification: API origin and CI evidence

**Verified against branch head `29df36e65b66105191b5422e3d68e999fab0e32c` on 2026-12-14.**

- `netlify.toml` retains the historical `/api/*` rewrite to Netlify Functions and is scheduled for retirement after verification.
- `vercel.json` now maps the public API paths to grouped Vercel Functions before the SPA fallback. Source routing is present; runtime integration still requires preview verification.
- `src/features/admin/auth/adminApiRequest.ts` performs a browser `fetch(url)` using the caller-provided URL, Bearer access token, JSON accept/content headers, and request/flow correlation IDs. It does not resolve an API origin itself; route correctness depends on each caller's URL and the active frontend origin.
- `src/config/api.ts` still defaults the legacy `VITE_YOTHABO_API` base to `http://localhost:5000/api`. Its production caller reachability and whether the legacy path is still used have not yet been established. Do not change it without caller tracing.
- The `activity` and `admin-context` handlers each instantiate their own `pg.Pool` with `max: 2`, 10-second idle timeout and 10-second connection timeout. Their Vercel-owned source modules now live under `server/functions`. The shared pool telemetry reports per-instance pool lifecycle counts; it does not enforce a repository-wide connection cap. A complete pool census and concurrent-instance budget remain open.
- The GitHub Actions run for the earlier `ec631e9` baseline completed dependency installation, fixture syntax check, task-register validation, task-scope guard, task-controller tests, TypeScript check and production build successfully. The unit-test step failed. Overall workflow conclusion: failure. The separate Supabase read-only audit passed. Do not mark SIM-018 verified while the unit-test step is red.

### Current evidence and remaining work

The active integration decision remains unresolved: confirm the actual pilot frontend origin and the API origin it calls. Then finish route-by-route frontend caller/request/response/error/permission coverage, complete the PostgreSQL pool census and concurrency budget, reconcile SIM-016's missing register record from preserved local evidence, and obtain an explicit pilot decision on provider booking status/confirmation notifications. Existing five product-card/detail UI test failures remain separately tracked; do not weaken their assertions or fold their remediation into SIM-018 without scope approval.

## 8. Follow-up verification: complete function pool census and CI result

**Source head:** `7e3a08ec022baa691e0e5595ef0c05417a389f83` (`codex/simatu-work`).

A source-level census of the legacy 44 Netlify entry points found function-local `new Pool(...)` construction in every entry point. The 43 request handlers have been copied into Vercel-owned source modules; the new scheduled handler has its own lazy pool. These are per-instance pools, not one global connection pool. Warm instances and concurrent invocations determine actual connection demand. The pools are not one shared global pool, and per-pool `max` settings cannot by themselves establish an aggregate Supabase connection ceiling.

The already inspected configuration samples include `marketplace-reservation-expiry` at `max: 1`, `provider-discovery` at `max: 3`, and common request handlers at `max: 2`. A production-safe connection budget still requires a verified census of every pool option, deployed function concurrency/instance limits, other clients using the same database, and Supavisor pool limits. No pool settings were changed.

### Current-head CI evidence

For commit `7e3a08ec022baa691e0e5595ef0c05417a389f83`:

- **Supabase Read-Only Audit:** run `49174039755`, passed.
- **Simatu Build Verification:** run `49174039837`, failed at Unit tests.
- Dependency installation, fixture-generator syntax, task-register validation, changed-file scope guard, task-controller tests, TypeScript check and production build all passed.
- Unit tests: 79 files; 77 passed and 2 failed. Aggregate: 585 tests; 580 passed and 5 failed.
- The five failures are the existing four `MarketplaceProductDetailPage.test.tsx` failures (cart contains three items instead of two; expected error alert absent; expected authoritative detail description absent in two tests) and one `MarketplaceProductCard.test.tsx` currency text assertion (`R 130` non-breaking space versus the test's normalized expectation).
- These failures were not modified or suppressed. The four detail-page failures remain associated with the separately paused SIM-016 product-detail/data-loading work; the currency assertion remains a separate UI test issue. SIM-018 does not take ownership of those fixes.

### Remaining API caller mapping work

The server-side inventory covers all 44 function entry points and their method/access boundaries. The client-side caller mapping remains sampled, not exhaustive. Remaining work is to trace every frontend API invocation to its function, request shape, response shape, error handling, auth context and store/platform scope. Until that trace is complete, do not treat the current caller table as a complete API contract matrix.

## 9. Frontend-to-function caller contract trace

**Source head:** `8274ac25c3490de6e053af5625185bca29d8ac42` (`codex/simatu-work`). This section records direct route references verified in the frontend source and the corresponding Vercel-owned handler modules. It is a route-family map, not yet a complete field-by-field OpenAPI specification.

| Relative frontend route | Verified frontend caller(s) | Client methods | Handler contract / principal boundary |
|---|---|---|---|
| `/api/admin-context` | `features/admin/auth/adminAuthorization.api.ts` | GET | `admin-context`; Bearer admin context verification; returns admin context; 401/503 failures. |
| `/api/admin-session` | `features/admin/auth/adminSession.api.ts`, `useAdminSessionHeartbeat.ts` | POST | `admin-session`; Bearer admin; `{action: heartbeat\|logout}`; returns `{success:true}`; 401/400/500 failures. |
| `/api/admins` | `features/admin/settings/management/useAdminManagement.ts` | GET, POST | `admins`; Super Admin; GET returns `admins` and `stores`; POST creates an administrator invitation. |
| `/api/admin-delete` | `useAdminManagement.ts` | POST | `admin-delete`; Super Admin; administrator deletion; 400/401/403/404/409/503 failures. |
| `/api/admin-invitations-resend` | `useAdminManagement.ts` | POST | `admin-invitations-resend`; Super Admin; resend limited to eligible Store Admin invitations. |
| `/api/admin-invitations-revoke` | `useAdminManagement.ts` | POST | `admin-invitations-revoke`; Super Admin; pending invitation only; returns success or a structured error. |
| `/api/admin-marketplace-taxonomy` | `features/admin/components/SimatuMarketplaceAdmin.tsx` | GET, POST, PATCH, DELETE | `admin-marketplace-taxonomy`; Super Admin; category/subcategory records; GET returns `categories` and `subcategories`. |
| `/api/admin-marketplace-media` | `SimatuMarketplaceAdmin.tsx` | POST | `admin-marketplace-media`; Super Admin; multipart optimized JPEG and JPEG XL upload; 10 MB request cap and structured validation errors. |
| `/api/admin-marketplace-discovery-intelligence` | `features/admin/components/MarketplaceDiscoveryIntelligence.tsx` | GET, PUT | `admin-marketplace-discovery-intelligence`; Super Admin; GET returns `settings`; PUT returns `saved` and `updatedAt`. |
| `/api/activity` | `features/admin/hooks/useAdminActivity.ts` | GET | `activity`; Bearer admin; returns `activities`; caller validates response shape and reports errors. |
| `/api/marketplace-categories` | `systems/homepage/discover/KineticMoodboard.tsx` | GET | `marketplace-categories`; public catalogue read; cacheable category payload. |
| `/api/marketplace-subcategories` | `KineticMoodboard.tsx`, `shared/api/marketplace-taxonomy-cache.ts`, `ProviderServicesAdmin.tsx` | GET | `marketplace-subcategories`; public taxonomy read; returns `subcategories` with short shared-cache policy. |
| `/api/marketplace-discovery-tiles` | `KineticMoodboard.tsx` | GET | `marketplace-discovery-tiles`; public discovery read; tile payload. |
| `/api/marketplace-discovery-event` | `KineticMoodboard.tsx`, `systems/homepage/discover/discovery-event-client.ts` | POST | `marketplace-discovery-event`; anonymous visitor-scoped event ingestion; returns accepted status (202); purchase events are excluded from this untrusted path. |
| `/api/marketplace-products` | `shared/marketplace/marketplaceProducts.ts`, `features/admin/hooks/admin-products/useProductsApi.ts`, `product-form/hooks/useMarketplaceAttributes.ts`, `product-form/hooks/useProductFormSubmit.ts`, `MarketplaceDiscoveryIntelligence.tsx` | GET, POST, PATCH | `marketplace-products`; public product discovery/detail reads and authenticated admin product/attribute operations; response variants include `products`, `attributes`, `product` or `verification`. Admin hook uses the shared admin request wrapper. |
| `/api/marketplace-orders` | `systems/marketplace/cart/components/MarketplaceCheckoutModal.tsx`, `features/admin/hooks/admin-orders/useAdminOrdersApi.ts` | POST, GET, PATCH | `marketplace-orders`; POST checkout/order creation; GET/PATCH admin order operations through Bearer-authenticated admin request wrapper; responses include `order` or `orders`. |
| `/api/customer-account` | `MarketplaceCheckoutModal.tsx` | POST | `customer-account`; customer Bearer session; `claim_marketplace_order` action; returns `linked`, `already_linked` and order summary. Handler also supports GET/PATCH profile operations, but those methods were not observed in this caller. |
| `/api/marketplace-inventory` | `features/admin/components/inventory/hooks/stockAction.api.ts`, `useInventoryData.ts` | GET, POST | `marketplace-inventory`; Super Admin; GET returns inventory, movements and aggregates; POST records a stock movement. |
| `/api/marketplace-customers` | `features/admin/components/customers/AdminMarketplaceCustomers.tsx` | GET | `marketplace-customers`; Super Admin only; returns the marketplace customer directory and pagination data. |
| `/api/provider-bookings` | `features/admin/components/provider-bookings/AdminProviderBookings.tsx` | GET, PATCH | `provider-bookings`; authenticated provider admin; GET returns bookings, pagination and statuses; PATCH updates a booking status and is restricted to the assigned Store Admin. |
| `/api/provider-profile` | `features/admin/components/provider-services/ProviderProfileAdmin.tsx` | GET, PATCH, POST | `provider-profile`; provider admin; GET returns profile/store, PATCH edits profile fields, POST submits profile for review. |
| `/api/provider-services` | `features/admin/components/provider-services/ProviderServicesAdmin.tsx` | GET, POST | `provider-services`; provider admin; GET returns services; POST creates a draft or submits a draft for review. Handler also supports PATCH edits, not observed in this UI caller. |
| `/api/provider-category-participation` | `ProviderServicesAdmin.tsx` | GET, POST | `provider-category-participation`; provider admin; GET returns participation; POST requests category access. |
| `/api/provider-delivery-config` | `features/admin/components/provider-services/ProviderServiceConfigurationPanel.tsx` | GET, POST | `provider-delivery-config`; assigned Store Admin may mutate; GET returns locations, people, resources, coverage and assignments. |
| `/api/provider-service-availability` | `ProviderServiceConfigurationPanel.tsx` | GET, POST | `provider-service-availability`; assigned Store Admin may mutate; GET returns rules/exceptions; POST creates availability configuration. |
| `/api/provider-service-media` | `ProviderServiceConfigurationPanel.tsx` | GET, POST, DELETE | `provider-service-media`; assigned Store Admin; GET returns media, POST adds media, DELETE removes media. |
| `/api/simatu-platform-ads` | `features/admin/components/SimatuPlatformAdvertisingAdmin.tsx` | GET, POST, PATCH | `simatu-platform-ads`; Super Admin; GET returns `ads` and placements; POST/PATCH create/update an ad. |
| `/api/simatu-platform-campaigns` | `features/admin/components/SimatuPlatformCampaignsAdmin.tsx` | GET, POST, PATCH | `simatu-platform-campaigns`; Super Admin; GET returns `campaigns`; POST/PATCH create/update a campaign. |
| `/api/simatu-platform-services` | `features/admin/components/SimatuPlatformServicesAdmin.tsx` | GET, POST, PATCH | `simatu-platform-services`; Super Admin; GET returns `services`; POST/PATCH create/update a platform service. |

### Cross-cutting request and response observations

- Every route above is called with a relative `/api/*` URL. The browser origin therefore determines routing. Vercel now has explicit route mappings for these API paths; the frontend origin and deployed route responses still require end-to-end verification.
- Admin requests are not uniformly transported. Product and order hooks use `adminApiRequest` (Bearer token, JSON headers, request/flow correlation IDs); several other admin components call `fetch` directly and implement their own JSON/error handling. This creates inconsistent telemetry, cache controls, parsing and error normalization.
- Most handlers return JSON with an `error` property on failure, but successful response envelopes differ by resource (`products`, `orders`, `bookings`, `settings`, etc.). Callers generally parse JSON and check `response.ok`; not all use the same malformed/empty-body fallback.
- Method checks performed for the higher-risk routes align with their callers: admin session POST, provider booking GET/PATCH, provider media GET/POST/DELETE, taxonomy GET/POST/PATCH/DELETE and discovery intelligence GET/PUT. No method mismatch was found in these checked pairs.
- Provider service setup is a multi-endpoint workflow: service catalogue, category participation, delivery configuration, availability and media are separate requests. The UI waits for all three configuration GETs before populating the panel; one failed request fails the combined load.
- Product discovery is also multi-route: categories, subcategories, discovery tiles, product catalogue/detail and impression/click/save event ingestion are separate API surfaces.

### Function routes without a confirmed frontend caller in this trace

The current backend inventory includes additional handlers for marketplace business/category assignment and discovery layout, admin discovery tile/media audit and provider network/review/discovery/price workflows, among others. A direct caller was not established for those handlers in the inspected frontend paths. This is not proof that they are dead: they may be used by uninspected paths, external clients, scheduled work or retained compatibility flows. Verify usage before deprecating any route.

### Completion status

The route-to-handler map now covers 29 frontend route families and records caller modules, observed HTTP methods, major response envelopes and principal boundaries. It is materially more complete than the previous sample, but SIM-018 remains in IMPLEMENT: an exhaustive repository-wide caller scan, field-by-field request/response schemas, external pilot origin confirmation and aggregate database connection budget are still open.

## 10. Complete PostgreSQL pool option census

A second pass read the pool constructor options in all 44 function entry points at the source baseline for this section:

- 42 function-local pools set `max: 2`.
- `marketplace-reservation-expiry` sets `max: 1`.
- `provider-discovery` sets `max: 3`.
- All 44 use `idleTimeoutMillis: 10000` and `connectionTimeoutMillis: 10000`, with `runtimeDatabaseUrl()` and `marketplaceDbSsl()`.

The historical configured maximum was **88 client connections across one warm instance of each of the 44 Netlify functions** (42 × 2 + 1 + 3). This is a scenario calculation, not an observed connection count or a platform-wide ceiling. A function can have multiple concurrent/warm instances, and unrelated services or tools can use the same Supabase project. Netlify configuration in the repository declares the function directory and bundler but does not establish a repository-level global concurrency cap. No evidence in the repository establishes a global cap for the deployed function fleet or the Supavisor pool available to this project.

**Assessment:** current per-instance pool limits are explicit and modest, but aggregate connection demand is not governed by a shared application-level budget. Before pilot load is accepted, obtain the deployed concurrency/instance limits and Supavisor limits, then model peak concurrent instances by function class and reserve capacity for migrations, dashboards and operational clients. Do not lower pool sizes or introduce a shared pool without measured query concurrency/latency and an approved capacity target.



## 11. Vercel API routing reconciliation

**Source verification:** current `codex/simatu-work` branch, inspected 2026-12-14. The earlier statements in sections 8 and 9 that `vercel.json` had no API proxy describe an earlier source snapshot and are superseded by the current configuration.

- The current Vercel configuration declares 43 explicit `/api/*` route mappings to ten grouped Node.js API entrypoints.
- Each grouped entrypoint uses the shared Vercel Node-to-Web Request/Response adapter and dispatches to the Vercel-owned `server/functions` handler modules. Business logic now resides in the Vercel-owned source tree; the adapter translates only the Vercel Node request/response boundary.
- The final catch-all to `/index.html` follows the explicit API routes, so mapped API requests are not intentionally sent to the SPA fallback.
- The route-map regression test and adapter regression test are part of the repository test suite. The owner reports the full test suite, task scope guard, TypeScript check and production build passed after the latest approved dependency/ignore changes.
- The 2026-12-15 Preview verification is recorded above and in `docs/architecture/VERCEL_HOBBY_MIGRATION_RUNBOOK.md`. It is limited to public/read-only API paths; authenticated journeys and scheduled execution remain open.

**Remaining boundary:** confirm the intended customer-facing pilot URL and its deployed revision before pilot use. Do not infer production readiness, authenticated access, email delivery or payment readiness from the route-map tests or unauthenticated smoke tests. No deployment, production cutover, protected-branch operation or database mutation is authorized by this documentation correction.


## Supabase scheduler readiness (2026-12-15)

The active Supabase project is `eu-west-1` (Ireland), geographically aligned with the Vercel Function region `dub1` (Dublin). A read-only extension inspection found `supabase_vault` version 0.3.1 installed. `pg_cron` and `pg_net` were not installed; `cron.job` and `net._http_response` were absent. No hosted changes were made.

The Netlify source scheduler is configured for `*/5 * * * *`. The replacement SQL template preserves that five-minute cadence and reads the Vercel endpoint URL and `CRON_SECRET` from Vault. Enabling `pg_cron`/`pg_net`, adding Vault values, configuring the Vercel runtime secrets/feature flag and scheduling the job remain separate owner-approved operational steps. The existing Netlify scheduler must not run concurrently with the replacement.

The Vercel Hobby Firewall's single rate-limit rule remains assigned to orders (10 requests/minute/IP). Discovery-event rate limiting is now implemented in the Vercel handler using a private Supabase table and atomic PostgreSQL function at 60 requests/minute/IP. Its operator SQL is now applied to the shared non-production Simatu project in the non-exposed `private` schema. The function uses `SECURITY INVOKER`; `anon`, `authenticated` and `service_role` have no schema, table or function access. A transactional 61-call test returned 60 allowed and one rejected request (the 61st); the test transaction was rolled back. Vercel Preview integration verification remains outstanding before Netlify retirement.

The source additions are:
- `supabase/operations/marketplace-reservation-expiry-cron.sql` — operator-run Supabase Cron + `pg_net` template; not a migration.
- `supabase/operations/marketplace-discovery-event-rate-limit.sql` — operator-run private rate-limit table and atomic PostgreSQL function; not a migration.
- `tests/unit/vercel/supabase-cron-readiness.test.mjs` — protects Hobby-compatible Vercel configuration, Vault-backed scheduling and authenticated endpoint requirements.
- `tests/unit/vercel/marketplace-discovery-event.test.mjs` — verifies trusted-IP HMAC fingerprints, atomic limiter invocation, fail-closed behaviour and SQL access controls.
- `docs/architecture/VERCEL_HOBBY_MIGRATION_RUNBOOK.md` — activation, verification and Netlify retirement gates.

The previous Pro-only cron/firewall manifests and Pro readiness test are being removed because they are not part of the approved free-plan architecture.


## Latest Hobby migration source verification (2026-12-15)

GitHub Actions on `codex/simatu-work` commit `227ea379e9fa21488bd8d09c5e622ed87ee92d67` completed successfully:

- Build verification run `49641685745`: fixture-generator syntax, task-register validation, changed-file scope guard, task-controller tests, TypeScript, production build and unit suite all passed.
- Vitest result: 84 test files and 619 tests passed, including the new Supabase Cron readiness test.
- Supabase read-only audit run `49641685678` passed.
- No database extension, schedule, secret, data, Firewall or deployment changes were performed.

## 17. Owner-approved unified marketplace baseline — read-only refresh (2026-12-27)

**Authority:** The owner approved the unified marketplace and commerce architecture baseline on 2026-12-27. The canonical decision is recorded in `docs/architecture/SIMATU_UNIFIED_MARKETPLACE_COMMERCE_BASELINE.md`. This addendum supersedes conflicting earlier statements in this audit and related documents that stores are service-only or that store-owned product selling is outside the approved direction. It does not supersede the current-state evidence below.

**Source snapshot:** branch `codex/simatu-work`, commit `9d98f996c699262e3b3eff0a805676662daa716f`. The audit was read-only. No schema migration, data backfill, API write, production deployment, Vercel configuration change, scheduler change or protected-branch operation was performed.

### 17.1 Product and commerce data refresh

The shared non-production Supabase project is PostgreSQL 17.11 in `eu-west-1`. The inspected state is:

| Area | Aggregate state |
|---|---:|
| Public tables with RLS enabled | 62 / 62 |
| Stores | Yotaabo and Poshies |
| Legacy store products | 3 (2 Poshies, 1 Yotaabo) |
| Marketplace products | 208 (all test data) |
| Marketplace variants | 197 |
| Marketplace orders | 299 (all test data) |
| Marketplace payment attempts | 291 |
| Marketplace inventory reservations | 275 |
| Store orders | 0 |
| Store direct sales / receipts | 0 / 0 |
| Store inventory balances | 3, uninitialised with zero stock |
| Store product attribute values | 0 |
| Provider services | 7, all drafts |
| Provider profiles | 2, both drafts |
| Provider service prices | 7 |
| Provider availability rules | 35 |
| Provider bookings | 24, all test records |
| Provider service media | 0 |
| Published marketplace categories / subcategories | 19 / 100 |
| Discovery tiles / content media | 0 / 0 |
| Discovery events / daily metrics | 2,415 / 1,050 |
| Attribute definitions / category rules | 92 / 538 |
| Marketplace product attribute values | 1,431 |

The three legacy store-owned product rows have operational relationships to inventory balances/movements, reservations, direct-sale items, order items and product attributes. Preserve their IDs and dependencies. Do not reactivate, delete, migrate or reinterpret them without a consumer and data-preservation plan.

The existing store inventory balances are not initialised and contain zero stock. The absence of store orders and direct sales in this shared test database does not prove that historical or external environments have no such data.

### 17.2 Runtime and API boundary findings

- Current product administration uses the marketplace product API and remains platform-catalogue focused.
- There is no complete active store-owned product CRUD API, customer-facing store storefront route or store-owned purchase API.
- The cart persists product/variant display data but does not carry authoritative owner, store, offer/listing or checkout-channel identity.
- Marketplace checkout validates against `marketplace_products`, recalculates price, reserves central marketplace inventory and creates one marketplace order. It does not create store-specific allocations and has no general client idempotency-key contract.
- The dormant `database/migrations/20261127_006_store_product_listings_foundation.sql` models listings for Simatu-owned marketplace products. It does not create the independent store-owned product identity required by the approved baseline and is not installed in the inspected database.
- Current discovery and checkout both depend on marketplace visibility. The implementation cannot yet represent a product that is centrally discoverable but store-checkout-only.
- Provider service records remain a separate domain. Their draft status and incomplete public booking-creation path must not be confused with product commerce readiness.

### 17.3 Security posture

All 62 inspected public tables have RLS enabled. Core product/order tables do not grant direct browser access; public reads and writes must continue through trusted server APIs and explicitly reviewed projections.

The Supabase advisor identified:
- 23 invoker functions without a fixed `search_path`. These are not classified as SECURITY DEFINER functions by this finding.
- 9 RLS init-plan performance warnings.
- Leaked-password protection disabled in Supabase Auth.

These findings require targeted review and regression coverage under SIM-033. Do not infer that RLS enablement alone proves complete tenant isolation. Service-role API paths must enforce authenticated role, resource ownership and store scope.

### 17.4 Migration provenance refresh

The repository contains 77 SQL files under `database/migrations/` and 11 under `supabase/migrations/`. The live migration ledger contains 33 entries. Thirty-two ledger entries have identifiable source-file candidates in `database/migrations/`; one ledger migration has no source file in the inspected branch: `marketplace_discovery_event_rate_limit`, version `20261216111401`. Forty-five `database/migrations/` files have no direct ledger counterpart.

The two migration directories are separate historical collections. Do not merge them, replay all files, or use filename matching as proof of application state. A missing ledger row does not prove that a migration was never applied. Complete the exact ledger/source/live-object crosswalk before proposing any migration.

### 17.5 Security and discovery policy correction

The approved target separates:
- Publication/lifecycle state.
- Discovery visibility.
- Marketplace checkout eligibility.
- Store checkout eligibility.

A store-only checkout restriction must not automatically hide a product from marketplace discovery or authorised AI search. Hidden, unpublished, suspended, deleted and access-restricted records remain excluded. The names of conceptual fields in the architecture baseline are not approved schema.

### 17.6 Migration and delivery status

The branch's Vercel migration work remains subject to the outstanding SIM-018 Preview/authentication, scheduler, email, API-origin and complete caller-contract verification. The discovery-event rate-limit SQL is recorded in the task evidence as applied to the shared non-production project and verified with restricted private-schema access and a rolled-back boundary test. Reservation-expiry replacement scheduling remains separately gated; do not deactivate the Netlify scheduler or enable a second scheduler until replacement execution is approved and verified.

No production cutover, domain/DNS change, live payment provider, hosted schema migration or Beta/main operation is authorised by the architecture approval.

### 17.7 Task sequencing update

The active task is SIM-018 at IMPLEMENT. SIM-043 Shopping Companion is paused with its approved inspection and planning evidence preserved; it now depends on SIM-023 and SIM-024. The approved sequence is SIM-019 dual-ownership contract, SIM-033 security boundaries, SIM-020/SIM-021 store administration and APIs, SIM-022/SIM-023 storefront and discovery, SIM-024/SIM-025 ownership-aware cart and multi-store checkout, followed by commerce operations, the separate provider-service lifecycle, operational readiness and then Companion integration.

The store-only checkout presentation remains an open decision.

## 18. Historical SIM-016 evidence reconciliation (2026-12-28)

The missing local SIM-016 record has been reconstructed from the owner's previously supplied Termux/register output and compared with the authorized branch history. This section supersedes the earlier statement that SIM-016 evidence was not yet reconciled.

### 18.1 Recovered local task state

- Task title: **Implement shared marketplace data loading, caching and instant product-detail hydration**.
- Created as queued: 2026-12-12 11:42:57 UTC.
- Activated: 2026-12-12 11:45:24.693 UTC.
- Branch: `codex/simatu-work`.
- Scope recorded in the local register: `src/systems/homepage/discover`, `src/systems/homepage/pages`, `src/shared`, `src/services`, `netlify/functions/marketplace-products.mjs`, `tests/unit`, `docs/architecture`, `AGENTS.md`, and `tasks/register.json`.
- At the owner's 2026-12-12 17:50 local register capture, SIM-016 was active at INSPECT, with an empty `acceptanceCriteria` array, empty `stageRecords`, empty `outstanding`, and `changedFiles: ["tasks/register.json"]`.
- The owner then paused SIM-016 at INSPECT. The recorded pause note was to preserve SIM-016 inspection progress and return to SIM-015. The captured task record did not list implementation files as SIM-016 changed files.

### 18.2 Branch history cross-check

The authorized `codex/simatu-work` history contains implementation commits matching the SIM-016 objective:

| Commit | Date (UTC) | Recorded change |
|---|---|---|
| `d2cf68d893` | 2026-12-12 11:50:49 | Added shared marketplace catalogue cache and in-flight request deduplication. |
| `bec79db921` | 2026-12-12 11:50:59 | Hydrated product detail from the shared marketplace cache. |
| `7b0e6ac03d` | 2026-12-12 11:51:24 | Made cache keys independent of browser-only runtime globals. |
| `4a4aac7dad` | 2026-12-12 11:52:09 | Strengthened shared marketplace product response types. |
| `dd7769e92d` | 2026-12-12 11:52:41 | Avoided redundant detail requests when a complete product is cached. |
| `d8bc7abc78` | 2026-12-12 11:53:24 | Prevented an in-flight response from repopulating an invalidated cache. |
| `a570c56458` | 2026-12-12 11:53:30 | Kept replacement requests registered correctly after invalidation. |

The current source retains a 30-second in-memory catalogue cache, in-flight request deduplication, cache-generation invalidation protection, cached product-detail hydration and an ID-based detail request for direct entry. The current detail-page unit suite includes direct-fetch and catalogue-cache hydration cases.

### 18.3 Reconciliation and disposition

The evidence establishes that matching source changes landed on the authorized work branch shortly after SIM-016 activation. It does **not** establish that the SIM-016 task record was advanced through IMPLEMENT and VERIFY: the recovered local record remained at INSPECT, had no acceptance criteria or stage evidence, and did not record those implementation files in `changedFiles`.

Therefore:

1. Treat the matching code as retained branch implementation, not as proof that SIM-016 completed its lifecycle.
2. Preserve the recovered task state and commit references here; do not recreate, reactivate or mark SIM-016 complete.
3. Validate any future changes to shared catalogue loading or detail hydration under the then-active approved task and its own acceptance criteria.
4. The SIM-016 historical evidence-reconciliation gate is resolved for SIM-018. The remaining Preview, scheduler, pilot-origin, exhaustive caller-contract and provider-notification gates remain open.

No source implementation, database, deployment or protected-branch change was made as part of this historical reconciliation.

## 19. Frontend API caller inventory and Vercel route crosswalk (2026-12-28)

**Source:** Owner-provided Termux output from a repository-wide source scan on the clean `codex/simatu-work` checkout at `faf5f181`:

```sh
rg -n -C 2 --glob '*.{ts,tsx,js,jsx,mjs}' \
  '(/api/|fetch[[:space:]]*\(|axios\.|supabase\.functions|\.rpc[[:space:]]*\()' \
  src
```

The scan found the following active frontend caller families. Paths below are the observed source files; a route may have multiple call sites and methods.

| Frontend caller | API destination(s) observed | Purpose / observed methods |
|---|---|---|
| `src/features/admin/settings/management/useAdminManagement.ts` | `admins`, `admin-delete`, `admin-invitations-resend`, `admin-invitations-revoke` | Admin listing/invitation, deletion, resend and revoke (GET/POST). |
| `src/features/admin/auth/adminSession.api.ts` | `admin-session` | Admin session establishment (POST). |
| `src/features/admin/auth/adminAuthorization.api.ts` | `admin-context` | Admin authorization context (GET). |
| `src/features/admin/auth/adminApiRequest.ts` | Caller-supplied URL; current callers are `marketplace-products` and `marketplace-orders` | Shared admin request pipeline: refreshes/validates Supabase session, adds bearer, request/flow correlation headers, parses JSON, checks HTTP status and response object shape, logs timing. |
| `src/pages/UpdatePassword.tsx` | `admin-invitations-accept` | Accept admin invitation (POST). |
| `src/features/admin/hooks/useAdminActivity.ts` | `activity` | Admin activity feed (GET). |
| `src/systems/homepage/discover/discovery-event-client.ts` | `marketplace-discovery-event` | Batched discovery impression/event ingestion (POST). |
| `src/systems/homepage/discover/KineticMoodboard.tsx` | `marketplace-discovery-event`, `marketplace-categories`, `marketplace-subcategories`, `marketplace-discovery-tiles` | Event tracking (POST); admin taxonomy and discovery tile loading (GET). |
| `src/systems/marketplace/profile/CustomerProfilePage.tsx` | `customer-account` | Customer account request helper (GET/default and caller-selected method). |
| `src/systems/marketplace/cart/components/MarketplaceCheckoutModal.tsx` | `marketplace-orders`, `customer-account` | Marketplace checkout (POST) and account/customer creation or update (POST). |
| `src/shared/marketplace/marketplaceProducts.ts` | `marketplace-products` | Public catalogue, ID detail request, 30-second cache and in-flight deduplication (GET). |
| `src/systems/homepage/pages/MarketplaceProductDiscoveryPage.tsx` | `marketplace-products` | Category/subcategory discovery (GET). |
| `src/shared/api/marketplace-taxonomy-cache.ts` | `marketplace-subcategories` | Shared taxonomy fetch/cache (GET); caller hook is `useMarketplaceTaxonomy.ts`. |
| `src/features/admin/hooks/admin-products/useProductsApi.ts` | `marketplace-products` | Admin/public product data via shared admin request path (GET/PATCH/DELETE as configured by caller). |
| `src/features/admin/components/product-form/hooks/useMarketplaceAttributes.ts` | `marketplace-products` | Attribute/product metadata lookup (GET). |
| `src/features/admin/components/product-form/hooks/useProductFormSubmit.ts` | `marketplace-products` | Product create/update (POST/PATCH). |
| `src/features/admin/components/product-form/utils/verifyMarketplaceAttribute.ts` | `marketplace-products` | Product attribute verification/update (PATCH). |
| `src/features/admin/components/SimatuMarketplaceAdmin.tsx` | `admin-marketplace-taxonomy`, `admin-marketplace-media` | Admin taxonomy operations (GET/POST/PATCH/DELETE) and media upload (POST multipart). |
| `src/features/admin/components/MarketplaceDiscoveryIntelligence.tsx` | `admin-marketplace-discovery-intelligence`, `marketplace-products` | Discovery settings GET/PUT and product admin GET/PATCH. |
| `src/features/admin/hooks/admin-orders/useAdminOrdersApi.ts` | `marketplace-orders` | Admin order requests through shared admin pipeline. |
| `src/features/admin/components/inventory/hooks/useInventoryData.ts`, `stockAction.api.ts` | `marketplace-inventory` | Inventory snapshot and stock movement (GET/POST). |
| `src/features/admin/components/provider-services/ProviderServicesAdmin.tsx` | `provider-services`, `provider-category-participation`, `marketplace-subcategories` | Provider service and category administration (GET/POST); taxonomy lookup (GET). |
| `src/features/admin/components/provider-services/ProviderServiceConfigurationPanel.tsx` | `provider-delivery-config`, `provider-service-availability`, `provider-service-media` | Delivery, availability and media configuration (GET/POST/DELETE). |
| `src/features/admin/components/provider-services/ProviderProfileAdmin.tsx` | `provider-profile` | Provider profile read/create/update (GET/POST/PATCH). |
| `src/features/admin/components/provider-bookings/AdminProviderBookings.tsx` | `provider-bookings` | Provider booking list and status mutation (GET/PATCH). |
| `src/features/admin/components/customers/AdminMarketplaceCustomers.tsx` | `marketplace-customers` | Admin customer list/search (GET). |
| `src/features/admin/components/SimatuPlatformAdvertisingAdmin.tsx` | `simatu-platform-ads` | Platform advertising management (GET/POST/PATCH). |
| `src/features/admin/components/SimatuPlatformCampaignsAdmin.tsx` | `simatu-platform-campaigns` | Platform campaign management (GET/POST/PATCH). |
| `src/features/admin/components/SimatuPlatformServicesAdmin.tsx` | `simatu-platform-services` | Platform service management (GET/POST/PATCH). |

### 19.1 Supabase client boundary

The frontend Supabase client is configured in `src/utils/supabase.ts` using `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, with persistent browser auth storage. The inspected taxonomy hook subscribes to Supabase auth changes; taxonomy data itself is fetched through `/api/marketplace-subcategories`. The admin API wrapper uses `supabase.auth.getSession()` for session lookup before making same-origin API requests. The scan did not identify direct frontend `supabase.functions` or `.rpc()` calls.

### 19.2 Vercel route-group crosswalk

The current `vercel.json` routes the observed API surface through ten grouped Vercel entrypoints and their `server/functions/*` dispatch maps:

| Vercel entrypoint | Route families |
|---|---|
| `api/admin.mjs` | Admin context, delete, session, invitation accept/resend/revoke. |
| `api/admin-marketplace.mjs` | Admin discovery intelligence/tiles, marketplace media/audit, marketplace taxonomy and store marketplace taxonomy. |
| `api/admin-provider.mjs` | Provider category/profile/service reviews and provider network administration. |
| `api/core.mjs` | Activity, admins, business center, customer account, reservation expiry and Intelligence events/outbox. |
| `api/marketplace-catalogue.mjs` | Marketplace businesses, categories, products and subcategories. |
| `api/marketplace-discovery.mjs` | Discovery events, layout and tiles. |
| `api/marketplace-operations.mjs` | Category assignments, customers, inventory and orders. |
| `api/platform.mjs` | Simatu platform ads, campaigns and services. |
| `api/provider-account.mjs` | Provider category participation, delivery configuration, discovery, profile and service media. |
| `api/provider-booking.mjs` | Provider bookings, service availability, service prices and services. |

The grouped entrypoints import the canonical `server/functions/*` handlers through the shared Vercel request adapter. This is the current Vercel source routing model; it must not be inferred from the older per-function Netlify file inventory.

### 19.3 Configured routes without a caller found in the source scan

The following routes are present in `vercel.json` and their Vercel dispatch maps, but the supplied repository-wide `src` scan did not surface a direct frontend call. This is not proof that they are unused: they may be called by external clients, server-to-server workflows, scheduled jobs, tests or unscanned runtime code.

- `marketplace-businesses`
- `marketplace-category-assignments`
- `marketplace-discovery-layout`
- `marketplace-reservation-expiry` (scheduled/server invocation)
- `marketplace-intelligence-outbox` and `intelligence-events` (server-side workflows)
- `provider-discovery`
- `provider-service-prices`
- `admin-marketplace-discovery-tiles`
- `admin-marketplace-media-audit`
- `admin-store-marketplace-taxonomy`
- `admin-provider-category-reviews`
- `admin-provider-network`
- `admin-provider-profile-reviews`
- `admin-provider-service-reviews`
- `business-center`

Some routes may be called indirectly or conditionally by a feature not represented in the sampled caller list; confirm through repository-wide search and runtime evidence before retirement.

### 19.4 Contract verification still outstanding

This inventory improves caller coverage but does not complete the request/response/error contract matrix. The remaining work is to inspect each canonical `server/functions/*` handler and its tests for:
- supported methods and method-not-allowed responses;
- authentication mode, role checks and store/resource scoping;
- query/body schemas and validation errors;
- success status and response envelope;
- error status/envelope, malformed JSON and unexpected upstream failures;
- CORS, cookies, multipart upload and streaming/body-forwarding requirements;
- email/Resend side effects and idempotency;
- Vercel versus Netlify runtime/environment dependencies;
- callers outside `src`, including scheduled and server-to-server paths.

The current scan and route crosswalk are recorded as an evidence checkpoint, not as a completed parity or retirement gate. Netlify files and configuration remain in place.



## 20. Vercel-first route, runtime and operational verification (2026-12-28)

**Scope:** Read-only inspection of the exact branch head `e1219b6df8857268c43b3e956aefbfc77ed11046`, the connected Vercel project metadata and its Preview environment-variable names. No secret values were decrypted or displayed. No Vercel setting, database object, deployment or production traffic was changed.

### 20.1 Approved runtime and current Preview

The approved target is Vercel Hobby as the sole application/API runtime, with Supabase providing PostgreSQL, Auth, Storage and the recurring scheduler. Netlify is a transitional legacy runtime only; it is not a second target backend.

The connected Vercel project is `simatu` (`prj_ZvyqP0lgCNz7tUa83QZkeU0vOVbR`). Its latest deployment for `codex/simatu-work` at this audit head is READY:

- Deployment: `dpl_M6RajKeR2qnndjiXXyeKHiENjYKB`
- Preview URL: `simatu-649wvfqqt-yothabos-projects.vercel.app`
- Stable branch alias: `simatu-git-codex-simatu-work-yothabos-projects.vercel.app`
- Function region: `dub1`
- The deployment metadata has no Production target. READY establishes deployment completion, not authenticated pilot readiness or production cutover.

A 30-minute Vercel runtime-log query returned no records for this deployment. A 24-hour query was rejected because the current Hobby plan does not retain runtime logs for that duration. Neither result proves the absence of application errors; authenticated route-level Preview verification remains required.

### 20.2 Exact Vercel route-to-handler mapping

A programmatic comparison of the branch's `vercel.json` and all ten grouped `api/*.mjs` dispatch maps found:

- 46 API route entries.
- 46 matching dispatch entries.
- 10 grouped Node.js function entrypoints.
- Zero missing route mappings, duplicate route names or route-to-group mismatches.

The existing `tests/unit/vercel/api-route-map.test.mjs` also checks route uniqueness, grouped entrypoint existence, canonical `server/functions/*.mjs` handler existence, use of the Vercel request adapter, absence of Netlify runtime imports, and the Hobby ten-function grouping. This is source/configuration consistency evidence; it does not replace deployed request/response tests.

### 20.3 Vercel request/response adapter boundaries

`vercel/_shared/request-adapter.mjs` translates Node.js incoming requests to Web `Request` objects, removes hop-by-hop headers, forwards ordinary headers, supports raw request streams when no parsed body is present, and serializes Vercel-parsed JSON or URL-encoded bodies. It writes Web `Response` status/headers back to the Node response and preserves multiple `Set-Cookie` values.

The adapter currently reads each response using `arrayBuffer()` before writing it. It is therefore a buffered response adapter, not a streaming adapter. Existing adapter unit tests cover GET/header handling, a parsed JSON POST and a 204 response; they do not establish multipart/raw-stream, cookie, large-payload or streaming behaviour in a deployed Vercel function. These cases remain in the contract verification matrix where relevant.

### 20.4 Vercel request-body limit versus marketplace media contract

A concrete Vercel platform mismatch was identified:

- The marketplace admin frontend sends both optimized JPEG and JPEG XL files in one `multipart/form-data` POST to `/api/admin-marketplace-media`.
- The browser optimizer permits each variant to be up to 5 MiB, producing a request payload potentially above 10 MiB including multipart overhead.
- The server handler also permits a total request size of approximately 10 MiB plus overhead and rejects only requests above that application-level threshold.
- Vercel Functions impose a 4.5 MB request/response body limit.

Consequently, the application's advertised upload ceiling exceeds the Vercel Function ingress limit. Requests above the platform limit can be rejected before the handler's own validation runs. This is a real Vercel pilot-readiness issue, not a Netlify parity requirement.

No implementation change was made. Resolve the upload transport before claiming media-upload parity. Candidate architecture to assess is a server-authorized upload-intent flow followed by direct browser-to-Supabase Storage uploads for each immutable JPEG/JXL object, with server-side ownership/metadata validation and cleanup. Alternatively, reduce the complete request payload below the Vercel limit and test realistic encoded files. Do not weaken storage authorization or expose the service-role key to the browser.

### 20.5 Supabase Cron is the intended scheduler

The absence of `crons` or `schedules` in `vercel.json` is intentional for the approved Hobby architecture. Reservation expiry is an authenticated Vercel endpoint; Supabase Cron (`pg_cron`) is intended to invoke it through `pg_net` every five minutes, using Vault-stored URL and bearer-secret values.

The committed `supabase/operations/marketplace-reservation-expiry-cron.sql` is an operator-run template, not an automatically applied migration. The previous read-only database inspection recorded Vault installed but `pg_cron` and `pg_net` absent. The current Vercel Preview environment-variable inventory contains the application/database and Resend configuration keys but does not contain `CRON_SECRET` or `MARKETPLACE_RESERVATION_EXPIRY_ENABLED`. These are not configured for the inspected Preview environment at the time of this audit.

The legacy Netlify reservation-expiry function runs every five minutes. Preserve it temporarily until the Supabase Cron replacement has been explicitly configured, invoked, observed and verified. Do not run both schedulers concurrently. This temporary preservation is a migration safety control; it does not change the approved Vercel-only target.

### 20.6 Preview environment metadata

The connected Vercel project currently exposes 18 Preview environment-variable entries by name. The inventory includes the Vite Supabase public configuration, server-side Supabase URL/service/database runtime configuration, Resend configuration, public app URL, marketplace test/fixture/payment flags and the branch Beta URL. Values were not decrypted.

The inventory does not establish that credentials are valid, that Resend delivery succeeds, or that authenticated customer/admin journeys work. In particular, the missing Preview cron secret and expiry enable flag align with the intentionally inactive scheduler state. Production-target environment entries are not evidence of an approved Production deployment or cutover.

### 20.7 Current disposition

1. Vercel route definitions and grouped handler maps are structurally aligned (46/46).
2. Vercel is the sole target runtime; Netlify is retained only as a temporary legacy dependency until approved retirement gates pass.
3. Supabase Cron remains unconfigured pending the approved operator procedure and explicit hosted-configuration approval.
4. The 4.5 MB Vercel request-body ceiling conflicts with the current dual-format marketplace media upload contract and must be resolved.
5. Authenticated Preview journeys, deployed request/response/error-contract coverage, email-delivery proof, pilot-origin confirmation and external/scheduled caller verification remain open.
6. No database write, extension activation, Vault secret, Vercel environment change, deployment, production cutover, Netlify scheduler deactivation or protected-branch operation was performed.


## 21. Handler-level Vercel contract review (2026-12-28)

**Scope:** Read-only source inspection at branch head `454c5cc3f0f7f7566fe579def1beba23f3de62e2`. Reviewed the marketplace media caller/optimizer/handler, marketplace checkout caller/handler/email helper, provider-booking caller/handler, customer-account handler and discovery-event handler. No application code, database, environment, scheduler or deployment was changed.

### 21.1 Checkout contract and duplicate-order risk

The public marketplace checkout caller sends a JSON `POST /api/marketplace-orders` containing customer contact/delivery fields and product/variant/quantity lines. It does not send an idempotency key or stable checkout-attempt identifier. The handler accepts unauthenticated checkout by design and validates customer fields, cart line count, UUIDs, quantities, current product/variant state, authoritative price and inventory availability.

The handler serializes concurrent attempts for a normalized phone number with a transaction-scoped advisory lock and rejects after five orders for that number in one hour. This is an abuse throttle, not idempotency: a retry after a lost response can create another order with a new order number. No unique request key or replayable prior response is present in the inspected checkout path. This is a correctness risk for network retries and must be addressed before claiming reliable checkout semantics, particularly before multi-store parent-order/allocation orchestration.

The checkout transaction creates the order, order items and inventory reservations atomically. Simulated payment is gated by explicit non-production flags and fixture visibility; Stripe is explicitly unavailable. Order email is sent after the database transaction commits. Email delivery state is then written back to the order; a tracking-write failure is logged and returned as an email failure state even though the order itself is already committed. The email helper tags messages by order reference but the inspected caller does not use an outbox, delivery idempotency key or retry-safe notification job. A client retry can therefore create another order and another email rather than replaying the first result.

### 21.2 Provider booking status and notification gap

The provider-booking frontend calls `GET /api/provider-bookings` and `PATCH /api/provider-bookings`. The handler requires an administrator session, constrains store administrators to their own `store_id`, filters test fixtures, validates status transitions, and locks the booking row before updating it. PATCH is restricted to `store_admin`; a super administrator cannot update status through this handler.

The inspected status-update transaction only changes `provider_service_bookings.status` and `updated_at`, then returns the updated booking and allowed next statuses. It does not enqueue or send a customer confirmation, cancellation, decline, no-show or other status-change notification. The frontend likewise only updates its local booking list. The January-pilot notification requirement therefore remains an explicit product/operations decision; if notifications are required, delivery semantics, templates, recipient verification, retry/idempotency and audit history must be designed rather than inferred from the status mutation.

### 21.3 Discovery-event source contract

The handler accepts POST only. It derives purpose-separated daily HMAC keys from the trusted hosting proxy address, applies the database rate limiter before parsing JSON, returns `429` with `Retry-After` when the limit is exceeded, and returns fail-closed `503` when protection cannot be established. Batch impressions are bounded to 1–50 events and validated against published/active taxonomy. These are source-level observations; deployed Preview checks for normal ingestion, independent IP buckets, the 60/61 boundary, fail-closed behavior and privacy remain outstanding.

### 21.4 Customer account source contract

The customer-account handler accepts GET, PATCH and POST only after verified-customer authentication. Profile mutation is restricted to display name, preferred name and a bounded AI-preference object. AI consent is recorded as append-only consent events for the supported purposes. Order claiming requires a valid order reference and a verified phone match, locks the order row and rejects linking an order already claimed by another customer. Malformed JSON and unsupported actions return validation errors. Authenticated Preview verification remains outstanding.

### 21.5 Media upload remains incompatible with Vercel ingress

The frontend sends JPEG and JXL together as multipart files. The optimizer permits each output up to 5 MiB and the handler accepts approximately 10 MiB plus multipart overhead, while Vercel Function ingress is limited to 4.5 MB. The handler's own size check cannot protect requests rejected upstream. The existing handler keeps the service-role key server-side, uploads immutable unique object paths, validates JPEG dimensions/JXL signature and records metadata in a transaction. Preserve those protections when redesigning transport. A server-authorized upload-intent followed by direct browser-to-Supabase Storage uploads remains the preferred design to assess.

### 21.6 Current branch verification and inspection limitation

For commit `454c5cc3f0f7f7566fe579def1beba23f3de62e2`, GitHub Actions run `52381504180` (Simatu Build Verification) and `52381504072` (Supabase Read-Only Audit) both completed successfully. GitHub commit statuses for `Vercel – simatu` and `Vercel – sandbox-desktops` also report success.

The connected Vercel deployment-inspection API returned `403 Forbidden` for deployment listing and live deployment-card inspection. Therefore the final Preview deployment state, URL and build logs were not independently re-confirmed in this checkpoint. A successful commit status is not a substitute for authenticated Preview journeys or a verified READY deployment.

### 21.7 Updated disposition

1. Checkout idempotency is implemented and source/unit verified (see section 22); authenticated Preview checkout and end-to-end email delivery remain part of the broader Preview gate.
2. Keep provider-booking notifications unresolved pending the owner's pilot requirement decision; the current status path has no notification dispatch.
3. Keep media upload transport resolution and deployed Preview verification open.
4. Keep authenticated admin/customer checkout journeys, order/refund/email verification, discovery-event integration checks and the scheduler migration gate open.
5. No application code, hosted database object/data, Vercel setting/environment variable, scheduler, production traffic or protected branch was changed during this source review.


## 22. Retry-safe marketplace checkout idempotency — 2026-12-29

### 22.1 Database contract

Added `database/migrations/20261229_001_marketplace_checkout_idempotency.sql`. The additive migration creates `private.marketplace_checkout_idempotency`, with a UUID primary key for the client idempotency key, a SHA-256 request fingerprint, and a unique FK to one `marketplace_orders.id`. The table is in the non-exposed private schema, has RLS enabled and forced, and grants SELECT/INSERT only to the `postgres` runtime database role. It grants no table access to `anon`, `authenticated` or `service_role`.

The migration was applied to the shared non-production Simatu Supabase project `tudcfupmilawoakmsrum` (eu-west-1) as migration `marketplace_checkout_idempotency_20261229_001` (ledger version `20261229122435`). Post-apply inspection confirmed the table exists, is owned by `postgres`, has forced RLS, and the intended role grants are in place. The idempotency table contained zero records at verification time; no customer orders or inventory were created by the migration.

### 22.2 Checkout request and transaction behavior

The marketplace checkout frontend now creates one UUID idempotency key for a stable checkout payload and sends it in the `Idempotency-Key` header. It stores only the SHA-256 payload fingerprint and key in tab-scoped session storage, not customer name, phone, email or delivery address. Identical retries after a lost response reuse the same key; a changed payload starts a new attempt.

The public checkout handler now requires a valid UUID key, canonicalizes the normalized customer and cart payload, and computes a SHA-256 fingerprint. Inside the database transaction it takes an advisory lock scoped to that key before checking for an existing mapping. For a new key, order creation, order items, inventory reservations and the idempotency mapping commit atomically. The existing per-phone lock and five-orders-per-hour throttle remain as a separate abuse control and run only for new attempts.

A matching key and fingerprint reconstruct and replay the original order, items and payment reference with HTTP 200 and `Idempotency-Replayed: true`; replay does not create another order or reserve inventory again. Reusing a key with different checkout details returns HTTP 409. New orders continue to return HTTP 201.

### 22.3 Confirmation email retry semantics

Order confirmation emails now use the deterministic Resend key `marketplace-order-confirmation/<order-id>`. When the same checkout attempt is replayed and email delivery is not confirmed, the handler may retry the same message while the order is within a 23-hour window. Resend retains email idempotency keys for 24 hours, so the shorter application window leaves a safety margin. After the retry window expires, the order is marked for support review rather than automatically resending an email whose prior delivery outcome may be uncertain.

This is a bounded retry mechanism, not a background outbox: email retry is driven by a replay of the same checkout attempt. A customer who does not retry will not trigger a background resend job; failed or uncertain delivery outside the retry window requires support review. No duplicate email is intentionally sent as part of a replay after a confirmed `sent` status.

### 22.4 Regression coverage and verification

Added regression tests for missing/invalid idempotency keys, matching replay, changed-payload key reuse, no duplicate order/inventory/email effects, the email retry-window cutoff, and forwarding the stable Resend idempotency header. Existing checkout payment, pharmaceutical eligibility, throttle and variant integrity tests now supply the required request header.

For branch commit `be7fee809b194d035d5c7dd4972520ee96c4a9b7`, GitHub Actions Simatu Build Verification run `52521477846` completed successfully: dependency installation, task-register validation, changed-file scope guard, task-controller tests, TypeScript, production build and unit tests all passed. Supabase Read-Only Audit run `52521477677` also passed.

The Vercel Preview deployment `dpl_9imkNtuRXe234iQDJBsgSHM71bo8` reached READY on `codex/simatu-work` in region `dub1`. A Preview SPA request returned HTTP 200 and the admin-only GET route `/api/marketplace-orders` returned the expected unauthenticated HTTP 401. A live checkout POST was deliberately not issued because it would create an order and reserve stock. Authenticated/end-to-end Preview checkout and real email delivery verification therefore remain open; no customer order was created during this verification.

### 22.5 Updated disposition

1. Checkout idempotency and bounded confirmation-email replay are implemented and automated-test verified.
2. Preserve the migration and table in the shared non-production database; do not apply it to Production or Beta without separate explicit approval.
3. Keep authenticated Preview checkout, real email delivery and other end-to-end pilot journeys open until they can be tested with controlled test data.
4. No Production deployment, Beta operation, protected-branch change, payment-provider activation or scheduler change was performed.


## 23. Vercel migration parity and media ingress verification — 2026-12-29

### 23.1 Local development runtime

The local development entrypoints now match the Vercel-first architecture and the owner's verified workflow:

- `npm run dev` starts the frontend-only Vite server on `127.0.0.1:5173`.
- `npm run dev:local` loads the local environment and starts the Vite frontend on `127.0.0.1:5173` plus the Vercel development runtime on `127.0.0.1:3000`.
- The Vite development proxy forwards `/api` requests to the Vercel runtime. The browser must open the frontend on port 5173; port 3000 is the API/runtime side.
- The owner confirmed that the combined local workflow starts both processes, the homepage renders, and `GET /api/marketplace-categories` through the Vite proxy on port 5173 returns HTTP 200. README instructions were corrected to match.

### 23.2 Netlify-to-Vercel function inventory

A source-tree and route-map comparison at branch commit `6c2bda8ddea1c3959678d20592789e21be62d5ac` found:

- 44 top-level Netlify function files remain under `netlify/functions`.
- 46 Vercel-owned handlers exist under `server/functions`.
- All 44 Netlify function names have a corresponding Vercel-owned handler; there are no Netlify-only handler names.
- Vercel additionally owns `intelligence-events` and `marketplace-intelligence-outbox`, which have no Netlify function counterpart.
- `vercel.json` contains 46 API route mappings to ten grouped Node.js entrypoints. The route-map regression test verifies the complete mapping against the `server/functions` inventory and prevents a Netlify runtime bridge.

The retained Netlify source is not byte-for-byte synchronized with the Vercel implementation. Of the 44 same-named handler files, 39 have identical Git blobs and five differ: `customer-account`, `marketplace-discovery-event`, `marketplace-orders`, `marketplace-products` and `marketplace-reservation-expiry`. Of 12 matching shared helper files, nine are identical and three differ: `marketplace-db-ssl.mjs`, `marketplace-order-email.mjs` and `resend-email.mjs`. The observed differences include Vercel-specific runtime wording, customer AI-preference support, trusted-proxy discovery-event limiting, test-batch filtering, checkout idempotency and deterministic Resend idempotency. These are retained legacy Netlify copies, not evidence that Vercel dispatches through Netlify.

`netlify.toml` still declares `netlify/functions` as its function directory and retains the Netlify API redirect. The Netlify scheduler and runtime configuration therefore remain present. This is intentional during coexistence: endpoint-name coverage is established, but deployed authenticated parity, operational scheduler replacement and pilot cutover are not yet proven. Do not delete Netlify source/configuration or disable its scheduler until the remaining SIM-018 gates are closed and cutover is separately approved.

### 23.3 Vercel media ingress compatibility

The marketplace admin image flow previously sent JPEG and JPEG XL variants in one multipart request, while each variant could be up to 5 MiB and the handler allowed roughly 10 MiB plus multipart overhead. This exceeded Vercel Functions' 4.5 MB ingress ceiling.

The browser optimizer and Vercel-owned handler now enforce a 4 MiB combined JPEG/JXL payload limit. The handler also rejects multipart requests above 4.25 MiB before multipart parsing, leaving headroom for form fields and boundaries. Existing 1800-pixel normalization, JPEG/JXL formats, signature/dimension validation, immutable object paths, server-only service-role access and transactional metadata updates are preserved. Media validation tests now import the Vercel-owned handler instead of the retained Netlify copy.

For commit `6c2bda8ddea1c3959678d20592789e21be62d5ac`:

- GitHub Actions Simatu Build Verification run `52552444751` passed task governance, changed-file scope, task-controller tests, TypeScript, production build and unit tests.
- Supabase Read-Only Audit run `52552444635` passed.
- Vercel Preview deployment `dpl_9J7bGAmWcQ3MjkAtzaRVVDeNYrUK` reached READY on `codex/simatu-work` in region `dub1`.
- GitHub commit statuses for both Vercel projects reported success.

An authenticated Preview upload has not yet been executed. The next verification must confirm successful JPEG and JXL storage, valid signatures/dimensions, transactional media metadata/reference updates, public image delivery and no orphan objects in the media audit.

### 23.4 Updated disposition

1. The Vercel route inventory covers every retained Netlify function name, but this is route/source coverage, not proof that every endpoint works perfectly under authenticated production-like traffic.
2. The local development workflow and Vercel media request-size source contract are verified.
3. Keep authenticated Preview admin/customer/checkout/order/refund/invitation/email journeys, discovery-event HTTP limiter tests, media upload integration and operational scheduler replacement open.
4. Keep Netlify source/configuration and its five-minute scheduler until Supabase Cron is configured and verified, all Preview/operational parity gates pass, and the owner separately approves cutover.
5. No Production deployment, Beta operation, Netlify scheduler change, Vercel environment mutation or Supabase schema/data change was performed in this verification.


## 24. Owner-approved service-only strategy rebaseline — 2026-12-29

The owner superseded the prior dual product-commerce roadmap. Simatu's active product direction is now a service-provider marketplace only: independent providers offer services; clients discover and book providers; no physical/digital goods catalogue, seller storefront, product cart, product checkout, inventory commerce or customer payment collection is in scope.

The live connected non-production Simatu Supabase project is `tudcfupmilawoakmsrum` (`eu-west-1`, ACTIVE_HEALTHY). Read-only inspection found a mixed legacy schema with 208 marketplace products, 197 variants, 1,431 marketplace product attribute values, 299 marketplace orders/order items, 291 simulated payment attempts, 209 inventory balances, 275 inventory reservations, 1,466 inventory movements, 195 product image credits, 2,589 product discovery events and 1,113 product discovery daily metrics. The service foundation includes 7 draft test provider services/prices, 24 test bookings, 35 availability rules, two provider-profile rows and two legacy store/provider tenants. The database also has two administrator identities (one active Super Admin and one inactive Store Admin), 577 administrator activity rows, six invitation rows and 58 admin sessions. No PII was copied into this audit.

The current `stores` table is a service tenancy dependency: provider services, bookings and related service resources/administration reference it. It must be migrated to canonical provider tenancy before removal. Existing marketplace category/subcategory tables mix goods and service taxonomy, so service references must be migrated to the new service-only taxonomy before product categories are retired.

The approved commercial contract is one all-inclusive, configurable commission per booking processed through Simatu, including repeat clients and provider-existing clients. Private bookings not processed through Simatu are outside the fee basis. Clients pay providers directly by cash, EFT or provider-controlled payment link; Simatu does not collect customer service funds. A 10% commission is illustrative only and is not an approved rate. Commission allocations (infrastructure/operations, discovery/acquisition, community development, promotions/benefits and platform sustainability) require cost modelling and versioned ledger rules. Provider commission is reserved when a request is accepted, captured only after confirmed completion and released on cancellation/expiry or resolved dispute. The R50 grace line is removed; no overdraft is assumed. Monthly statements are generated from the auditable ledger.

All 18 service categories and subcategories are to be implemented through one provider/service engine with launch switches. Moodboard becomes service-led and matching is eligibility/availability first, then soonest, then nearest, with rotation among equivalent providers. No hidden quality score or paid placement at launch. Live model inference remains disabled; service discovery is deterministic first and optional rules-based negotiation is bounded and consented.

The owner explicitly authorised the coordinated non-production database reset and waived a backup. This audit does not execute the destructive step: remove product application callers first, migrate provider tenancy and service taxonomy, then clear synthetic product-commerce records and retire obsolete tables in the dependency-ordered SIM-053 task. Preserve the active Super Admin, administrator audit history, provider services/bookings/availability, guest lead capability, provider media and reusable security/notification infrastructure. The inactive Store Admin may be retired only after FK/session/invitation dependencies are checked. No database data/table deletion was performed during this rebaseline checkpoint.

The original SIM-018 dual-commerce scope and queued product/storefront/cart/checkout tasks are blocked as superseded. The new service-only workstream is registered as SIM-046 through SIM-058, split into customer UI, admin, backend, taxonomy, provider, finance, guest/admin, Intelligence, database retirement, trust/safety, analytics and Vercel runtime tasks. SIM-UI remains standing. No operation was performed on `main` or `beta`; no deployment or Production cutover was performed.
