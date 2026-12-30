# SIM-051 — Provider identity, service requests and booking lifecycle

**Status:** Implementation in progress on `codex/simatu-work`.  
**Migration status:** Not applied to Supabase.  
**Runtime status:** No deployment or live request activation performed.

## Architecture

SIM-051 moves service ownership from legacy storefront stores to canonical provider identities.

- `providers` supports individual and business providers.
- `provider_profiles` contains the public provider profile and review state.
- `provider_members` binds verified Supabase Auth users to providers with explicit roles.
- Existing store UUIDs are preserved as `providers.id` and `legacy_store_id`; this is a compatibility bridge, not the target provider model.
- Provider services, prices, media, locations, coverage, staff, resources, assignments, availability and bookings gain canonical `provider_id` ownership.
- Legacy `store_id` is retained as nullable compatibility metadata for existing provider records. New individual and business providers do not need a store row.
- Provider service category participation is separate from legacy store category participation and requires Super Admin review.

The migration is additive and preserves existing stores, provider profiles, services, prices, media, availability, bookings, customer identities and admin identities. Existing legacy providers and services remain draft/unpublished. No inactive Store Admin is activated, and the active Super Admin is preserved.

## Provider onboarding and review

The provider portal uses a verified phone-authenticated Supabase identity. Creating a provider does not create a customer account.

1. Create an individual or business provider identity.
2. Update and submit the provider profile for Super Admin review.
3. Apply for one or more canonical service categories.
4. A Super Admin approves category participation.
5. Create draft services and weekly availability.
6. Configure private provider locations and service coverage.
7. After provider/profile approval, submit draft services for review.
8. A Super Admin publishes eligible services.

Provider API authorization is derived from an active provider membership. Client-supplied provider IDs are only selectors; they never grant access. The API checks the authenticated user's membership against the selected provider.

Roles currently used by the server include owner, admin, operations, worker and assistant. Provider profile, category, service and availability management is limited to owner/admin/operations. Booking and request operations are limited to owner/admin/operations/worker. Assistants can view the provider request feed but cannot accept or mutate bookings.

## Service requests and matching

The customer request page requires a verified phone. It supports:

- Canonical service category and subcategory.
- Delivery mode: at provider, at customer, remote, venue or hybrid.
- Locality, administrative area and postal code.
- A future service time interval and IANA timezone.
- Optional public budget and a separate private budget ceiling.
- Private exact address and contact information.
- Explicit consent before releasing contact/address details to the accepted provider.
- Optional browser-provided approximate coordinates and a bounded 1–100 km radius.

Request creation requires an active request policy and an active effective commission policy. No default request expiry, commission rate or offer-round policy is seeded. If policies are absent, request creation returns a disabled response.

Matching requires a published service, approved provider, published provider profile, active provider membership, approved provider category participation, active price, compatible delivery mode, location/coverage match and a suitable slot. It uses provider timezone availability rules, exceptions, overlapping live bookings and assigned person/resource capacity. Acceptance locks the service and assigned resources/people before revalidating the slot, then creates one booking.

Location coordinates are never included in provider request projections. Providers see only locality and rounded distance. When coordinates are not available, distance is reported as unavailable.

## Waitlist and negotiation

Waitlist entries are separate from provider request recipients and bookings. If no eligible provider can take the requested time and the category/subcategory enables waitlisting, the request can be placed on provider waitlists. A provider must revalidate the slot and explicitly invite the customer before the request appears in its active feed. Expiry and customer cancellation close outstanding waitlist entries.

Negotiation is opt-in per service and gated by category/subcategory capability switches. Provider minimum/maximum offer bounds are stored in a private provider settings table and are not included in customer or public projections. Offers are immutable proposals with bounded rounds; a customer may accept a provider proposal or counter within their private budget ceiling. A provider must explicitly accept a customer counter-offer. Only bilateral agreement can proceed to atomic booking acceptance.

## Booking lifecycle and privacy

The implemented lifecycle commands cover provider start, completion, cancellation, no-show, dispute and rescheduling, plus customer cancellation and dispute. Mutations write append-only booking events and require idempotency keys.

Exact contact/address details live in a private request-details table. The booking row receives customer contact fields only when the customer explicitly consents. Private details can be retrieved only by an active member of the accepted provider after the database has released them to that provider.

A declined request does not change provider ranking. Request expiry is enforced by timestamp checks during feeds and acceptance, with feed reads updating expired requests and their recipients/waitlist entries. No database cron is assumed because `pg_cron` is not installed.

## Payments and commission

SIM-051 does not collect client service funds. Client payment remains direct to the provider by cash, EFT or a provider-controlled payment link.

Commission estimates are calculated from an explicitly configured, effective-dated policy. No percentage is hard-coded. Request creation and acceptance remain disabled until the required policy is configured. SIM-052 owns provider balances, commission holds/capture and the ledger; SIM-051 does not implement a wallet.

Super Admin policy endpoints support explicit configuration of request expiry, offer-round limits, guest-retention policy and commission basis points. Configuration is not seeded or activated by this task.

## API surface

Existing route adapters are retained; no new `api/`, `vercel.json` or Netlify route is added.

- `/api/provider-profile`: provider onboarding, membership listing, canonical profile update/submission, legacy admin profile operations.
- `/api/provider-bookings`: provider categories/services/locations/availability/coverage, request creation and feed, waitlist, offer/counter-offer, booking lifecycle, private accepted-customer details, customer request history.
- `/api/admin-provider-network`: canonical provider review, category review and explicit request/commission policy configuration.
- `/api/admin-provider-profile-reviews`: canonical provider profile review.
- `/api/admin-provider-category-reviews`: canonical provider category participation review.
- `/api/admin-provider-service-reviews`: canonical service review and publication.

## Known boundaries and deferred work

- Guest requests have a separate guest-lead schema but are not exposed until SIM-053 defines consent, retention, abuse controls and verification.
- Intelligence service lifecycle event integration is deferred to SIM-054; the existing product/order/inventory outbox is not reused for service events.
- Provider-funded commission balance/ledger is SIM-052.
- No provider ranking boost, paid placement or hidden quality score is introduced.
- Existing services are not automatically assigned canonical categories; Super Admin category review is required.
- Existing synthetic bookings are preserved and excluded from live provider booking views.
- The Supabase migration ledger is incomplete relative to existing live tables. Reconcile migration history separately; do not replay legacy foundation migrations.
- The new migration depends on the unapplied SIM-050 taxonomy migration. Apply neither migration without separate owner authorization and a reviewed migration-order plan.
- No database migration was applied, no hosted data was written, and no Beta/main/production deployment was performed during implementation.
