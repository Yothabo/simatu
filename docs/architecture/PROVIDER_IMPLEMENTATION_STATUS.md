# Provider and Service Implementation Status

**Implementation branch:** `codex/simatu-work`  
**Status date:** 2026-12-03  
**Database execution:** Not applied by this implementation; migrations are for owner-run local execution.

This document records implemented code separately from the broader proposed architecture in `PROVIDER_AND_SERVICE_DATA_MODEL.md`.

## Implemented foundation

### Provider identity and profile

Migration: `database/migrations/20261203_007_provider_profile_and_category_participation.sql`

- Existing `public.stores` remains the provider tenant identity.
- Adds one-to-one `public.store_provider_profiles`.
- Seeds draft profiles for existing stores without changing store IDs or names.
- Adds profile states: draft, pending_review, published, suspended and retired.
- Provider admins can read/update only their assigned provider profile through the authenticated API.
- Editing a published profile returns it to pending review.
- Provider admins can submit completed draft profiles.
- Super admins can review, publish, return to draft, suspend and retire profiles.
- Public contact details are exposed only when `public_contact_enabled` is true in the public service discovery projection.

### Provider category participation

Migration: `database/migrations/20261203_007_provider_profile_and_category_participation.sql`

- Extends `store_marketplace_categories` with requested, approved, rejected and suspended states.
- Existing platform-assigned category rows are preserved and marked approved.
- Provider admins can request only active, published, general-audience categories.
- Super admins control review decisions.
- Category approval grants permission to offer services in that category; it does not grant product-selling rights.

### Provider service catalogue

Migrations: `database/migrations/20261203_008_provider_service_catalogue_foundation.sql` `database/migrations/20261203_009_provider_delivery_configuration.sql` and `database/migrations/20261203_010_provider_service_availability.sql`

- Adds `provider_services`, `provider_service_prices` and `provider_service_media`.
- Services have provider ownership, category/subcategory, delivery model/mode, duration, buffers, lead time, booking window and capacity fields.
- Service prices use integer minor currency units and explicit three-letter currency codes.
- Quote-required and free pricing are explicit types.
- Service media references are separate from service definitions.
- Provider locations support public/private address disclosure, with private addresses excluded from public service discovery.
- Service coverage is stored as searchable country, administrative-area, locality, postal-code or specific-location records; radius-based coverage remains deferred.
- Provider deliverers and capacity resources are separate from dashboard administrators and auth identities.
- Service-to-person/resource assignments use composite foreign keys to enforce same-provider ownership.
- Weekly availability rules store local times with validated IANA timezones, weekday and effective-date bounds; overnight windows must be split explicitly.
- Dated availability exceptions use absolute timestamps, explicit closed/extra-hours/capacity-override types and non-overlapping intervals.
- Database triggers serialize scheduling configuration changes against the service row and reject overlapping rules/exceptions or unassigned delivery scopes.
- Database triggers enforce active provider ownership, approved category participation, published taxonomy, immutable store ownership and provider-profile publication before service submission/publication.
- Published services require an active price.

## Implemented provider admin UI

- Provider administrators now see a Services workspace instead of physical Products.
- The provider workspace can edit and submit the provider profile for moderation.
- It can request marketplace category participation and distinguish approved/pending/restricted states.
- It can create priced draft services and submit them for platform review.
- Each service has a delivery setup panel for private/public provider locations, coverage areas, deliverers, capacity resources, assignments, weekly availability rules and HTTPS media references.
- Provider admins no longer load legacy physical-product orders or see product inventory/order navigation. Platform admins retain the central product and legacy administration surfaces while the migration is completed.

## Implemented server endpoints

- `/.netlify/functions/provider-profile` — provider profile read/update/submit.
- `/.netlify/functions/admin-provider-profile-reviews` — platform profile review queue and decisions.
- `/.netlify/functions/provider-category-participation` — provider category participation read/request.
- `/.netlify/functions/admin-provider-category-reviews` — platform category review queue and decisions.
- `/.netlify/functions/provider-services` — tenant-scoped service list/create/edit/submit.
- `/.netlify/functions/provider-service-prices` — draft service price management.
- `/.netlify/functions/provider-service-media` — draft service media reference management.
- `/.netlify/functions/provider-delivery-config` — tenant-scoped location, coverage, deliverer, resource and service-assignment management.
- `/.netlify/functions/provider-service-availability` — provider-scoped weekly rules and dated availability exceptions.
- `/.netlify/functions/admin-provider-service-reviews` — platform service review queue and decisions.
- `/.netlify/functions/provider-discovery` — public discovery projection containing only published services from active, published providers with approved category participation and eligible general-audience taxonomy.

All administrative endpoints use server-side `requireAdmin` authorization and private no-store responses. Public discovery uses an explicit allowlisted projection; it does not query legacy store products or marketplace product tables.

## Not implemented yet

- Weekly availability schedules and dated exceptions.
- Service-specific attribute definitions and values.
- Availability schedules and exceptions.
- Booking holds, bookings, requests, quotations, projects and recurring engagements.
- Customer identity and private customer contact/address storage for service engagements.
- Provider admin UI for profiles, category requests, services, prices and media.
- Public provider/service detail pages and integration into the discovery UI.
- Service payments, refunds and provider settlements.
- Live database migration execution and full build/unit/E2E verification.

## Domain boundaries

- `marketplace_products` remains the central Simatu-owned physical product catalogue.
- `provider_services` is the provider-owned service catalogue.
- Product orders and service engagements remain separate transaction domains.
- No legacy product or order data is deleted by these migrations.
- The deferred `store_product_listings` capability is not used.
