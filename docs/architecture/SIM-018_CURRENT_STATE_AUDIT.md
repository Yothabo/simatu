# SIM-018 Current-State API, Data and Operations Audit

**Audit date:** 2026-12-13  
**Branch:** `codex/simatu-work`  
**Source baseline:** `d7b88e8354ac14dbf14aa85285df99a77719f29c`  
**Status:** Implementation evidence; endpoint-to-client verification remains open.

## Executive findings

The January 2027 pilot baseline is one React/Vite frontend, the existing Netlify Functions/API backend and one shared non-production Supabase testing database. Preserve the current hosting arrangement. No NestJS rewrite, second backend, production environment split, release-branch topology, domain purchase, hosting/database migration, hosted schema mutation, deployment or destructive action is authorised by SIM-018.

The repository has 44 Netlify Function entry points (43 request handlers and one scheduled reservation-expiry handler) and 12 shared modules. The inspected Supabase database has 62 public tables, all with RLS enabled. Commerce records are synthetic: 208 marketplace products, 299 marketplace orders, 291 simulated payment attempts, 12 synthetic customers and 24 test bookings.

Highest-priority risks:
- Vercel has no `/api/*` proxy to Netlify, while Netlify does. Relative API calls need an active-origin integration check.
- Only nine public-table RLS policies exist. `service_role` bypasses RLS, so privileged API paths must enforce auth, role, ownership and store context.
- PostgreSQL pools are instantiated per serverless function, generally `max: 2`; connection budgets must account for concurrent instances.
- Store-owned storefront product administration and customer purchase routes are absent. Preserve legacy data and the dormant listing migration.
- Product media is WebP-only; JXL is not implemented end to end.
- Provider booking notifications, durable email outbox/retries and payment webhook reconciliation are not current runtime capabilities.

## 1. Runtime and routing

- Frontend: React/Vite.
- Backend: existing Netlify Functions using Node.js Fetch API `Request`/`Response`.
- Data services: Supabase PostgreSQL, Auth and Storage.
- Runtime DB URL: `SUPABASE_DB_RUNTIME_URL`, separate from migration-only `SUPABASE_DB_URL`.
- Hosted DB runtime uses Supavisor transaction pooling (port 6543) with TLS certificate verification and the bundled Supabase root CA.

Netlify's `netlify.toml` maps `/api/*` to `/.netlify/functions/:splat` before SPA fallback. Vercel's `vercel.json` serves static assets and routes remaining paths to `/index.html`; it has no `/api/*` rewrite to Netlify. The application uses relative paths such as `/api/marketplace-products`. They work on a Netlify-served origin; from Vercel, the catch-all may return the SPA document instead of invoking the API. Verify the active pilot frontend origin and API destination together. This audit does not change routing.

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

### Scheduled work and connection pools

- `marketplace-reservation-expiry` runs every five minutes, calls private `expire_marketplace_inventory_reservations(25, NULL)` and uses pool max 1.
- Inspected request handlers generally use pool max 2; `provider-discovery` uses max 3.
- Limits are per warm function instance, not global; concurrency can multiply aggregate DB connections.
- `marketplace-db-ssl.mjs` fails closed if the runtime DB URL is missing or malformed and enforces certificate verification.
- A shared low-cardinality pool telemetry helper exists; adoption across every pool was not established.

No standalone webhook-named entry point was found. Payment webhooks, durable retry/idempotency and external-event reconciliation remain open design work. Payments remain simulated only.

## 3. Transactional communications

All transactional messages use `netlify/functions/_shared/resend-email.mjs` with server-only `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and optional `RESEND_REPLY_TO_EMAIL`.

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

At source baseline `d7b88e8354ac14dbf14aa85285df99a77719f29c`, CI passed task validation, changed-file scope guard, task-controller tests, TypeScript and production build. The unit suite reported 579 passed and six failed: five marketplace UI failures (four in `MarketplaceProductDetailPage.test.tsx`, one in `MarketplaceProductCard.test.tsx`) and one order-email expectation mismatch caused by the new generic Resend failure result. The accompanying change aligns that in-scope email test; the five UI failures remain outside SIM-018 scope.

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
