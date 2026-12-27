# Simatu Unified Marketplace and Commerce Architecture Baseline

**Document ID:** SIMATU-ARCH-BASELINE-2026-12  
**Status:** OWNER-APPROVED ARCHITECTURAL BASELINE — implementation is separately gated  
**Approval:** Owner approval recorded 2026-12-27  
**Repository branch:** `codex/simatu-work`  
**Source snapshot:** `9d98f996c699262e3b3eff0a805676662daa716f`  
**Database inspected:** Simatu shared non-production project `tudcfupmilawoakmsrum`, Supabase region `eu-west-1`  
**Purpose:** Establish the authoritative product, store, discovery, commerce, service and Intelligence boundaries for the next Simatu delivery phases.

---

## 1. Authority and scope

This document records the owner-approved baseline following the SIM-018 source and read-only database audit. It is the current cross-domain authority for product ownership, store selling, discovery visibility, checkout eligibility, multi-store commerce and the sequencing of dependent work.

It supersedes conflicting earlier statements that participating stores are service-provider storefronts only, that store-owned products are out of scope, or that all product identities must be Simatu-owned. It does not erase the historical rationale or implementation evidence in those documents.

Approval of this baseline authorises architecture documentation and task-governance alignment. It does **not** authorise:
- Database schema changes, migration execution, data backfills or hosted configuration changes.
- Production or Beta deployment, traffic cutover, DNS/domain changes or infrastructure migration.
- Live payment-provider activation or collection.
- Netlify scheduler deactivation or activation of a replacement scheduler.
- Protected-branch operations, merges or changes to `main` or `beta`.

The existing application and database remain authoritative until a separately approved implementation changes them. This is a target architecture, not a claim that the target capabilities already exist.

## 2. Product and service domains

Simatu is a trusted, visual-first marketplace combining platform-owned products with independently provided store products and services.

The platform has distinct domains:

1. **Platform product catalogue:** product identities owned and governed by Simatu.
2. **Store-owned product catalogue:** independently owned product identities managed by the owning store.
3. **Store offers/listings:** store-specific commercial participation for a product identity where the product is offered through a store channel. A store offer does not transfer ownership of a Simatu-owned product.
4. **Product inventory and fulfilment:** authoritative stock, reservations, movements, locations and fulfilment responsibility, scoped to the relevant owner and sales channel.
5. **Product commerce:** cart, checkout, orders, payments, cancellations, refunds and immutable transaction snapshots.
6. **Provider services and bookings:** a separate service-provider domain with its own service identity, availability, booking, fulfilment and payment lifecycle.
7. **Discovery:** a read-optimised projection across approved product and service domains; it is not the authority for price, stock or checkout.
8. **Simatu Intelligence:** an optional assistance and orchestration layer that uses authorised read-only discovery context and cannot bypass commerce services.

A service is not a product with a service flag. Product variants and inventory are not substitutes for service duration, capacity, availability or booking state.

## 3. Product identity, ownership and offers

### 3.1 Two product ownership models

The platform must support both:

- **Simatu-owned product:** Simatu is the product owner and controls the canonical product definition and platform commercial authority. Existing `marketplace_products` records are the current canonical platform catalogue and their IDs must be preserved.
- **Store-owned product:** one identified store owns the product identity and is authoritative for its source product information, variants, permitted attributes, media, store price, promotions, stock and fulfilment, subject to platform policy and review requirements.

Ownership is explicit and must not be inferred from a URL, frontend route, category, seller display name or client-supplied store ID.

### 3.2 Store offer/listing

A store may offer a Simatu-owned product through a store-specific offer/listing. That relationship carries only the commercial and operational permissions granted to that store, such as store publication, channel availability, permitted pricing, promotion participation, store inventory and fulfilment configuration.

A store listing does not create a duplicate product identity and does not grant the store permission to edit Simatu-owned source attributes.

A store-owned product remains owned by its store. Do not convert it into a Simatu-owned product merely to reuse the existing marketplace API.

### 3.3 Identity and commercial separation

The logical model must distinguish:
- Product identity and owner.
- Product source data and verified claims.
- Variant identity and variant-defining attributes.
- Store offer/listing and sales channel.
- Price authority and promotion authority.
- Inventory owner, custody and location.
- Publication and discovery visibility.
- Marketplace checkout permission and store checkout permission.
- Fulfilment responsibility and order allocation.

Do not duplicate product identity for every store offer. Do not collapse these concepts into one product row or one boolean. Exact table names, foreign keys, enum values and migration design remain subject to SIM-019 and a later reviewed schema proposal.

## 4. Discovery visibility is independent of checkout eligibility

This is a foundational policy.

### 4.1 Discovery

Approved and eligible products should be discoverable through the central marketplace, store storefronts and authorised AI discovery by default, subject to publication, safety, access and visibility controls.

Discovery eligibility is not the same as permission to buy through a particular checkout.

### 4.2 Checkout channels

The target contract must represent at least three independent decisions:

- **Discovery visibility:** whether the product may appear in public marketplace/store discovery and authorised search.
- **Marketplace checkout eligibility:** whether the product may be purchased through the central marketplace checkout.
- **Store checkout eligibility:** whether the product may be purchased through the owning/participating store's independent checkout.

A store-only product may therefore be discoverable centrally while remaining ineligible for central marketplace checkout.

### 4.3 Meaning of private and hidden

For this architecture, a product marked private to central marketplace checkout means **marketplace checkout is disabled**. It does not automatically mean the product is hidden from discovery, AI search or the store's public storefront.

Hidden, unpublished, suspended, deleted, access-restricted or otherwise ineligible records remain excluded from public discovery as required by their actual lifecycle and policy state.

The exact field names are not approved schema. Names such as `discovery_visibility`, `marketplace_checkout_enabled`, `store_checkout_enabled` and `publication_status` are conceptual examples only.

## 5. Authority and commercial controls

The backend must enforce the following logical authority:

| Concern | Simatu-owned product | Store-owned product |
|---|---|---|
| Product identity/source definition | Simatu | Owning store |
| Product source attributes and verified claims | Simatu-controlled | Owning store, subject to platform policy |
| Store listing configuration | Authorised store controls within granted scope | Owning store |
| Price authority | Simatu | Owning store |
| Promotion authority | Simatu; store participation only under approved terms | Owning store, subject to platform policy |
| Central marketplace inventory | Simatu inventory authority | Not assumed; requires an explicit approved supply/consignment arrangement |
| Store inventory | Explicit store offer/custody arrangement | Owning store |
| Marketplace checkout permission | Platform policy and product eligibility | Explicit marketplace eligibility approval |
| Store checkout permission | Explicit store offer/channel permission | Owning store within platform policy |
| Fulfilment responsibility | Explicit order/channel assignment | Owning store unless separately contracted |

Store administrators may manage only their own store-owned products and the store-specific offer fields delegated to them. Platform administrators may exercise platform oversight, moderation and explicitly granted management powers; platform oversight does not silently transfer product ownership.

Commercial rules for platform-owned stock sold through a store offer must be explicit before implementation. Do not infer consignment, commission, revenue split, settlement or promotion subsidy terms.

## 6. Discovery and search architecture

Discovery is a read-optimised projection over authorised, published and eligible source records.

It should unify:
- Visual Moodboard navigation.
- Natural-language and keyword search.
- Product and service discovery.
- Store discovery and store-context browsing.
- Product comparison and related/complementary recommendations.
- Structured attribute, exact-match, semantic and visual similarity retrieval.

Discovery must preserve owner, store, offer and checkout-channel context in each result. It must not imply that all results share one seller or transaction lifecycle.

Ranking must prioritise relevance, quality, availability and customer intent. Paid placements or ads must not displace organic relevance or undermine marketplace trust.

Discovery projections must exclude supplier costs, margins, private stock movements, procurement/internal notes, restricted attributes, private customer information and unverified regulatory claims.

Price, stock, variant availability, publication and checkout eligibility must be revalidated against authoritative records when a customer starts or completes a purchase. Discovery caches are never checkout authority.

## 7. Cart and checkout boundaries

### 7.1 Marketplace cart

The customer-facing marketplace cart may contain products from multiple stores and supported ownership models only where each line is explicitly eligible for central marketplace checkout.

Each line must retain authoritative product, variant, offer/listing, owner, store, price authority and checkout-channel context. Client-provided price, stock, ownership, seller or eligibility values are untrusted hints only.

### 7.2 Marketplace order structure

The target transaction model is:
- One marketplace parent order for the customer's central marketplace checkout.
- Store-specific order allocations/child orders for each participating store or fulfilment owner.
- Immutable line snapshots containing product/variant identity, owner, store/offer, quantity, price, tax/fees and relevant commercial terms at purchase time.
- Independent fulfilment and permitted cancellation/refund operations for each allocation, coordinated by the parent order.

The implementation must define transaction boundaries, locking, idempotency, reservation expiry/release, partial failure recovery, payment reconciliation and audit history before enabling mixed-store checkout.

### 7.3 Store-only checkout

A product that is discoverable but not marketplace-checkout eligible must not be silently moved into the marketplace cart or submitted to marketplace checkout.

Store-only purchase must retain a distinct store checkout context and commercial identity. The marketplace cart and discovery/navigation state must be preserved when the customer moves to a store-only purchase journey.

**Open decision:** whether the store-only journey redirects to the store storefront or uses an embedded presentation while preserving a separate store-checkout context. This remains unresolved and must be decided before SIM-024 implementation is finalised. Neither option may merge store-only lines into the marketplace transaction.

### 7.4 Authoritative checkout validation

Checkout must revalidate:
- Product and variant existence and ownership.
- Publication and current checkout-channel eligibility.
- Store offer/listing status and store scope.
- Current price and promotion authority.
- Stock, reservations and fulfilment capability.
- Quantity, tax/fee and order policy.
- Idempotency and duplicate-submission protection.

Payment provider status must be verified server-side. Browser redirects are not proof of payment. Payment remains simulated/test-only until separately approved.

## 8. Inventory, fulfilment and transaction history

Platform-owned central inventory and store-owned inventory remain distinct ledgers and authorities.

Store-owned stock requires store-scoped balances, reservations and append-only movement history. Inventory must not be represented by product catalogue attributes or client-side counters.

Historical product, variant, owner, store, price and fulfilment information must be snapshotted on order lines. Later product edits, store transfers or ownership changes must not rewrite historical transactions.

Preserve all existing product, variant, order, inventory, reservation, payment and service identifiers and relationships during migration. Any backfill must be forward-only, reviewed, idempotent, reconciled and separately approved before hosted execution.

## 9. Provider services remain a separate domain

Provider services are owned by an eligible provider/store relationship and retain their own:
- Service identity and catalogue lifecycle.
- Category participation and review.
- Service pricing and delivery model.
- Availability, duration, buffers and capacity.
- Booking, reschedule, cancellation, no-show and completion lifecycle.
- Provider/customer communications and service fulfilment.

Service bookings must not be represented as product order lines, and product inventory must not be used as service capacity. Shared payment infrastructure may be reused only through explicit adapters while preserving separate state machines and audit boundaries.

## 10. Security, privacy and data governance

- Enforce platform role, store membership, product ownership and resource scope in trusted APIs and database policies. Frontend route visibility is not authorisation.
- Keep public projections allowlisted and separate from administrative projections.
- Never expose supplier cost, margins, private inventory movements, internal notes, secret values or restricted regulatory fields.
- Customer name and phone are collected and used only as needed for order processing and fulfilment; do not repurpose checkout PII for segmentation, lifetime value or marketing profiles.
- Synthetic fixtures must be explicitly gated, batch-identifiable and excluded from public responses and metrics unless a permitted test mode is active.
- Treat RLS, grants, service-role access, storage policies and function execution privileges as separate controls; RLS being enabled does not prove complete tenant isolation.
- Review mutable `search_path` on invoker functions and RLS init-plan performance warnings as part of SIM-033. Do not perform a broad security rewrite without targeted evidence and tests.

## 11. Simatu Intelligence boundaries

Simatu remains the authoritative marketplace and commerce engine.

LangGraph.js may orchestrate request-scoped Shopping Companion workflows. Model calls remain behind a provider-neutral server-side adapter. PGMQ is an evaluation candidate for durable asynchronous work in the separate Intelligence data plane, not a replacement for marketplace transactions or the marketplace transactional outbox.

The Companion may search authorised discoverable product/service projections, explain, compare and recommend, and prepare a proposed cart. It must not bypass trusted APIs or directly mutate prices, stock, cart, checkout, orders, payments, cancellations or refunds.

Guests receive ephemeral session-only assistance. Authenticated preferences are read only through verified customer identity. Persistent memory remains separately opt-in and governed; Mem0 or another memory processor is not approved by this baseline. Live inference remains disabled until a model provider and server-side credentials are explicitly selected and configured.

Shopping Companion discovery/cart integration is sequenced after SIM-023 and SIM-024. Ordinary marketplace operation must remain fully functional when AI is disabled or unavailable.

## 12. Read-only implementation baseline

The following figures are the inspected shared non-production database snapshot, not production business metrics.

| Area | Observed state |
|---|---|
| Database | Supabase PostgreSQL 17.11, `eu-west-1`; project `tudcfupmilawoakmsrum` |
| Public tables | 62; RLS enabled on all 62 |
| Stores | Yotaabo and Poshies |
| Legacy store products | 3 (2 Poshies, 1 Yotaabo) |
| Marketplace products | 208; all classified as test data |
| Marketplace variants | 197 |
| Marketplace orders | 299; all test data |
| Payment attempts | 291 |
| Inventory reservations | 275 |
| Store orders/direct sales/receipts | 0 / 0 / 0 |
| Store inventory balances | 3; uninitialised and zero stock |
| Provider services | 7; all drafts |
| Provider profiles | 2; both drafts |
| Provider service prices | 7 |
| Provider availability rules | 35 |
| Provider bookings | 24; all test records |
| Provider service media | 0 |
| Published categories/subcategories | 19 / 100 |
| Discovery tiles/content media | 0 / 0 |
| Discovery events/daily metrics | 2,415 / 1,050 |
| Attribute definitions/category rules | 92 / 538 |
| Marketplace product attribute values | 1,431 |
| Legacy store product attribute values | 0 |

Current implementation gaps:
- Product administration is platform-catalogue focused; a complete store-owned product CRUD lifecycle is absent.
- Customer-facing store storefront routes and store-owned product purchase routes are absent.
- The legacy store product model has operational relationships and must not be discarded or blindly reactivated.
- The dormant `20261127_006_store_product_listings_foundation.sql` migration describes listings for Simatu-owned products; it does not establish the required independent store-owned product identity model and is not installed.
- Current discovery and checkout use marketplace visibility together; they cannot correctly express discoverable-but-store-checkout-only products.
- Current cart lines do not retain store, owner, offer or checkout-channel context.
- Current marketplace checkout creates one marketplace order and central inventory reservations; it does not create store allocations or provide general idempotency-key handling.
- Provider service foundations exist, but all observed services/profiles are drafts and the public booking-creation lifecycle is incomplete.

## 13. Migration provenance and preservation

The inspected repository contains 77 SQL files in `database/migrations/` and 11 in `supabase/migrations/`. The live migration ledger contains 33 entries. Thirty-two ledger entries have identifiable source-file candidates in `database/migrations/`; one migration source is missing from the inspected branch: `marketplace_discovery_event_rate_limit`, version `20261216111401`. Forty-five `database/migrations/` files have no direct ledger counterpart. The `supabase/migrations/` collection is a separate legacy set and must not be merged blindly.

A filename mismatch or missing ledger row does not by itself prove that SQL was or was not applied. Before any schema migration:
1. Crosswalk every ledger version/name to exact source SQL or explicitly record missing source.
2. Compare source SQL to live objects, constraints, indexes, policies and grants.
3. Record the environment and applied-state evidence.
4. Identify data and consumer dependencies, including legacy `products`, orders, inventory, reservations and POS records.
5. Preserve existing IDs and immutable transaction history.
6. Produce a reviewed forward-only migration and rollback/recovery plan.
7. Obtain separate explicit approval for hosted execution.

No migration was executed as part of this baseline approval.

## 14. Delivery sequence and dependencies

1. **SIM-018 — Complete foundation baseline:** preserve the Vercel migration parity gates, current-state audit, migration provenance and approved architecture/task governance. Do not claim migration complete while authenticated Preview, scheduler parity, client contract and origin verification remain open.
2. **SIM-019 — Dual-ownership catalogue contract (P0):** define product identity, owner, store offers, variants, price/inventory authority, publication, discovery visibility and checkout-channel permissions.
3. **SIM-033 — Security boundaries (P0):** define and test platform/store roles, tenant isolation, public/admin projections, RLS/grants/storage and fixture isolation before store commerce APIs.
4. **SIM-020 — Store product administration (P0):** restore store-admin product operations using approved contracts; no schema/API writes in this frontend task.
5. **SIM-021 — Store-owned product/listing/inventory APIs (P0):** implement trusted persistence and APIs only after contract/security approval and separate migration approval.
6. **SIM-022 — Storefront experience (P0):** restore customer-facing store storefront routes and preserve navigation context.
7. **SIM-023 — Public store catalogue and unified discovery APIs (P0):** expose safe store and product projections while preserving ownership and checkout-channel context.
8. **SIM-024 — Ownership-aware cart (P0):** represent owner, store, offer, variant and checkout channel; keep store-only checkout separate.
9. **SIM-025 — Multi-ownership checkout/order engine (P0):** parent order, store allocations, authoritative validation, idempotency, reservations and recovery.
10. **SIM-026 / SIM-032 / SIM-027 — Payments, communications and fulfilment:** keep payments simulated until separately approved; make transactional communications durable and fulfilment/refunds auditable.
11. **SIM-028–SIM-031 — Provider services:** complete the separate service administration, discovery, booking and payment lifecycle.
12. **SIM-034–SIM-038 — Operational readiness:** observability, privacy-controlled analytics, runtime decisions, approved migration and end-to-end release evidence.
13. **SIM-043 — Shopping Companion:** resume only after SIM-023 and SIM-024; live inference and persistent memory remain separately gated.
14. **SIM-044 — Intelligence journey telemetry:** retain dedicated consent, identity minimisation and withdrawal requirements.

SIM-018 remains active at IMPLEMENT while its outstanding Vercel parity and audit work is completed. SIM-043 is paused with its inspection and planning evidence preserved and depends on SIM-023 and SIM-024.

## 15. Open decisions

The following matters remain explicitly unresolved and must not be silently assumed:
- Store-only checkout presentation: redirect to store storefront or embedded UI with a separate store checkout context.
- Commercial terms for Simatu-owned products sold through a store offer, including permitted store price changes, promotion funding, inventory custody, commission and settlement.
- Store-owned product approval/moderation policy and exact attribute verification workflow.
- Exact product/offer/listing schema, field names, API contracts and migration mapping.
- Store-owned inventory location and fulfilment operating model.
- Provider booking confirmation/status notification scope for the pilot.
- Completion of exhaustive frontend caller/error-contract mapping and authenticated Vercel Preview verification.

## 16. Approval and implementation status

The owner approved this architectural baseline on 2026-12-27. The approval resolves the product ownership direction, discovery-versus-checkout policy, multi-store commerce target and implementation sequence at the architecture level.

It does not approve a database schema, migration execution, production infrastructure change, live payment provider, production release or protected-branch merge. Each remains subject to its own implementation evidence and explicit approval.
