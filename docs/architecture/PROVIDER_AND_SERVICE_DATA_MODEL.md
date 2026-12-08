# Simatu Provider & Service Data Model

**Status:** Proposed Phase 1 data model — owner review required before SQL implementation  
**Branch:** `codex/simatu-work`  
**Parent architecture:** `docs/architecture/MARKETPLACE_PRODUCT_AND_SERVICE_ARCHITECTURE.md`  
**Scope:** Provider storefront identity, public provider profiles, provider category participation, service catalogue, locations, delivery resources, availability, bookings, requests, quotations, projects and recurring services.

## 1. Purpose and governing decisions

This document turns the approved provider-first business model into a relational design. It is a design specification, not a migration. No table, policy, trigger, API or live database object is created by this document.

The current-phase rules are:

1. Each current `public.stores` row represents a service-provider storefront/tenant.
2. `public.admins.store_id` remains the administrative tenant boundary. A provider admin can operate only within the assigned provider storefront, subject to role and active-status checks.
3. Simatu owns and sells the current `public.marketplace_products` catalogue. Provider storefronts do not own, list or sell those products.
4. Provider services are stored in a dedicated provider service catalogue and reference `stores.id`.
5. Provider discovery depends on approved provider category participation and eligible published services—not on legacy `public.products` rows.
6. Product orders and service engagements remain separate transaction domains.
7. Third-party product sellers, `store_product_listings`, seller inventory, seller fulfilment, commission and settlement are deferred.

### 1.1 Reuse versus new domain records

| Existing object | Decision |
|---|---|
| `stores` | Retain as provider storefront/tenant identity; do not repurpose its existing columns into a service catalogue |
| `admins` | Retain as provider dashboard administrator identity and authorization boundary |
| `store_marketplace_categories` | Evolve semantically into provider service-category participation; add review/publication state before public use |
| `marketplace_categories` / `marketplace_subcategories` | Reuse platform taxonomy; services use the same governed category tree |
| `marketplace_products` / variants / product orders | Keep platform-owned and product-only |
| `products` | Legacy compatibility only; never use it to represent services or provider eligibility |
| `simatu_platform_services` | Internal Simatu-to-store services; unrelated to provider service catalogue |
| `store_product_listings` | Deferred; do not apply its migration in this phase |

Do not rename `stores` or create a parallel `marketplace_providers` identity table in the first implementation. The current schema does not contain a general user/business/membership model that would make a second provider identity well-founded.

## 2. Proposed entity map

The provider tenant is the root. Public profile, category participation, locations and service catalogue are provider-owned children. Operational records reference the service and provider explicitly.

```mermaid
erDiagram
    STORES ||--|| STORE_PROVIDER_PROFILES : profile
    STORES ||--o{ STORE_MARKETPLACE_CATEGORIES : participates
    MARKETPLACE_CATEGORIES ||--o{ STORE_MARKETPLACE_CATEGORIES : category
    STORES ||--o{ STORE_SERVICE_LOCATIONS : operates
    STORES ||--o{ PROVIDER_SERVICES : offers
    MARKETPLACE_CATEGORIES ||--o{ PROVIDER_SERVICES : classifies
    MARKETPLACE_SUBCATEGORIES ||--o{ PROVIDER_SERVICES : classifies
    PROVIDER_SERVICES ||--o{ PROVIDER_SERVICE_MEDIA : displays
    PROVIDER_SERVICES ||--o{ PROVIDER_SERVICE_RESOURCE_ASSIGNMENTS : requires
    STORES ||--o{ STORE_SERVICE_PEOPLE : engages
    STORES ||--o{ STORE_SERVICE_RESOURCES : owns
    PROVIDER_SERVICES ||--o{ SERVICE_AVAILABILITY_RULES : schedules
    PROVIDER_SERVICES ||--o{ SERVICE_AVAILABILITY_EXCEPTIONS : overrides
    PROVIDER_SERVICES ||--o{ SERVICE_BOOKINGS : receives
    PROVIDER_SERVICES ||--o{ SERVICE_REQUESTS : receives
    SERVICE_REQUESTS ||--o{ SERVICE_QUOTES : quoted
    SERVICE_REQUESTS ||--o| SERVICE_PROJECTS : may_become
    SERVICE_PROJECTS ||--o{ SERVICE_PROJECT_MILESTONES : contains
    SERVICE_BOOKINGS ||--o{ SERVICE_BOOKING_EVENTS : history
    SERVICE_REQUESTS ||--o{ SERVICE_REQUEST_EVENTS : history
```

The diagram is logical, not a claim that these tables already exist. It omits lookup tables and selected join tables for readability.

## 3. Provider identity and profile

### 3.1 `store_provider_profiles` — proposed one-to-one extension

Keep operational tenant identity in `stores`; place customer-facing provider information in a one-to-one profile table.

Proposed columns:

| Column | Type / rule | Purpose |
|---|---|---|
| `store_id` | UUID PK, FK `stores(id)` ON DELETE RESTRICT | Provider tenant identity |
| `display_name` | TEXT NOT NULL | Public provider/business name |
| `short_description` | TEXT nullable | Search/card summary |
| `description` | TEXT nullable | Full provider profile |
| `logo_media_id` | UUID nullable | Reference to approved media system, if available |
| `cover_media_id` | UUID nullable | Reference to approved media system, if available |
| `contact_email` | TEXT nullable | Public contact only when explicitly opted in |
| `contact_phone` | TEXT nullable | Public contact only when explicitly opted in |
| `website_url` | TEXT nullable | Validated external website |
| `public_contact_enabled` | BOOLEAN NOT NULL DEFAULT false | Explicit contact disclosure |
| `profile_status` | CHECK enum | draft, pending_review, published, suspended, retired |
| `created_at`, `updated_at` | TIMESTAMPTZ | Audit timestamps |

The profile is not a user account, legal entity registry or proof of business verification. Legal/business verification fields should be added only with a defined compliance workflow and access policy. Never expose admin email, private contact data or legal documents through public provider queries.

A provider is publicly discoverable only when all gates pass:
- `stores.is_active = true`;
- profile status is `published`;
- category participation is approved and active;
- at least one eligible provider service is published;
- the requested category is general-audience and active;
- the provider and service are not suspended or restricted.

### 3.2 Admin and staff boundaries

Continue using `admins.store_id` for provider dashboard administration. The existing nullable `store_id` for platform-level administrators must not be interpreted as provider membership.

Authorization requirements:
- Resolve the authenticated actor to an active admin record server-side.
- Platform-level roles may access provider records only through explicit platform permissions.
- Provider admins may access rows whose `store_id` equals their own assigned store.
- Never trust a client-supplied `store_id` as proof of ownership.
- Every write must check role, active state, tenant ownership and operation permission.
- Public endpoints must use a separate allowlisted projection and must never return private profile or operational fields.

The live schema has no separate staff membership model. Do not treat every service professional as an admin. The proposed service-person/resource records below describe deliverers and capacity; they do not automatically grant dashboard access.

If multi-user dashboard membership is required, design it as an explicit membership table with a real auth identity FK and constrained role grants. Do not add an unchecked `owner_type + owner_id` pattern.

## 4. Provider category participation

The existing `store_marketplace_categories` join table is the right starting point because the provider storefront participates in platform-owned categories. It must no longer be used as a signal that a provider has products for sale.

Before enabling public discovery, add a reviewed state model to the association:

| Proposed field | Rule |
|---|---|
| `store_id` | Existing provider FK |
| `marketplace_category_id` | Existing category FK |
| `participation_status` | requested, approved, rejected, suspended |
| `is_primary` | At most one primary category per provider (enforce with partial unique index) |
| `requested_at`, `reviewed_at` | Workflow timestamps |
| `reviewed_by` | Nullable FK to `admins(id)`, set null on admin deletion |
| `review_note` | Private moderation note, never public |

Preserve the existing unique key if present and inspect it before adding constraints. A provider must not gain category eligibility merely by inserting an association row from an untrusted client.

A category assignment permits the provider to offer services in that category; it does not by itself publish a service. A service's category and subcategory must be consistent, and the provider must have approved participation in the parent category.

## 5. Provider service catalogue

### 5.1 `provider_services`

A service is a provider-owned, customer-facing definition. It is not a product, product variant, legacy `products` row or booking.

Proposed columns:

| Column | Type / rule | Purpose |
|---|---|---|
| `id` | UUID PK | Stable service identity |
| `store_id` | UUID FK `stores(id)` ON DELETE RESTRICT | Owning provider |
| `name` | TEXT NOT NULL, bounded length | Service title |
| `slug` | TEXT NOT NULL | Provider-scoped URL key; unique with `store_id` |
| `description` | TEXT nullable | Full service details |
| `marketplace_category_id` | UUID FK | Parent category |
| `marketplace_subcategory_id` | UUID nullable FK | Optional subcategory |
| `delivery_model` | CHECK enum | appointment, on_demand, consultation, project, recurring, experience |
| `delivery_mode` | CHECK enum | at_provider, at_customer, remote, venue, hybrid |
| `duration_minutes` | INTEGER nullable, positive | Default duration where applicable |
| `buffer_before_minutes`, `buffer_after_minutes` | INTEGER NOT NULL DEFAULT 0, non-negative | Capacity protection |
| `requires_approval` | BOOLEAN NOT NULL DEFAULT true | Provider confirmation policy |
| `lead_time_minutes` | INTEGER NOT NULL DEFAULT 0, non-negative | Minimum booking notice |
| `booking_window_days` | INTEGER nullable, positive | Maximum advance booking window |
| `capacity_per_slot` | INTEGER nullable, positive | Group capacity where applicable |
| `minimum_participants`, `maximum_participants` | INTEGER nullable, positive | Experience/group limits |
| `cancellation_policy` | Structured/versioned policy reference | Customer-visible terms |
| `status` | CHECK enum | draft, pending_review, published, suspended, retired |
| `created_at`, `updated_at` | TIMESTAMPTZ | Audit timestamps |

Constraints:
- FK `(marketplace_subcategory_id, marketplace_category_id)` must reference the matching category/subcategory pair, using the existing composite key.
- The provider must have approved participation in the service's category before submission/publication.
- `experience` is a service delivery model, not a third fulfilment domain.
- Appointment/consultation services may require duration. Project/on-demand services may omit it.
- Capacity and participant fields must be coherent; a maximum cannot be below a minimum.
- Store/service identity is immutable after creation. Moving a service between providers is an explicit transfer workflow, not an ordinary update.
- A published service cannot be hard-deleted once referenced by any booking, request, quote or project. Retire it instead.

### 5.2 Service pricing

Use a dedicated `provider_service_prices` table rather than putting a single ambiguous number on the service record. This supports package pricing and future price history without conflating a quote with a list price.

Proposed fields:
- `id`, `service_id`, `price_type`;
- `amount_minor` BIGINT nullable and non-negative;
- `currency_code` CHAR(3) NOT NULL;
- `billing_unit` nullable (session, hour, person, visit, project, month, package);
- `minimum_amount_minor`, `maximum_amount_minor` nullable;
- `is_primary`, `is_active`;
- `valid_from`, `valid_until`;
- created/updated timestamps.

Price types: fixed, starting_at, hourly, per_person, package, recurring, quote_required, free.

Use integer minor currency units, not floating point. Enforce coherent ranges, non-overlapping active primary price periods and currency consistency. Do not assume ZAR as a database default; each price must explicitly state its currency.

A quote-required service may have no catalogue amount. The final accepted price belongs to an immutable quote version and then to the accepted booking/project snapshot. Editing the current catalogue price must not rewrite an existing customer agreement.

### 5.3 Media

Use a child table such as `provider_service_media` with:
- `id`, `service_id`, media reference or validated URL;
- alt text, media type, sort order, optional caption;
- created timestamp.

Prefer the existing managed media/storage abstraction if one exists. Do not store arbitrary unvalidated upload paths. Deleting a service media row must not delete a shared media asset still referenced elsewhere.

## 6. Locations, coverage and delivery resources

### 6.1 `store_service_locations`

A provider may have multiple public or private operating locations. Do not store the provider's address as one field on `stores`.

Proposed fields:
- `id`, `store_id`;
- `name`, `location_type` (business, venue, service_base, remote_contact);
- `address_line_1`, `address_line_2`, `locality`, `administrative_area`, `postal_code`, `country_code`;
- optional latitude/longitude only when geocoding and privacy policy are approved;
- `public_address` and `is_active`;
- timestamps.

Do not expose a private operating address merely because it is stored. Mobile providers may show a service area without publishing their home/base address.

### 6.2 Service coverage

Use explicit `provider_service_coverage` rows linking a service to a coverage area or supported location. Initial coverage can use country, administrative area, locality and postal-code ranges. Radius/coordinate-based coverage should wait until the spatial extension, geocoding source, coordinate precision and query performance are verified.

Avoid storing coverage as free-form JSON that cannot be reliably searched or validated.

### 6.3 Service people and resources

Keep service delivery personnel separate from dashboard administrators.

Proposed:
- `store_service_people`: provider-owned deliverer records (display name, active state, optional public bio, optional admin link only if the same person is also a dashboard admin).
- `store_service_resources`: provider-owned capacity resources (room, chair, vehicle, equipment, venue or other bookable resource), resource type, name, capacity and active state.
- `provider_service_assignments`: service-to-person/resource associations with role, active dates and status.

An optional link to `admins.id` is not a substitute for a user identity. Do not assume service staff can sign in. If staff self-service or individual permissions are required, first define a verified auth-user/membership mapping and permission model.

Every assignment must be tenant-consistent: the service, person and resource must all belong to the same `store_id`. Enforce this through composite unique keys and composite foreign keys, not only application code.

## 7. Availability and capacity

Use relational schedules and exceptions. Do not encode bookable availability as product attributes or one unvalidated JSON blob.

### 7.1 `service_availability_rules`

Fields:
- `id`, `store_id`, `service_id`;
- optional `person_id` and `resource_id` (never both unless a documented scheduling rule requires it);
- `weekday` (0–6), `start_local_time`, `end_local_time`;
- `timezone` (IANA name, required);
- effective date range and active state.

Rules must support overnight windows explicitly or reject them consistently; do not silently interpret an end time earlier than a start time. Store the provider's IANA timezone and calculate actual slots on the server.

### 7.2 `service_availability_exceptions`

Fields:
- `id`, `store_id`, `service_id`;
- optional person/resource scope;
- `starts_at`, `ends_at` as timestamptz;
- exception type: closed, extra_hours, capacity_override;
- optional positive capacity override and private reason.

Exceptions override weekly rules. Overlapping contradictory exceptions must be rejected or resolved by an explicit deterministic priority.

### 7.3 Booking integrity

Availability displayed to a customer is advisory. The booking write is authoritative and must revalidate:
- service is published and eligible;
- provider and service are active;
- requested time is within booking window and provider timezone rules;
- assigned person/resource is active and assigned to the service;
- no conflicting confirmed booking or unexpired hold exists;
- aggregate capacity is not exceeded;
- customer meets any policy constraints.

Perform conflict/capacity validation and reservation in one database transaction. Use row locks or a carefully designed advisory-lock key for the service/time/resource capacity bucket. Do not rely on a frontend availability check or a prior SELECT without locking.

A temporary hold must have an expiry timestamp. Expired holds must stop consuming capacity even if a cleanup worker has not yet updated their status; the query/constraint strategy must account for expiry.

If exclusion constraints are considered for overlapping ranges, verify required PostgreSQL extensions and deployment permissions first. Do not assume `btree_gist` is installed.

## 8. Customer engagements and distinct workflows

Do not create one generic polymorphic `service_transactions` table with `source_type + source_id`. Use dedicated tables and explicit foreign keys for each operational workflow.

### 8.1 Appointments and experiences — `service_bookings`

Core fields:
- `id`, `store_id`, `service_id`;
- optional `person_id`, `resource_id`, `location_id`;
- customer display name, contact email/phone and optional customer account link only after auth identity has been verified;
- `starts_at`, `ends_at`, participant count, timezone snapshot;
- status: requested, held, confirmed, in_progress, completed, cancelled, declined, expired, no_show;
- price/currency/policy snapshots;
- `hold_expires_at`, cancellation metadata, created/updated timestamps.

Customer contact details are private operational data. Do not expose them in public provider profile or discovery APIs. The current marketplace order schema stores customer name/phone snapshots, but do not assume it is an adequate service customer identity model.

Rescheduling should preserve history. Update the current schedule only through a reschedule operation that appends a booking event with old/new times, actor, reason and timestamp. Do not use a terminal `rescheduled` status as a substitute for event history.

### 8.2 On-demand jobs and consultation requests — `service_requests`

Core fields:
- `id`, `store_id`, `service_id`;
- customer contact snapshot and optional verified account link;
- request description, answers/requirements, requested location and preferred date window;
- request type, status, priority and assigned person;
- submitted/accepted/declined/cancelled timestamps;
- created/updated timestamps.

Suggested statuses: submitted, assessing, quote_pending, quoted, accepted, scheduled, in_progress, completed, declined, cancelled, expired.

Store request attachments through a controlled media reference table. Customer addresses and access instructions are private and must be encrypted or access-controlled according to the platform's data policy.

### 8.3 Quotes — `service_quotes` and `service_quote_items`

Quotes are versioned commercial offers:
- quote header: request FK, version, status, currency, subtotal/tax/total minor units, validity, terms, created_by, accepted/rejected timestamps;
- quote items: description, quantity, unit amount, line amount, optional service/package reference;
- unique request/version;
- once sent, a quote version is immutable. Changes create a new version.
- acceptance records the exact quote version and terms accepted by the customer.

Quote arithmetic and acceptance must be validated server-side. Do not store only a mutable total on the request.

### 8.4 Projects — `service_projects` and milestones

A project is created from an accepted request/quote or an explicitly approved direct project workflow.

Project fields include provider/service/request references, customer snapshot, accepted scope, accepted quote version, start/due dates, status, total amount/currency snapshot and completion/acceptance metadata.

Milestones include sequence, title, description, due date, amount allocation if used, status, deliverables and customer acceptance evidence. Milestone changes and scope changes must be auditable. A milestone is not a product variant or a generic attribute.

### 8.5 Recurring services

Use:
- `service_recurring_agreements`: provider, service, customer, accepted terms, recurrence rule, timezone, start/end, billing basis and status;
- `service_recurring_occurrences`: generated service instances with scheduled time, status and optional linked booking.

Generate occurrences within a bounded rolling horizon. Avoid pre-creating an unlimited schedule. Each occurrence must be independently cancellable/reschedulable and retain the agreement terms snapshot that generated it.

## 9. Lifecycle and audit history

Operational state transitions must be explicit server-side commands, not arbitrary client updates.

| Workflow | Main path | Exceptions |
|---|---|---|
| Provider profile | draft → pending_review → published | rejected, suspended, retired |
| Category participation | requested → approved | rejected, suspended |
| Service | draft → pending_review → published | rejected, suspended, retired |
| Booking | requested → held → confirmed → in_progress → completed | declined, cancelled, expired, no_show |
| Request | submitted → assessing → quote_pending → quoted → accepted → scheduled → in_progress → completed | declined, cancelled, expired |
| Quote | draft → sent → accepted | revised, rejected, expired, withdrawn |
| Project | planned → active → delivered → accepted | paused, cancelled, disputed |
| Recurring agreement | draft → active → paused → ended | cancelled, expired |

Create append-only event records for booking/request/project/quote state transitions. Each event records entity ID, previous state, new state, actor type/ID where known, reason and timestamp. Avoid one polymorphic event table unless the FK and authorization implications are explicitly solved; separate event tables are preferred for the core booking and request workflows.

Do not hard-delete providers, services or operational records that have transaction history. Suspend or retire them. Preserve immutable customer, price, policy and scope snapshots.

## 10. Security, RLS and API design

### 10.1 Tenant enforcement

- Provider-owned tables carry `store_id` directly or have an enforced composite path to it.
- Add composite unique keys such as `(store_id, id)` where needed to support tenant-consistent composite FKs.
- All service/location/person/resource assignments must prove same-tenant ownership through database constraints.
- Provider APIs derive tenant identity from the authenticated admin record, not request JSON.
- Every public query explicitly filters profile/service publication and eligibility.
- Public service discovery returns a safe projection only; it never returns schedules tied to named staff, customer records, private addresses or internal moderation notes.

### 10.2 RLS posture

The existing product attribute tables have restrictive grants and rely on trusted server-side access. Follow the same deny-by-default approach until policies are deliberately designed.

For each new table:
1. Enable RLS.
2. Revoke direct client privileges from `PUBLIC`, `anon` and `authenticated` unless a reviewed policy explicitly grants them.
3. Use trusted server functions for writes.
4. Verify service-role credentials never reach the browser.
5. Test cross-provider read/write attempts, platform-admin actions and unauthenticated public reads.
6. Do not assume RLS alone replaces endpoint authorization.

### 10.3 Public discovery endpoint

Replace the existing product-dependent business discovery logic with provider-service eligibility. The query should join:
- active provider store;
- published provider profile;
- approved category participation;
- active general-audience marketplace category;
- at least one published, marketplace-visible, eligible service in that category.

The current `marketplace-businesses.mjs` joins `store_marketplace_categories` to legacy `products`. That dependency must be removed as part of the later API implementation. This design document does not modify that endpoint.

Provider profile results and service results should be separately paginated or consistently grouped. Do not return a provider as eligible based solely on a category assignment.

## 11. Decisions intentionally deferred

These decisions require additional evidence or explicit product approval before schema implementation:

- A distinct auth-backed customer profile and account linking.
- Provider staff sign-in and granular membership roles beyond `admins.store_id`.
- Individual professionals who operate outside a storefront tenant.
- Legal entity verification, licences, insurance and regulated-service checks.
- Payment capture, deposits, refunds, provider payouts, commission and settlement.
- Tax calculation and jurisdiction-specific invoicing.
- Spatial/radius coverage and map-based availability.
- Automated recurring billing.
- Cross-provider bookings or marketplace-wide staff/resource pools.
- Mixed product/service checkout.
- Third-party product seller stores and `store_product_listings`.

These are not assumed capabilities of the first service implementation.

## 12. Implementation sequence and gates

### Phase 1A — provider foundation
1. Confirm provider profile fields and public/private disclosure.
2. Extend category participation with request/review/suspension state.
3. Define provider status gates and public discovery eligibility.
4. Specify provider admin authorization tests using existing `admins.store_id`.
5. Confirm whether service locations are needed at initial launch.

### Phase 1B — service catalogue
1. Add provider service definitions and provider-scoped slugs.
2. Add service media and pricing.
3. Add category/subcategory integrity and approved participation checks.
4. Add service lifecycle and moderation.
5. Add service attribute integration only after the shared attribute scope/type correction is designed.

### Phase 1C — delivery configuration
1. Add provider locations and service coverage.
2. Add service people/resources and tenant-safe assignments.
3. Add weekly availability rules, timezone semantics and dated exceptions.
4. Define publication-readiness checks without creating bookable slots or reserving capacity.
5. Keep booking transactions, capacity locks and customer operations in Phase 1D.

### Phase 1D — service operations
1. Implement distinct appointment/experience bookings and on-demand/consultation requests.
2. Add immutable, versioned quotations and project/milestone workflows.
3. Add recurring agreements and bounded, idempotent occurrence generation.
4. Enforce booking capacity transactionally with deterministic locking, expiring holds and idempotent commands.
5. Add append-only workflow events, customer privacy controls and transactional notification outbox.

### Phase 1E — implementation-readiness audit
1. Reconcile Phases 1A–1D against the current repository and deployed schema.
2. Verify migration history, live constraints/indexes, RLS, grants, runtime roles, auth/session helpers, media and audit infrastructure.
3. Record known repository defects and compatibility risks, including legacy-product-dependent provider discovery.
4. Approve the first narrow implementation slice and its authorization, privacy, migration and test contracts.
5. Keep migration drafting and application blocked until live evidence and owner decisions are complete.

The Phase 1E audit is specified in `docs/architecture/PROVIDER_IMPLEMENTATION_READINESS_PHASE_1E.md`. It does not implement APIs or interfaces. API, discovery and interface work follows the approved migration slices. No SQL migration should be written until the live evidence package is reconciled and the Phase 1A migration sequence is approved.

## 13. Acceptance criteria

The model is ready for migration design when:

- Existing `stores` IDs and `admins.store_id` semantics are preserved.
- Provider profile data is separate from tenant administration fields.
- A provider can be discovered with services and no legacy product rows.
- Provider category participation is reviewable and does not imply product-selling rights.
- Every service belongs to exactly one provider storefront.
- Service category/subcategory membership is database-enforced.
- Service pricing and accepted quotes preserve currency and immutable snapshots.
- Locations can be public or private without leaking private addresses.
- Service people/resources cannot be assigned across provider tenants.
- Availability and booking capacity are enforced transactionally.
- Bookings, requests, quotes, projects and recurring instances have distinct lifecycles.
- Historical service records remain intact when a provider/service is suspended or retired.
- Public and provider-admin APIs enforce the intended data boundaries.
- No current provider service workflow depends on `public.products` or `store_product_listings`.

## 14. Related implementation references

- `docs/architecture/MARKETPLACE_PRODUCT_AND_SERVICE_ARCHITECTURE.md`
- `docs/architecture/PROVIDER_FOUNDATION_PHASE_1A.md` (provider profile, category review, authorization and discovery gates)
- `docs/architecture/PROVIDER_SERVICE_CATALOGUE_PHASE_1B.md` (provider-owned service definitions, taxonomy, delivery models, pricing and media)
- `docs/architecture/PROVIDER_DELIVERY_CONFIGURATION_PHASE_1C.md` (provider locations, service coverage, people/resources, assignments, weekly availability and exceptions)
- `docs/architecture/PROVIDER_SERVICE_OPERATIONS_PHASE_1D.md` (bookings, requests, immutable quotes, projects, recurring agreements, concurrency, audit and notifications)
- `docs/architecture/PROVIDER_IMPLEMENTATION_READINESS_PHASE_1E.md` (cross-phase readiness audit, live database evidence requirements, migration gates and first implementation slice)
- `src/domain/marketplace/types.ts`
- `src/shared/products/productCore.types.ts`
- `netlify/functions/marketplace-businesses.mjs`
- `database/migrations/20261127_007_simatu_platform_services_foundation.sql` (internal platform services only)
- `database/migrations/20261127_006_store_product_listings_foundation.sql` (deferred future seller-store capability)
