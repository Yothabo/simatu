# SIM-053 — Guest Leads and Administrator Lifecycle

**Status:** PLAN — awaiting owner approval to implement  
**Workstream:** Service marketplace  
**Branch:** `codex/simatu-work`

## Objective

Preserve a low-friction service enquiry path for people who do not have a Simatu account, while keeping customer contact details restricted to the service purpose. Remove product-checkout-only customer transaction claiming. Preserve the platform administrator lifecycle and make Store Admin deactivation reversible, auditable and safe for historical references.

No hosted database changes, production actions or deployments are part of this plan.

## Verified baseline

- `service_guest_leads` is defined by `20261230_002_provider_identity_requests_and_booking_lifecycle.sql`, and `service_requests` supports either an authenticated requester or a guest lead.
- That migration is not recorded in the connected Simatu test project's migration history; neither `service_guest_leads` nor `service_requests` exists in that database yet. The implementation must be migration-ordered after the canonical service schema and must not assume that schema has already been applied.
- The current `create_request` handler calls `requireVerifiedCustomer` unconditionally. The service request page requires SMS OTP before any request can be submitted. The guest lead table is not used by the inspected handler.
- The current customer account API combines optional profile/AI-consent features with product-specific marketplace-order claiming. The order-claim endpoint and UI are product-commerce behaviour; the generic optional profile/AI preference feature is not inherently product-specific.
- Administrator invitation acceptance checks role and store eligibility but does not check a durable deactivation state before reactivating an inactive administrator.
- The test database currently contains one active Super Admin with 55 active application sessions and one inactive Store Admin with one pending invitation. The inactive Store Admin has no sessions. Existing financial/media foreign keys restrict hard deletion; admin session rows cascade and invitation references are set null on deletion.
- No hosted data was modified during inspection.

## Implementation plan

### 1. Guest service enquiry capture

1. Make `create_request` support two explicit modes:
   - authenticated customer mode when a valid bearer session is supplied;
   - guest lead mode when no bearer session is supplied.
   A supplied but invalid bearer token must fail authentication; it must never silently downgrade to guest mode.
2. Guest mode collects only the service-enquiry fields needed to respond: name, phone, optional email, service category, locality, service time window, delivery mode, and the service details needed to match a provider.
3. Require an explicit service-enquiry privacy notice acknowledgement. Store the notice version and consent timestamp on `service_guest_leads`. This is not marketing consent. Keep the separate, explicit consent for releasing contact details and an exact home-visit address to the provider who accepts the request.
4. Do not create a Supabase Auth user or customer account for a guest. Create a `service_guest_leads` record and link it to the service request. Preserve idempotent retries using a guest-specific idempotency key and contact fingerprint.
5. Keep exact address, private budget and contact data out of provider broadcasts. Release private details only through the existing accepted-provider authorization path and only when the required disclosure consent exists. Extend that projection to retrieve guest contact details from the linked guest lead without duplicating them unnecessarily.
6. Keep guest submissions as lead capture, not an anonymous account or unrestricted booking-management session. Do not expose request history, offer acceptance, cancellation or dispute actions to a guest without a separately verified capability. Existing authenticated customer lifecycle actions remain protected.
7. Add server-side rate limits for guest submissions using keyed hashes of network/contact identifiers; do not persist raw IP addresses in the limiter. Make thresholds configurable in service request policy, with conservative initial limits and idempotent retries excluded from the quota.
8. Add retention controls to the guest lead schema. Use a configurable retention window (initial default 30 days after lead creation), retain leads while an associated request/booking is active or disputed, then redact contact/address/private-budget data while retaining non-identifying service and consent audit evidence. Invoke cleanup from the existing scheduled expiry runtime; do not rely only on a provider visiting the feed.
9. Update the service request UI so guests can submit without OTP. Show the contact fields and privacy notice, explain that providers will contact them after accepting the enquiry, and show a clear submission confirmation. Signed-in users retain their existing request and booking views.
10. Remove product-only `claim_marketplace_order` support and the corresponding order-claim UI/tests. Do not delete historical customer/order tables or records here; their retirement is a separate governed task.

### 2. Administrator lifecycle and security

1. Add nullable `admins.deactivated_at` as the durable distinction between a newly invited, inactive Store Admin and a previously deactivated administrator. Backfill existing inactive administrator rows as deactivated.
2. In the migration, revoke pending invitations belonging to administrators already inactive at migration time and append an administrator activity event for each revocation. Preserve invitation rows and their history.
3. Invitation acceptance must require a Store Admin role, active store, pending/unexpired invitation, and `deactivated_at IS NULL`. It may activate a newly invited inactive row whose deactivation timestamp is null; it must not reactivate a deactivated account.
4. Invitation resend must reject deactivated accounts. New invitations remain eligible because newly created administrator rows start with `deactivated_at IS NULL`.
5. Convert the current admin removal operation into safe Store Admin deactivation: set `is_active = false` and `deactivated_at`, revoke active application sessions and pending invitations in one transaction, append an audit event, and retain the administrator/Auth identity and historical foreign-key references. Do not hard-delete administrators or call Supabase Auth user deletion.
6. Explicitly reject attempts to deactivate the Platform Super Admin or the acting administrator. Preserve the single active Super Admin and its sessions.
7. Update the administrator UI language from delete/remove to deactivate, and show the deactivated state. Keep resend/revoke controls unavailable for deactivated accounts.
8. Keep all role checks server-side. Provider membership remains independent of platform administrator roles.

### 3. Tests and documentation

- Guest request creation with no bearer token; invalid bearer token does not downgrade to guest.
- Required service consent, phone/email validation, exact-address disclosure consent, idempotency, rate limiting and retention redaction.
- Provider feed does not expose guest contact, exact address or private budget; accepted-provider private details expose only the permitted contact data.
- Guest cannot call authenticated-only request/offer/cancel/dispute actions.
- Customer order-claim action is rejected and order-claim UI is absent.
- New Store Admin invitation can be accepted; deactivated Store Admin invitation cannot be accepted or resent.
- Deactivation revokes sessions and pending invitations, preserves identity/history, is idempotent, and cannot affect the Super Admin.
- Add migration assertions and update the identity, guest lead, retention and administrator lifecycle documentation.
- Run focused unit tests, task governance checks, TypeScript, architecture checks and full production build/tests.

## Migration sequence

1. Existing canonical service schema migration `20261230_002` must be applied before guest-lead retention/rate-limit changes.
2. Add a standalone administrator deactivation migration that is safe against the currently deployed administrator schema.
3. Add the guest-lead retention/rate-limit migration after the canonical service schema.
4. Do not apply either migration to the hosted Supabase project in this task without a separate exact-target migration authorization. The current connected project is used for read-only inspection only.

## Explicit safety boundaries

- Never modify `main` or `beta`.
- Work only on `codex/simatu-work`.
- Do not deploy.
- Do not execute hosted DDL/DML or mutate live administrator invitations/sessions.
- Do not delete the inactive Store Admin identity, the active Super Admin, historical invitations, sessions or audit records.
- Do not create customer accounts for guest enquiries.
- Do not add marketing consent to service-enquiry consent.
- Do not expose private contact/address data to providers before authorized acceptance.

## Decisions retained for implementation

- The initial 30-day guest lead retention default and rate-limit thresholds will be configurable and documented as operational defaults, not represented as legal advice. Obtain South African privacy/legal review before production enablement.
- Guest lead capture does not grant the guest a self-service account. A future secure guest follow-up capability, if needed, must be independently scoped and threat-modelled.
- Existing generic customer profile/AI-consent features may remain optional; product-order claiming is removed from the service-only customer journey.
