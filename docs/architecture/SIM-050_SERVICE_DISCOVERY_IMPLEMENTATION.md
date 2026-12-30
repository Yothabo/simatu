# SIM-050 — Service taxonomy and Moodboard discovery implementation

**Branch:** `codex/simatu-work`  
**Task:** SIM-050  
**Status:** Source implementation verified on `codex/simatu-work`; migration not applied to Supabase.

## Canonical taxonomy

The client manifest and database migration now define the approved 18 service categories and matching 173 subcategories. All categories use the shared `provider_services`, provider profile, price, media and availability model. African & Traditional includes traditional tailoring, made-to-measure traditional-wear manufacturing, craft commissions, handiwork and handyman services. Home & Property separately includes handyman callouts. Technology & Digital includes website design and web development.

Commissioned making, fitting, repair and alteration are service engagements. Ready-made goods, packaged products, inventory, product cards, cart and checkout are not part of this discovery taxonomy.

## Database migration

Apply `database/migrations/20261230_001_service_provider_taxonomy_and_capabilities.sql` only through a separately authorised migration execution. It creates additive canonical service taxonomy tables and adds nullable canonical category/subcategory slugs plus a per-service negotiation switch to `provider_services`.

Each category and subcategory has independent persisted controls for:
- discovery visibility;
- provider onboarding;
- service publishing;
- booking/request acceptance;
- waitlist;
- negotiation.

The migration is idempotent for seeded slugs and does not delete or rewrite legacy category rows, provider records, bookings, stores, product tables or historical data. Existing provider services are deliberately not auto-mapped from mixed legacy taxonomy. They remain discoverable only after an administrator assigns a valid canonical service category and, where relevant, subcategory. This avoids guessing at the meaning of legacy product-oriented categories.

Provider service creation checks the category and subcategory onboarding switches inside the write transaction; providers may separately opt a service into negotiation, but the database trigger accepts that only when both applicable taxonomy negotiation switches are enabled. Service submission checks the publishing switches. A database trigger independently enforces the publication rules and prevents new service-booking rows unless the service is published and both applicable booking-request switches are enabled. Existing booking status transitions remain available so providers can complete or resolve bookings already accepted.

The migration keeps the existing legacy category foreign keys intact for now. The canonical service slugs are additive references; broader tenant and booking ownership migration remains outside SIM-050.

## Public API contracts

### Discovery tiles

`GET /api/marketplace-discovery-tiles` now reads only `service_taxonomy_categories` with `discovery_visible = true`, returns the visible canonical subcategory slugs for each category, and resolves category media through the existing marketplace media asset table. It no longer queries product-era category or tile tables. The public Moodboard fails closed on taxonomy fetch errors and filters both category and subcategory tiles against the server-controlled visibility switches. The local canonical manifest supplies image fallbacks only; it does not override server visibility.

### Provider discovery

`GET /api/provider-discovery` supports bounded optional filters and excludes `test-*` provider service fixtures unless the explicit non-production test-fixture gate is enabled. Provider service creation now requires a canonical service category slug and accepts an optional canonical subcategory slug; the existing provider participation approval classification remains a separate transitional eligibility record and is not used as the public service classification.

It supports these bounded optional filters:
- `serviceId`, `categorySlug`, `subcategorySlug`;
- `deliveryMode`;
- `requestedAt`, `windowEnd`;
- paired `latitude` and `longitude`, with optional `radiusKm`;
- bounded text query and result limit.

The query enforces published provider/service state, approved legacy provider participation, active pricing, and category/subcategory discovery and publishing switches. It returns the booking-request, waitlist and negotiation capabilities as explicit service facts; the database write trigger enforces booking-request eligibility. The response omits provider/client contact details, private availability reasons, provider negotiation floors, client budget ceilings and internal moderation fields.

The current schema cannot authoritatively calculate a live suitable slot or provider distance. Accordingly, the response never invents a slot or distance: `soonest_suitable_slot` and `distance_km` remain null, and location matching is explicitly reported as not calculated. A configured weekly schedule is labelled `schedule_configured_unverified`, not available. Ordering first separates services with a configured schedule from those without one, then applies deterministic daily rotation. True availability-first, soonest-slot and proximity ordering remain open until authoritative capacity, booking-conflict and provider-geolocation projections are implemented.

No rating source is currently available in the audited provider schema. The response therefore reports a null average and zero rating count rather than inventing ratings. Provider experience is disclosed using whether completed non-test bookings exist; test bookings are excluded.

### Admin taxonomy controls

The existing Super Admin endpoint exposes:
- `GET /api/admin-marketplace-taxonomy?serviceTaxonomy=1` for canonical category and subcategory records;
- `PATCH /api/admin-marketplace-taxonomy` with `type: "service_category"` or `"service_subcategory"`, a canonical `slug`, and one or more boolean capability fields.

Only the six allowlisted switches can be changed through this path. Existing legacy taxonomy CRUD remains separate.

## Moodboard

The static Moodboard manifest now contains 18 category tiles and 46 curated subcategory entry tiles in an 8×8 layout, with distinct deterministic image URLs. The full taxonomy contains 173 subcategories; the tile manifest is a compact category/subcategory entry surface, not an exhaustive rendering of every subcategory. Category pages request provider services and render provider/service name, service description, price, delivery mode, schedule-confirmation status and transparent experience/rating availability facts. Empty and error states are explicit. No product catalogue, goods card, shopping cart or checkout flow is reintroduced.

## Verification and operational boundary

Unit coverage checks the 18-category order, 173 canonical subcategories, parity between both SQL seed manifests, valid PL/pgSQL dollar delimiters, commissioned-work taxonomy, unique 64-tile manifest, idempotent migration seeds and Moodboard provider-discovery empty state.

The migration has **not** been applied to the hosted Supabase project. No hosted writes, data changes, secret changes, production/Beta activity or deployment are part of this implementation.
