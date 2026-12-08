# Phase 1C — Provider Delivery Configuration Specification

**Status:** Design specification — owner review required before SQL drafting  
**Branch:** `codex/simatu-work`  
**Parent:** `docs/architecture/PROVIDER_AND_SERVICE_DATA_MODEL.md`  
**Dependencies:** Phase 1A provider foundation and Phase 1B service catalogue  
**Scope:** Provider operating locations, service coverage, delivery people/resources, assignments and recurring availability configuration.

## 1. Objective and boundaries

Phase 1C defines the operational configuration that makes a published provider service deliverable: where it can be delivered, which areas it serves, which people or physical resources may deliver it, and the provider's normal working schedule.

This phase is configuration, not transaction execution. It does **not** create bookable slots, accept bookings, reserve capacity, take payments or manage customer requests. Those require the later service-operations phase and transactional concurrency design.

The governing ownership rules remain:

- `stores.id` is the provider tenant root.
- Every location, coverage rule, service person, resource, assignment and availability rule belongs to exactly one provider tenant.
- `provider_services` and its Phase 1B price/media records remain provider-owned.
- Product catalogue, product inventory and product checkout remain Simatu-owned and separate.
- Provider personnel are not automatically dashboard users or admins.
- No Phase 1C record grants a provider permission to publish or moderate itself.

### 1.1 Included

1. Provider operating locations with explicit address-disclosure controls.
2. Service delivery location and geographic coverage configuration.
3. Provider service people and physical/capacity resources.
4. Service-to-person, service-to-resource and service-to-location assignments.
5. Weekly recurring availability rules and dated exceptions.
6. Timezone, effective-date, break and buffer semantics.
7. Tenant-safe constraints, access boundaries, audit requirements and API contracts.

### 1.2 Explicitly excluded

- Booking, reservation, appointment or departure creation.
- Slot generation as a persisted inventory of bookable times.
- Capacity holds, booking conflict checks, locks or concurrency enforcement.
- Customer requests, quotes, projects, recurring agreements and notifications.
- Accommodation room/unit inventory, check-in/check-out, nightly rates and reservations.
- Travel departures, passenger/seat inventory, itinerary/package reservations.
- Geospatial radius search, routing or automated geocoding.
- Staff authentication, multi-user membership and individual login permissions.
- Payroll, commissions, payments, deposits, refunds, taxes or payouts.
- Cross-provider/shared resources and cross-provider scheduling.

## 2. Delivery configuration model

The configuration hierarchy is:

```text
Provider store
  ├── Operating locations
  ├── Service coverage areas
  ├── Service people
  ├── Service resources
  └── Provider services
        ├── Location eligibility / assignments
        ├── Person assignments
        ├── Resource assignments
        ├── Weekly availability rules
        └── Dated availability exceptions
```

A provider may be mobile, remote, venue-based or operate from one or more fixed premises. A service can be delivered in more than one mode only when the service's Phase 1B `delivery_mode` explicitly allows it. Delivery configuration must not silently broaden a service's published delivery promise.

Every child record must be tenant-consistent. Use composite unique keys and composite foreign keys such as `(store_id, id)`; do not rely only on API checks or matching UUIDs supplied by clients.

## 3. Provider operating locations

### 3.1 Proposed `store_service_locations`

One provider can maintain multiple operating locations. A location is a provider-controlled place or operational base, not necessarily a public customer address.

Proposed fields:

| Field | Contract |
|---|---|
| `id` | UUID primary key |
| `store_id` | Required provider FK; immutable |
| `name` | Required provider-facing label, bounded length |
| `location_type` | `business`, `venue`, `service_base`, `remote_contact` |
| `address_line_1`, `address_line_2` | Nullable address components |
| `locality`, `administrative_area`, `postal_code` | Nullable structured locality |
| `country_code` | ISO 3166-1 alpha-2 where an address exists |
| `public_address_mode` | `hidden`, `locality_only`, `full_address` |
| `customer_instructions` | Private operational directions; never public by default |
| `is_active` | Operational enable/disable flag |
| `created_at`, `updated_at` | Database-managed timestamps |

Location rules:

- A fixed public premises may disclose a full address only through an explicit `full_address` choice.
- A home-based or mobile provider should default to `hidden` or `locality_only`; do not expose a private residence by inference.
- `locality_only` must return only approved locality/administrative fields, not address lines or precise coordinates.
- `remote_contact` may have no physical address.
- Customer access instructions are private and must not be part of public provider or service projections.
- Inactive locations remain available to historical records but cannot be selected for new operational configuration.
- Changing or deactivating a location must not rewrite a historical booking snapshot in the later operations phase.

Do not store a single unstructured address string as the only representation. Do not add latitude/longitude in this phase unless the existing geospatial storage, geocoding provenance, precision and disclosure policy have been verified and approved.

### 3.2 Location assignment to services

A service may be:
- available at one or more named provider locations;
- available at a customer location within defined coverage;
- remote;
- available at a designated third-party venue;
- hybrid, where the service explicitly supports more than one mode.

Use a dedicated service-location association (for example, `provider_service_locations`) with `store_id`, `service_id`, `location_id`, active state and optional operational notes.

Constraints:

- The service, provider and location must share the same `store_id`.
- A location cannot be assigned to a service whose delivery mode does not support that location type.
- At least one valid delivery configuration must exist before a service requiring a physical location can be published.
- Removing an assignment must not delete the location or service.
- Public service detail may disclose only location fields allowed by `public_address_mode`.

A service can have no fixed location when its delivery mode is `at_customer` or `remote`, provided its corresponding coverage or remote-delivery configuration is complete.

## 4. Service coverage areas

### 4.1 Purpose

Coverage describes where a provider is willing and able to deliver a service. It is not the same as a public business address and must not expose a provider's private base.

### 4.2 Proposed `provider_service_coverage`

Coverage should be service-specific in this phase, because two services from one provider may have different delivery boundaries.

Proposed fields:

| Field | Contract |
|---|---|
| `id` | UUID primary key |
| `store_id` | Required provider tenant |
| `service_id` | Required service reference |
| `coverage_type` | `country`, `administrative_area`, `locality`, `postal_code` |
| `country_code` | Required ISO country code |
| `administrative_area` | Required for administrative-area/locality coverage as appropriate |
| `locality` | Required for locality coverage |
| `postal_code` | Required for postal-code coverage |
| `is_active` | Coverage enablement |
| `created_at`, `updated_at` | Timestamps |

The final column set should avoid a polymorphic unvalidated blob. Use explicit checks for required fields by `coverage_type`, normalize country codes, trim and normalize locality/postal-code values, and define uniqueness over the normalized scope.

Coverage semantics:

- `at_customer`: one or more active coverage records are required before publication.
- `at_provider`: one or more eligible active service locations are required.
- `remote`: coverage is optional and should represent actual supported jurisdictions where legal/operational restrictions apply; do not imply worldwide availability by default.
- `venue`: an eligible service location or explicitly configured venue is required.
- `hybrid`: each advertised delivery option must have its own valid location or coverage configuration.

Do not interpret a provider's country-level profile address as evidence that it serves every locality in that country.

### 4.3 Deliberate limits

Phase 1C uses structured administrative/locality/postal-code coverage only. It does not implement radius or polygon geometry, route distance, travel-time estimates, geocoding, map drawing or address autocomplete. These require a chosen geographic data source, spatial extension and indexing plan, precision policy, query-cost assessment and privacy review.

If a country has no reliable postal-code system, locality/administrative-area coverage remains usable. Do not make postal code mandatory globally.

## 5. Service people

### 5.1 Proposed `store_service_people`

A service person represents a professional, employee, contractor, guide or other human who can deliver provider services. It is an operational assignment record, not an authentication identity.

Proposed fields:

| Field | Contract |
|---|---|
| `id` | UUID primary key |
| `store_id` | Required provider tenant |
| `display_name` | Required operational name |
| `public_display_name` | Nullable public-facing name; explicit disclosure |
| `bio` | Optional public biography |
| `is_public` | Explicit public directory visibility |
| `is_active` | Operational availability flag |
| `created_at`, `updated_at` | Timestamps |

Do not collect personal phone, email, identity numbers, home addresses, qualifications or sensitive employment records merely to support service scheduling. If later requirements need credentials or regulated qualifications, define a separate restricted compliance record with retention and reviewer access rules.

Rules:

- A service person belongs to one provider tenant.
- Deactivating a person prevents new assignments and new future scheduling but does not erase historical references.
- Public display is opt-in; private operational display names must not leak through public service APIs.
- A person may deliver multiple services within the same provider.
- No service person is automatically an admin or auth user.

### 5.2 Optional admin association

An optional `admin_id` link should not be added in the initial schema unless a concrete use case is approved. If a provider employee also administers the dashboard, that is a separate role relationship governed by the existing `admins` model.

Staff self-service login requires a verified Supabase auth identity mapping, tenant membership model, explicit role grants and revocation semantics. It is not part of Phase 1C.

## 6. Service resources

### 6.1 Proposed `store_service_resources`

A resource represents a provider-controlled non-human delivery constraint, such as a treatment room, chair, vehicle, equipment set, studio, venue or other capacity-bearing asset.

Proposed fields:

| Field | Contract |
|---|---|
| `id` | UUID primary key |
| `store_id` | Required provider tenant |
| `name` | Required provider-facing resource label |
| `resource_type` | Controlled vocabulary or governed type reference |
| `description` | Optional private operational description |
| `capacity` | Positive integer; meaning documented per resource type |
| `is_active` | Operational enablement |
| `created_at`, `updated_at` | Timestamps |

Capacity semantics must be explicit. A room with capacity 1 is exclusive; a vehicle with capacity 8 may support eight participants; a piece of equipment may have capacity 1. Do not assume all resources represent people or can be summed together.

Rules:

- Resource capacity is a configuration ceiling, not a reservation counter.
- Resources are provider-owned and cannot be shared across tenants in this phase.
- Deactivation preserves historical records and prevents future assignment.
- Do not store vehicle registration, asset serial numbers or other sensitive operational data unless an approved requirement and access policy exists.
- A resource's type must be controlled, not arbitrary client text, if it affects scheduling behavior.

## 7. Service assignments

Use explicit association tables rather than arrays of person/resource IDs embedded in `provider_services`.

Proposed association concepts:

- `provider_service_people`: service-to-person assignment, with role (for example lead, assistant, guide), active state and effective dates.
- `provider_service_resources`: service-to-resource assignment, with role, active state and effective dates.
- `provider_service_locations`: service-to-location eligibility and active state.

Each association carries `store_id` and uses composite foreign keys to prove that both sides belong to the same provider. Unique constraints should prevent duplicate active assignment rows for the same service/person, service/resource or service/location.

Assignment rules:

1. Only active people, resources and locations may receive new active assignments.
2. A service must belong to the same provider as each assigned entity.
3. Assignments must not be created for retired services.
4. Effective date ranges must be valid; if end dates are inclusive/exclusive, choose and document one convention consistently.
5. Removing an assignment is a state change or end-date operation, not deletion where operational history may later refer to it.
6. A service may have multiple people/resources, but whether all or any are required is a later booking policy. Phase 1C only records eligibility.
7. Do not interpret an assignment as proof of current availability.

If Phase 1B's service record currently contains `capacity_per_slot`, treat that as a service-level ceiling only. Resource capacity and service participant limits must be reconciled by the later booking engine; no automatic summation or inferred capacity is authorized in this phase.

## 8. Weekly availability configuration

### 8.1 Proposed `service_availability_rules`

Weekly rules describe normal recurring operating windows. They do not create customer-visible slots or reserve capacity.

Proposed fields:

| Field | Contract |
|---|---|
| `id` | UUID primary key |
| `store_id` | Required provider tenant |
| `service_id` | Required service |
| `person_id` | Optional person scope |
| `resource_id` | Optional resource scope |
| `location_id` | Optional location scope |
| `weekday` | Integer 0–6 with one documented weekday convention |
| `start_local_time`, `end_local_time` | Local wall-clock times |
| `timezone` | Required IANA timezone identifier |
| `effective_from`, `effective_until` | Optional date bounds in the rule's local calendar |
| `is_active` | Rule enablement |
| `created_at`, `updated_at` | Timestamps |

The initial weekday convention should be ISO-8601 (Monday=1 through Sunday=7) or PostgreSQL's 0–6 convention, but exactly one must be selected and used consistently by database, API and UI. The migration design must not leave this ambiguous.

Scope rules:

- A rule is service-level, person-level, resource-level or location-level.
- The initial implementation should permit one explicit scope per rule; avoid a row that ambiguously combines unrelated scopes.
- A service-level rule expresses the service's normal hours.
- Person/resource/location rules narrow or extend availability only according to a deterministic later scheduling policy. Until that policy is implemented, expose them as configuration and do not calculate a bookable result.
- Composite FKs must guarantee any optional scoped entity belongs to the same provider and is assigned to the referenced service where required.

### 8.2 Timezone and daylight-saving behavior

- Store an IANA timezone such as `Africa/Johannesburg`, not a fixed UTC offset such as `+02:00`.
- Weekly rules use local wall-clock time in that timezone.
- Dated operational events in later phases use `timestamptz` instants plus a timezone snapshot for display and audit.
- The scheduling engine must explicitly handle daylight-saving gaps and repeated local times in regions that observe DST.
- Do not calculate recurring future availability by adding a fixed 24-hour interval in UTC.
- Invalid or unknown timezone identifiers must be rejected server-side.
- A provider timezone change must not reinterpret historical events.

### 8.3 Rule validation

- Start and end must not be equal.
- The initial implementation should reject overnight rules (`end_local_time <= start_local_time`) and require providers to split them across the applicable local weekdays. This avoids implicit cross-day interpretation.
- Overlapping rules with identical scope should be rejected unless a later policy explicitly defines how they combine.
- Effective date end must not precede effective date start.
- Rules must not reference inactive or unassigned people/resources/locations.
- Service-level buffers from Phase 1B remain service configuration. This phase must not duplicate or silently override them.
- A rule is configuration only; it is not a guarantee that all assigned resources are simultaneously free.

## 9. Dated availability exceptions

### 9.1 Proposed `service_availability_exceptions`

Exceptions express a dated closure or special opening that overrides the weekly baseline. Proposed fields:

- `id`, `store_id`, `service_id`;
- optional single scope: `person_id`, `resource_id` or `location_id`;
- `starts_at`, `ends_at` as `timestamptz`;
- `exception_type`: `closed`, `extra_hours`, `capacity_override`;
- optional positive `capacity_override` only for the matching exception type;
- private `reason`;
- created/updated timestamps and actor reference where the audit contract supports it.

Rules:

- Exception start must be before exception end.
- The scope must belong to the same provider and be eligible for the service.
- `closed` removes the scoped window from normal availability.
- `extra_hours` adds an exceptional operating window but does not itself promise a booking.
- `capacity_override` records a temporary configured ceiling; it does not create a reservation or bypass later concurrency validation.
- Overlapping contradictory exceptions for the same scope must be rejected unless a documented precedence model is approved.
- Exception timestamps are absolute instants. UI input must be interpreted in the provider's timezone and stored with the correct offset.
- Private reasons must never appear in public availability responses.

Do not store a recurring holiday calendar or automatically infer public holidays in this phase. Holiday calendars vary by country, province, provider policy and business type; providers must be able to enter explicit closures.

## 10. Service readiness and publication validation

Phase 1C adds delivery-readiness checks to the Phase 1A/1B publication gates. A service cannot be published if its declared delivery mode has no coherent operational configuration.

Minimum validation matrix:

| Phase 1B delivery mode | Phase 1C readiness requirement |
|---|---|
| `at_provider` | At least one active, assigned provider location |
| `at_customer` | At least one active service coverage area |
| `remote` | Remote delivery explicitly supported; coverage only where jurisdiction restrictions apply |
| `venue` | At least one active assigned venue/location |
| `hybrid` | Every advertised delivery option has a valid location or coverage configuration |

Additional rules:

- If the service requires a person or resource, at least one active eligible assignment must exist before publication.
- Do not require a named staff member for services that are delivered by the provider as an organisation or that do not need person-level scheduling.
- Service-level availability may be optional for quote-led/on-demand workflows where no immediate appointment is promised.
- Appointment/consultation/experience availability must be configured before customers are offered a schedule in the later operations phase.
- Existing published services, if any, must not be silently unpublished by a migration. A rollout must assess them and apply a reviewed transition plan.
- Public service APIs must never imply real-time bookability based only on these weekly rules.

## 11. Specialised provider categories

Generic weekly time windows are not a universal inventory model.

### 11.1 Accommodation and guest houses

A guest house may use provider locations to describe premises and service coverage to describe optional off-site services. Room/unit inventory, occupancy, check-in/check-out, nightly pricing, seasonal rates, minimum stays, blackout dates, deposits and reservation confirmation require a dedicated accommodation model.

Do not represent a room as a `store_service_resource` and claim that generic availability rules are sufficient for lodging reservations. A room may eventually be represented as a resource in a specialised accommodation inventory, but that requires explicit room/unit semantics and date-range occupancy rules.

### 11.2 Travel agents and tour operators

A travel agent's consultation service may use generic availability configuration. A tour or travel package may describe a service, but actual departures, itineraries, passenger eligibility, seat capacity, transport, supplier inventory, cancellation rules and multi-day schedules require a dedicated travel domain.

Do not treat a departure as a generic weekly appointment or a seat as a generic resource in this phase.

### 11.3 Other providers

Beauty, wellness, consulting, home services, lessons, events and experiences may use the generic location/person/resource/weekly-rule model where it accurately represents delivery. If a category requires domain-specific inventory or legal rules, define a specialised model rather than forcing it into generic availability.

## 12. Tenant security, RLS and API contracts

### 12.1 Tenant integrity

- Every provider-owned table must carry `store_id` or have a direct, enforced composite FK path to it.
- Use composite keys/FKs for service, location, person and resource relationships.
- Provider tenant identity is immutable after record creation.
- Provider APIs derive `store_id` from the authenticated admin record resolved by `requireAdmin`.
- Never trust a request-body, query-string or route-provided store ID as authorization.
- Platform moderation and cross-provider operations require explicit platform-role checks.
- Cross-tenant references must fail at the database layer, not merely return an API error.

### 12.2 RLS and privileges

For every new table:

1. Enable RLS.
2. Revoke direct client privileges from `PUBLIC`, `anon` and `authenticated` unless an approved public read policy is intentionally introduced.
3. Keep mutations behind trusted server-side functions.
4. Do not expose service-role credentials to clients.
5. Test unauthenticated access, provider A attempting to read/write provider B records, inactive admins, inactive stores and platform moderation boundaries.
6. Review actual deployed grants and policies before migration; do not assume repository migration source equals live state.

Public reads should be implemented through narrowly scoped server endpoints or reviewed safe views. They may expose approved location labels and disclosure-approved address fields only. Never expose private addresses, customer instructions, private exception reasons, non-public staff data or internal resource details.

### 12.3 API command boundaries

When implementation is authorized, use explicit commands such as:

- create/update/deactivate provider location;
- set service coverage;
- create/update/deactivate service person/resource;
- assign/unassign person/resource/location to a service;
- create/update/deactivate weekly rule;
- create/update/cancel availability exception.

Each command must:
- authenticate the actor;
- resolve authoritative provider tenant;
- validate role and entity ownership;
- validate referenced service lifecycle and assignment;
- validate enum/range/timezone semantics;
- write atomically where multiple rows change;
- append an audit event;
- return an allowlisted response.

Do not add a generic endpoint that accepts arbitrary table names or unrestricted patch objects.

## 13. Audit requirements

Configuration changes affect a provider's ability to deliver published services and must be auditable.

Required event concepts:

- `provider.location_created`, `provider.location_updated`, `provider.location_deactivated`;
- `provider.coverage_created`, `provider.coverage_updated`, `provider.coverage_deactivated`;
- `provider.service_person_created`, `provider.service_person_updated`, `provider.service_person_deactivated`;
- `provider.service_resource_created`, `provider.service_resource_updated`, `provider.service_resource_deactivated`;
- `provider.service_assignment_created`, `provider.service_assignment_ended`;
- `provider.availability_rule_created`, `provider.availability_rule_updated`, `provider.availability_rule_deactivated`;
- `provider.availability_exception_created`, `provider.availability_exception_updated`, `provider.availability_exception_cancelled`.

Record actor, provider, entity identity, event time and relevant before/after state. Avoid logging private customer instructions, sensitive personal details or unnecessary address data. Use the audit destination chosen in Phase 1A; do not assume the existing admin activity log accepts new entity types without inspecting its deployed constraints.

## 14. Indexing and integrity requirements

The eventual migration design should evaluate:

- Composite unique `(store_id, id)` keys for locations, services, people and resources where referenced.
- Composite FKs enforcing same-tenant service/location/person/resource assignments.
- Unique normalized coverage scope per service.
- Indexes for provider active locations, service coverage by service and geography, active assignments by service, and availability by service/scope/weekday.
- Partial indexes for active rules and active assignments where query plans benefit.
- Check constraints for location disclosure mode, coverage shape, capacity > 0, weekday range, valid time/date ranges and exception-type payload consistency.
- Explicit indexes on FK columns used by provider admin and public discovery queries.
- No index or constraint should be added without validating PostgreSQL version, existing data, expected query patterns and write costs.

## 15. Migration and rollout gates

No SQL migration is included or authorized by this document.

Before migration drafting:

1. Confirm Phase 1A and 1B decisions and their migration status.
2. Re-read live schema, constraints, indexes, RLS and grants for `stores`, `admins`, taxonomy and all Phase 1A/1B tables.
3. Inspect existing media and location/geospatial abstractions before adding duplicate infrastructure.
4. Confirm actual timezone support and API serialization conventions.
5. Confirm whether existing services/providers exist and how publication readiness will be backfilled.
6. Decide whether the first release needs service-level, person-level, resource-level and location-level schedules or a smaller initial subset.
7. Define audit table compatibility and migration runner ordering.
8. Design authorization, tenant-isolation and timezone/DST test cases before implementation.

Do not automatically add locations, staff or availability for Yotaabo or Poshies. Existing stores remain unpublished unless their Phase 1A/1B onboarding and moderation requirements are explicitly satisfied.

## 16. Phase 1C acceptance criteria

- [ ] Provider locations support multiple premises and private/mobile provider bases.
- [ ] Address disclosure is explicit and safe by default.
- [ ] Service delivery mode is consistent with assigned locations and coverage.
- [ ] Service coverage is structured, service-specific and searchable without requiring geospatial extensions.
- [ ] Service people are separate from dashboard admins and auth identities.
- [ ] Resources have explicit type and capacity semantics.
- [ ] Services can be assigned only to same-tenant people, resources and locations.
- [ ] Weekly availability uses an IANA timezone and documented weekday convention.
- [ ] Overnight rules and daylight-saving behavior are explicit.
- [ ] Dated exceptions have deterministic conflict semantics.
- [ ] Configuration does not claim to reserve capacity or guarantee a bookable slot.
- [ ] Accommodation and travel use specialised inventory/booking models, not generic appointment slots.
- [ ] Public APIs cannot disclose private addresses, instructions, staff details or exception reasons.
- [ ] RLS, grants, endpoint authorization and audit contracts are reviewed before implementation.
- [ ] No schema, API, frontend or live database changes are made as part of this design-only phase.

## 17. Next phase

Phase 1D should define service operations: transactional appointments/experience bookings, on-demand and consultation requests, versioned quotations, projects/milestones and recurring agreements. It must build on the Phase 1C configuration but independently specify booking holds, concurrency locks, capacity enforcement, rescheduling, cancellation and immutable customer/commercial snapshots.

Accommodation reservations and travel departures remain specialised subdomains and should be designed separately before those categories are enabled for transactional booking.
