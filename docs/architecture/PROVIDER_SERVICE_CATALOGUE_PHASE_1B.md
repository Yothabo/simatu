# Phase 1B — Provider Service Catalogue Specification

**Status:** Design specification — owner review required before SQL implementation  
**Branch:** `codex/simatu-work`  
**Depends on:** `docs/architecture/PROVIDER_FOUNDATION_PHASE_1A.md`  
**Parent:** `docs/architecture/PROVIDER_AND_SERVICE_DATA_MODEL.md`  
**Scope:** Provider-owned service definitions, taxonomy integrity, delivery models, pricing, media, publication workflow and service API contracts.

## 1. Objective and boundaries

Phase 1B defines the catalogue of services that a provider offers. It does not implement availability, capacity reservations, bookings, customer requests, quotations, projects, recurring agreements, payments or payouts. Those belong to later phases.

The ownership rules are fixed:

- Every provider service belongs to exactly one existing `stores.id`.
- Provider services are not rows in `products` or `marketplace_products`.
- A service is a reusable offering definition, not a customer booking or service delivery record.
- Simatu's `marketplace_categories` and `marketplace_subcategories` remain the platform taxonomy.
- A provider can create services only in categories for which its `store_marketplace_categories` participation is approved.
- The service catalogue is provider-owned; Simatu controls moderation and public discovery eligibility.
- `simatu_platform_services` remains the separate catalogue of services Simatu sells to providers. It must not be reused.
- `store_product_listings` and third-party product sellers remain out of scope.

This is a design specification. No migration, endpoint, frontend or live database change is included.

## 2. Prerequisite gate from Phase 1A

Phase 1B relies on the Phase 1A contracts for:

1. `store_provider_profiles` and its publication lifecycle.
2. Reviewed category participation states.
3. Active provider/admin tenant authorization.
4. Platform moderation authority and immutable moderation audit.
5. Public provider discovery eligibility.

The Phase 1B migration must not be applied until Phase 1A decisions are approved and its live schema/grants/RLS/migration-path audit is complete. In particular, do not assume `participation_status` exists on the live category join table merely because it is specified in Phase 1A.

## 3. Service definition: `provider_services`

### 3.1 Proposed fields

| Field | Proposed type / rule | Purpose |
|---|---|---|
| `id` | UUID PK | Stable service identity |
| `store_id` | UUID NOT NULL, FK `stores(id)` ON DELETE RESTRICT | Owning provider tenant |
| `name` | TEXT NOT NULL, trimmed 2–160 characters | Customer-facing service name |
| `slug` | TEXT NOT NULL, provider-scoped unique | Stable provider service URL segment |
| `summary` | TEXT nullable, bounded | Search/card description |
| `description` | TEXT nullable | Full service details and inclusions |
| `marketplace_category_id` | UUID NOT NULL | Primary platform taxonomy category |
| `marketplace_subcategory_id` | UUID nullable | Optional child classification |
| `delivery_model` | Controlled enum/check | How the service is engaged/delivered |
| `delivery_mode` | Controlled enum/check | Where/how delivery occurs |
| `duration_minutes` | INTEGER nullable, positive | Default duration for time-based services |
| `buffer_before_minutes` | INTEGER NOT NULL DEFAULT 0, non-negative | Future capacity scheduling buffer |
| `buffer_after_minutes` | INTEGER NOT NULL DEFAULT 0, non-negative | Future capacity scheduling buffer |
| `lead_time_minutes` | INTEGER NOT NULL DEFAULT 0, non-negative | Minimum notice before a booking/request |
| `booking_window_days` | INTEGER nullable, positive | Maximum advance booking horizon, for schedulable services |
| `requires_approval` | BOOLEAN NOT NULL DEFAULT true | Whether provider confirmation is required in the later booking workflow |
| `minimum_participants` | INTEGER nullable, positive | Group/experience lower bound |
| `maximum_participants` | INTEGER nullable, positive | Group/experience upper bound |
| `status` | Controlled enum/check, default `draft` | Moderated publication lifecycle |
| `created_at`, `updated_at` | TIMESTAMPTZ | Database-managed timestamps |

Use a unique constraint on `(store_id, slug)`. Service identity and `store_id` are immutable after creation; provider transfer is a separate future workflow. Use a composite unique key such as `(store_id, id)` to support tenant-safe references in later operational tables.

Do not store a single price directly on `provider_services`. Do not store availability, booking slots, customer details, inventory, payment state or fulfilment state on the service definition.

### 3.2 Service lifecycle

The allowed states are:

- `draft`: editable by the owning provider; not public.
- `pending_review`: submitted for platform moderation; provider cannot bypass moderation by setting status directly.
- `published`: publicly discoverable through the provider and marketplace surfaces when all provider/category gates pass.
- `suspended`: hidden from public discovery by platform moderation.
- `retired`: no longer offered; terminal for normal provider editing. Existing operational history remains intact.

Transitions:

- `draft → pending_review`: provider submits.
- `pending_review → published`: authorized platform moderator approves.
- `pending_review → draft`: moderator returns for changes, with a private reason.
- `published → pending_review`: substantive edits require re-review; the previously published version is no longer publicly served while review is pending.
- `published → suspended`: moderator suspends.
- `suspended → pending_review`: provider submits corrections; approval is required again.
- `published → retired`: controlled provider withdrawal or moderator action.
- `draft → retired`: provider may discard a draft through a controlled operation.

No direct client update of `status`. Enforce transitions in server-side commands/transactions and record immutable audit events. Do not hard-delete a service once referenced by a booking, request, quote, project or recurring agreement.

### 3.3 Publication eligibility

A service is publicly eligible only when all conditions are true:

1. Its provider store is active.
2. The provider profile is published.
3. The provider's category participation for the service's primary category is approved.
4. The platform category is active, published and permitted for general discovery.
5. The service status is `published`.
6. The service's optional subcategory is active, published and belongs to the selected parent category.
7. No provider, profile, category participation or service suspension/retirement gate applies.

A service status of `published` is the single source of truth for ordinary public visibility on both the provider storefront and marketplace discovery. Do not add separate `marketplace_visible` and `storefront_visible` booleans in this phase; they would create contradictory states. If private/unlisted services or channel-specific visibility become a real requirement, introduce an explicit visibility policy in a later reviewed change.

## 4. Delivery model and delivery mode

These are different dimensions and must not be conflated.

### 4.1 Delivery model — customer engagement/workflow

| Value | Meaning | Typical use |
|---|---|---|
| `appointment` | Customer selects a scheduled time | Haircut, consultation session, treatment |
| `on_demand` | Customer requests a service when needed | Plumbing call-out, cleaning request |
| `consultation` | Customer requests an assessment/advice session; may lead to quote | Travel planning, professional advice |
| `project` | Defined scope delivered over a period/milestones | Renovation, design project |
| `recurring` | Repeated service under an agreement | Regular cleaning, maintenance |
| `experience` | Time-bound activity/session with participant capacity | Guided tour, class, hosted experience |

The model selects the later operational workflow; it does not itself create bookings or recurring agreements. A travel agent may publish a consultation service and separately publish an experience/tour service. A guest house may publish appointment-like or experience-like accommodation products only after the accommodation-specific reservation model is designed; do not force overnight stays into a simple appointment slot.

### 4.2 Delivery mode — fulfilment location/channel

Allowed values:

- `at_provider`: customer attends the provider's premises.
- `at_customer`: provider travels to the customer's location.
- `remote`: delivered online or remotely.
- `venue`: delivered at a separate event/experience venue.
- `hybrid`: the customer can choose from more than one supported mode.

Do not use a single free-text location field on the service. Provider locations and service coverage belong to the later delivery-configuration phase. For this catalogue phase, the service records the supported mode; detailed addresses, service areas and per-service location assignments are deferred.

### 4.3 Conditional validation

- `appointment`, `consultation` and `experience` require a positive `duration_minutes` for the initial schedulable implementation.
- `on_demand`, `project` and `recurring` may omit duration.
- `minimum_participants` and `maximum_participants` are primarily for `experience`; when both exist, maximum must be greater than or equal to minimum.
- Capacity per time slot belongs to the later availability/booking model, not this service table.
- `booking_window_days` and lead time are configuration hints only until transactional booking enforcement exists.
- `hybrid` is allowed only when the later service-location configuration defines the actual available modes. Do not infer service addresses from provider profile text.

## 5. Taxonomy and tenant integrity

Reuse the platform-owned taxonomy. Do not create provider-owned service categories or subcategories.

Required integrity:

- `marketplace_category_id` references `marketplace_categories(id)`.
- When `marketplace_subcategory_id` is not null, the pair `(marketplace_subcategory_id, marketplace_category_id)` must reference the matching parent/subcategory relationship.
- Preserve the taxonomy's stable UUIDs and slugs; service records should not duplicate category names as authoritative values.
- A provider must have an approved `store_marketplace_categories` relationship for the service's parent category before service submission/publication.
- Category and subcategory must be active and published at publication time and every public read.
- A category becoming inactive, unpublished, restricted or unapproved must immediately make affected services undiscoverable, even if their stored status remains `published`.
- The provider may assign one primary category to the service. Secondary category placement is deferred; do not create multiple category joins for one service in this phase.
- A null subcategory is valid because some existing platform categories have no curated subcategory nodes. Do not invent placeholder subcategories to satisfy a foreign key.

Database constraints can enforce category/subcategory parent consistency and same-tenant ownership. Cross-table lifecycle checks (approved participation, active/published category, current provider state) must also be enforced by trusted server-side submission/publication transactions and repeated in public read queries. Do not pretend a simple FK guarantees publication eligibility.

## 6. Service pricing: `provider_service_prices`

Pricing is separate from the service identity because a service may have packages or multiple price choices and prices may change over time.

### 6.1 Proposed fields

| Field | Contract |
|---|---|
| `id` | UUID primary key |
| `store_id` | Provider tenant UUID; retained for tenant-safe composite FK |
| `service_id` | Service UUID; composite FK to `provider_services(store_id,id)` |
| `label` | Optional customer-facing price/package label |
| `description` | Optional explanation of inclusions |
| `price_type` | `fixed`, `starting_at`, `hourly`, `per_person`, `package`, `recurring`, `quote_required`, `free` |
| `amount_minor` | BIGINT nullable, non-negative integer in currency minor units |
| `minimum_amount_minor`, `maximum_amount_minor` | Optional non-negative bounds; maximum cannot be below minimum |
| `currency_code` | CHAR(3) ISO 4217 currency; required for monetary price types |
| `billing_unit` | Optional controlled value such as `session`, `hour`, `person`, `visit`, `project`, `month`, `night`, `package` |
| `is_primary` | Marks the default display price; at most one active primary price per service |
| `is_active` | Allows a price choice to be withdrawn without deleting history |
| `valid_from`, `valid_until` | Optional effective period; end must be after start |
| `created_at`, `updated_at` | Database-managed timestamps |

Use integer minor units only; do not use floating-point currency. Currency is explicit per price row—do not assume ZAR or silently convert currencies. The UI may default a new provider's currency based on an explicitly configured provider setting in a later step, but the persisted price must always carry its currency.

### 6.2 Price-type rules

- `fixed`, `starting_at`, `hourly`, `per_person`, `package`, `recurring`: require a non-negative `amount_minor` and valid currency.
- `quote_required`: `amount_minor` is null; the customer must request a quote or assessment.
- `free`: `amount_minor` is exactly zero; currency may be omitted only if the final schema models it as nullable for free prices. Prefer a nullable currency only for `free` and require it for every monetary type.
- If both minimum and maximum bounds are supplied, minimum must be less than or equal to maximum.
- `starting_at` may use a minimum amount but must not be presented as a guaranteed final total.
- `hourly`, `per_person`, `recurring` and `package` must have a meaningful `billing_unit`; do not infer the unit from the label.
- A service may have multiple active price rows (for example, standard and premium packages) but at most one active primary price.
- A service can be published with `quote_required` as its primary price; it must not be published with no active price configuration.
- When prices change, deactivate/expire the old price and create a new row. Do not overwrite a price that may later be referenced by an accepted quote or booking. Operational phases must snapshot the accepted amount, currency, billing unit, label and relevant terms.

The exact treatment of free-service currency and whether multiple price options are needed at initial launch should be confirmed before SQL drafting. The preferred design supports multiple options from day one while keeping the first UI to a single primary price unless the provider explicitly adds packages.

### 6.3 No payment implications

A price record is catalogue information only. It does not authorize a charge, establish tax treatment, collect a deposit or represent a provider payout. Payment, tax, refunds and settlement are later operational domains.

## 7. Service media: `provider_service_media`

A service can have multiple media items with stable ordering and alt text.

Proposed fields:
- `id`, `store_id`, `service_id`;
- validated media asset reference (or storage bucket/object key if the existing media system exposes no stable asset table);
- `media_type` (initially image only);
- `alt_text` required for meaningful images;
- `sort_order` non-negative;
- `is_primary`;
- `created_at`.

Rules:

- Media belongs to the same provider and service, enforced by a composite tenant FK.
- Only approved/validated assets can be attached; do not accept arbitrary remote URLs as trusted media.
- Public APIs return a resolved safe media URL only for published service media.
- Provider uploads must use an authorized storage path scoped to the provider; do not trust client-supplied object paths.
- One primary active image per service; use a partial unique index if the selected database supports the intended predicate.
- Do not add a foreign key to an assumed media table. Inspect existing storage/media architecture and object ownership rules before choosing the final asset reference.
- Video, document attachments and galleries beyond image media are deferred.

## 8. Attributes and structured service details

Do not attach the current `product_attribute_definitions` / `product_attribute_values` tables to services as-is.

Repository review shows those tables are explicitly product-oriented: definitions reference `products` and the marketplace product scope references `marketplace_products`. The current attribute type constraint uses `select`, while the TypeScript domain contract uses `single_select`; the marketplace-scope migration also needs a constraint audit because the original scope check and the later owner check may not both accept `marketplace`.

For the initial service catalogue:
- Keep universal service facts in explicit typed columns (delivery model/mode, duration, participant bounds, lead time).
- Keep pricing in `provider_service_prices`.
- Keep category/subcategory in platform taxonomy FKs.
- Do not put arbitrary unvalidated service metadata into JSONB and treat it as searchable or authoritative.
- Defer configurable service attributes until a separate cross-domain attribute-engine design supports product, service and provider scopes with consistent type semantics, validation and tenant ownership.

## 9. API and authorization contract

Proposed server-side commands/endpoints (names are illustrative; confirm existing route conventions before implementation):

| Operation | Provider admin | Platform moderator | Public |
|---|---|---|---|
| List own services | Own tenant only | Explicit target provider | Published only |
| Create service draft | Yes, own tenant | Optional support workflow, audited | No |
| Edit draft | Yes, own tenant | Explicit moderation/support permission | No |
| Submit for review | Yes, own tenant | No implicit bypass | No |
| Approve/return/suspend | No | Yes, explicit moderation check | No |
| Publish | Only through approved transition | Through moderation command | No |
| Retire | Own tenant, controlled command | Yes, audited | No |
| Read service details | Own tenant including drafts | Explicit target provider | Published eligible only |
| Manage price/media | Own tenant | Explicit support permission | No |

Security rules:

- Resolve provider `store_id` from `requireAdmin`'s authenticated admin row. Never accept it from request JSON as authority.
- For platform actions, verify `role === 'super_admin'` and active state explicitly. Do not rely on a URL's `storefront` parameter or `canAccessStore` alone.
- Every read/update/delete query must scope by `store_id`; every child write must prove that the service belongs to that tenant.
- Use transactions for service + price + media writes when the operation must be atomic.
- Reject attempts to change `store_id`, service ID, or status through generic PATCH payloads.
- Use allowlisted input schemas and public response projections. Never return moderation notes, private provider contact data, storage object paths, admin identifiers or unpublished content publicly.
- RLS enabled and browser roles revoked by default, consistent with the existing trusted-server pattern, until a reviewed public-read policy is intentionally introduced.
- Public service detail endpoints must re-check all provider/category/service eligibility gates on every query.

## 10. Audit requirements

Service lifecycle events are append-only and include actor, provider, service, prior/new state, timestamp and private moderation reason where relevant.

Required event types:
- `provider.service_created`
- `provider.service_updated`
- `provider.service_submitted`
- `provider.service_approved`
- `provider.service_returned`
- `provider.service_suspended`
- `provider.service_retired`
- `provider.service_price_added`
- `provider.service_price_deactivated`
- `provider.service_media_added`
- `provider.service_media_removed`

Use the Phase 1A moderation audit decision. Do not assume the existing `admin_activity_log` can accept these entity types without verifying and deliberately extending its deployed schema/constraints. Price and media changes should be auditable without storing sensitive file contents or credentials.

## 11. Indexing and integrity requirements

The eventual migration design should consider:

- Unique `(store_id, slug)`.
- Index `(store_id, status, updated_at DESC)` for provider admin catalogue.
- Index `(marketplace_category_id, status)` and `(marketplace_subcategory_id, status)` for discovery.
- Composite unique `(store_id, id)` for tenant-safe child FKs.
- Composite FK for `(marketplace_subcategory_id, marketplace_category_id)`.
- Composite tenant FK from prices/media to `provider_services(store_id,id)`.
- Partial unique index for one active primary price per service.
- Partial unique index for one active primary media item per service.
- Check constraints for enum values, positive duration/participant bounds, non-negative buffers/lead time and valid price ranges.
- Index predicates and query plans must be validated against the actual PostgreSQL version and live data before rollout.

## 12. Explicitly deferred to later phases

- Provider locations, service coverage, service people and resources.
- Weekly availability, exceptions, capacity locking and booking windows enforcement.
- Appointment/experience bookings, on-demand/consultation requests and quotes.
- Projects, milestones and recurring agreements/occurrences.
- Accommodation-specific overnight inventory, check-in/check-out rules, room/unit inventory, seasonal rates and reservation policies.
- Travel itinerary, passenger, departure, seat and package inventory.
- Payment capture, deposits, refunds, taxes, payouts and settlement.
- Customer accounts, messaging and notifications.
- Configurable service attribute engine.
- Video/document media and advanced media moderation.
- Cross-provider bundles and mixed product/service checkout.
- Third-party product seller stores/listings.

Accommodation and travel are important provider use cases but need domain-specific booking models. Do not model a guest-house room as a generic appointment or a travel departure as a generic service slot merely to make the first service table appear universal.

## 13. Phase 1B acceptance criteria

Before migration drafting:

- [ ] Phase 1A provider profile, category approval and authorization contracts are approved.
- [ ] Service identity, ownership and slug rules are approved.
- [ ] Delivery model and delivery mode enums are approved.
- [ ] Service lifecycle and re-review behavior are approved.
- [ ] Category/subcategory integrity and provider participation checks are approved.
- [ ] Pricing types, currency rules, packages and primary price semantics are approved.
- [ ] Service media storage/asset reference is confirmed from the existing implementation.
- [ ] Product attribute engine is explicitly excluded pending cross-domain redesign.
- [ ] Audit event destination is confirmed.
- [ ] Live schema, grants, RLS, constraints, indexes and migration deployment path are re-read.
- [ ] API route conventions and authorization test plan are confirmed.

## 14. Next phase

Phase 1C should define provider locations, coverage, service people/resources and availability configuration. It must not implement booking transactions until capacity and concurrency rules are designed. Booking and request lifecycles remain Phase 1D.
