# Service Provider and Discovery Architecture

**Status:** SIM-003 Batch A implementation foundation; provider catalogue migration is authored but not applied.
**Product scope:** Service-provider-only. No goods, stores, retail listings, inventory, storefronts or checkout.

## 1. Three participant workspaces

Simatu has three distinct participant workspaces. They collaborate through service-domain contracts and server-authorised APIs; they do not share private UI or business logic.

| Workspace | Primary responsibility | Current state |
|---|---|---|
| Client | Discover and compare providers, choose who to contact, manage enquiries, offers, conversations and bookings | Moodboard and client utility surfaces exist; guest discovery APIs exist but are not yet connected to the client UI |
| Provider | Own a provider profile, publish services and prices, define coverage and availability, respond to selected enquiries and manage bookings | Provider catalogue schema is proposed; provider self-service UI and APIs are not implemented |
| Admin | Govern taxonomy, provider verification and publication, safety, moderation and platform operations | Super Admin authentication and Moodboard taxonomy administration exist; provider review UI is not implemented |

Frontend workspace entrypoints live in `src/workspaces/client`, `src/workspaces/provider` and `src/workspaces/admin`. The provider workspace deliberately has no route until an authenticated provider-facing application exists. A directory or schema is not evidence of a completed workspace.

Canonical service taxonomy and deterministic matching primitives live in `src/domain/services`. The legacy `src/domain/marketplace` namespace is a compatibility facade only.

## 2. Provider identity and service catalogue

The intended model is one provider identity with multiple service offerings. Taxonomy assignments do not create duplicate provider accounts.

Migration `20270101_012_provider_catalogue_and_guest_discovery.sql` defines the proposed normalized catalogue:

- `provider_profiles`: provider identity, public display name, biography, avatar and platform-controlled visibility/verification state.
- `provider_service_offerings`: service capability linked to a canonical Moodboard subcategory.
- `provider_service_pricing`: fixed, from, range or quote-required pricing, currency, duration and conditions.
- `provider_service_modes`: provider location, client location or remote delivery mode.
- `provider_service_locations`: approximate public area label and coarsened coordinates.
- `provider_coverage_areas`: offering-specific coverage radius and willingness/max distance to travel.
- `provider_travel_fee_rules`: travel charges kept separate from service pricing.
- `provider_availability_rules` and `provider_availability_exceptions`: schedule and date-specific availability data.
- `provider_service_media`: public portfolio media.
- `provider_discovery_rate_limits`: HMAC-hashed rate-limit keys; raw client IP addresses are not stored.

All catalogue tables have row-level security enabled and direct browser access revoked. The discovery handlers use the server database connection.

**Migration 012 has not been applied to a hosted database.** Until it is applied through the approved migration process and provider data is populated, the new discovery handlers cannot return live provider records. No hosted database mutation is authorised by this document.

## 3. Guest discovery read model

Batch A exposes two POST endpoints:

### `POST /api/discovery/summary`

Input: canonical category/subcategory slugs, optional approximate coordinate pair, preferred radius and optional appointment mode.

The server validates the input and published taxonomy, applies provider eligibility and service coverage rules, then returns aggregate information only:

- eligible specialist and service counts;
- quote-required and missing-price counts;
- provider counts by appointment mode;
- service-price ranges and median values where data exists;
- known travel-fee ranges and explicit travel-fee data-quality counts;
- count of providers with a published schedule indicator.

The response includes a signed discovery token with a 10-minute lifetime. It does not expose provider names, profile images, contact details or stable provider identifiers.

### `POST /api/discovery/providers`

Input: the signed discovery token and bounded pagination.

This second stage returns identified provider cards only after the client explicitly requests provider results. The current sort mode is alphabetical and unranked. No provider is automatically contacted or invited.

The page number and page size are validated before any database query. Rate limits are applied independently to summary and provider-result requests.

## 4. Provider eligibility, coverage and privacy

A discovery result must satisfy platform-controlled provider visibility and enquiry eligibility, a published offering, a matching canonical subcategory, a supported appointment mode and applicable coverage rules.

Distance is not a universal exclusion where the provider has declared willingness and practical ability to travel. The preferred radius remains a client preference; travel willingness and maximum travel distance are evaluated separately. Provider exposure is currently alphabetical/unranked. A fairness-aware rotation or ranking algorithm has not been approved or implemented.

Location controls:

- Client coordinates are optional and supplied only for a discovery request.
- Coordinates are coarsened before SQL and token creation.
- Provider public coordinates are approximate, not exact residential addresses.
- Exact client and provider addresses are outside the Batch A discovery schema.
- Discovery responses must never expose precise coordinates or private contact details.
- A later service request may collect an exact service address only when necessary and under a separate participant-authorised disclosure contract.

## 5. Provider and Admin authority boundaries

Provider self-service, when implemented, will own provider-authored profile content, service descriptions, pricing, service modes, coverage, availability and responses to enquiries. The server must derive the provider identity from a validated authenticated session; request-supplied provider IDs are not trusted.

Providers must not be able to set their own verification state, publish restricted profiles, override service activation or grant themselves platform privileges.

Admin-only provider governance will own verification, discoverability, publication and moderation decisions. These operations must be server-authorised against the platform Super Admin identity and auditable. A provider must not approve or publish itself.

There is currently no provider-account self-service endpoint, no provider-management endpoint, and no provider review interface. The guest discovery read endpoints are not a provider portal.

## 6. Workflows not yet implemented

The following are separate future service-domain capabilities and must not be inferred from the existence of the discovery catalogue:

- provider onboarding and authenticated provider account management;
- provider service, pricing, media, coverage and availability self-service;
- client enquiry drafts and client-selected provider invitations;
- provider questions, responses and provider-authored offers;
- client counteroffers and bounded client-authorised negotiation assistance;
- participant-scoped client/provider conversations and notifications;
- authoritative booking, rescheduling, cancellation and deposit lifecycle;
- provider and client calendar synchronisation;
- completed-engagement-linked two-sided reviews, moderation and appeals;
- provider-side operational dashboard and Admin provider-review interface.

A provider offer is not a confirmed booking. Availability indicators are not booking confirmations. Clients pay providers directly; Simatu does not collect client service payments or hold those funds.

## 7. Verification and rollout constraints

The current implementation has unit coverage for input validation, token tampering/expiry, rate limits, aggregate identity separation, provider result disclosure, pagination and schema privacy constraints. TypeScript, production build, architecture checks and unit tests must pass before the implementation tranche is considered verified.

Migration 012 must be reviewed and applied separately. Provider onboarding, publication and production discovery activation require their own security and operational verification. No production database mutation, beta merge or production deployment is authorised by this architecture document.
