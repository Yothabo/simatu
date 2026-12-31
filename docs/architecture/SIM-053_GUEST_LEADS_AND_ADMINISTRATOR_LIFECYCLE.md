# SIM-053 — Guest Leads and Administrator Lifecycle

**Status:** PLAN — awaiting owner approval to implement  
**Workstream:** Service marketplace  
**Branch:** `codex/simatu-work`

## Objective

Preserve a low-friction service enquiry path for people who do not have a Simatu account, while keeping customer contact details restricted to the service purpose. Remove product-checkout-only customer transaction claiming. Retire obsolete Store Admin identities with hard deletion, while preserving legally and operationally required audit evidence without retaining the deleted account.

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

1. Do not add soft-deactivation fields or retain obsolete Store Admin identities as active application/Auth users.
2. Replace the current admin removal operation with transactional hard deletion for eligible Store Admin identities: revoke/delete their pending invitations, revoke/delete their application sessions, remove the corresponding Supabase Auth identity, then delete the `admins` row. The operation must be idempotent and must never target the Platform Super Admin or the acting administrator.
3. Before deleting an identity, resolve every foreign-key dependency explicitly. Preserve required audit/financial/media evidence by migrating actor references to immutable actor snapshots (role, display label, stable non-auth audit identifier and event time) or nulling only optional actor FKs where the schema's audit contract permits it. Never cascade-delete financial, booking, media, compliance or audit history merely to make deletion succeed.
4. Keep invitation acceptance and resend checks server-side. Invitations for a deleted identity must be revoked and unusable; acceptance must not recreate or reactivate a deleted identity. A new invitation, if later issued, must create a new identity under the normal approval path.
5. Update the administrator UI language to Delete permanently, require a deliberate confirmation, and show that identity deletion cannot be undone. Do not offer soft deactivation as an alternative.
6. Keep all role checks server-side. Provider membership remains independent of platform administrator roles. Preserve the active Super Admin and its sessions.

### 3. Tests and documentation

- Guest request creation with no bearer token; invalid bearer token does not downgrade to guest.
- Required service consent, phone/email validation, exact-address disclosure consent, idempotency, rate limiting and retention redaction.
- Provider feed does not expose guest contact, exact address or private budget; accepted-provider private details expose only the permitted contact data.
- Guest cannot call authenticated-only request/offer/cancel/dispute actions.
- Customer order-claim action is rejected and order-claim UI is absent.
- New Store Admin invitation can be accepted; deleted Store Admin invitation cannot be accepted or resent.
- Hard deletion removes the target Auth/admin identity and sessions, revokes invitations, preserves financial/media/audit history, is idempotent, and cannot affect the Super Admin or acting administrator.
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
- Hard-delete only eligible obsolete Store Admin identities. Never delete the active Super Admin or acting administrator.
- Preserve historical invitations as revoked records where required for audit; preserve sessions as revoked/ended history where required. Do not cascade-delete financial, media, compliance or audit evidence.
- Do not create customer accounts for guest enquiries.
- Do not add marketing consent to service-enquiry consent.
- Do not expose private contact/address data to providers before authorized acceptance.

## Decisions retained for implementation

- The initial 30-day guest lead retention default and rate-limit thresholds will be configurable and documented as operational defaults, not represented as legal advice. Obtain South African privacy/legal review before production enablement.
- Guest lead capture does not grant the guest a self-service account. A future secure guest follow-up capability, if needed, must be independently scoped and threat-modelled.
- Existing generic customer profile/AI-consent features may remain optional; product-order claiming is removed from the service-only customer journey.
- The user's product direction is service-provider-only: legacy stores, product catalogues, storefronts and selling flows are to be retired and removed. That broad retirement requires a separate dependency-ordered task and exhaustive FK/API/UI/job/storage audit. Do not delete legacy store structures in SIM-053 until provider tenancy and service/booking references have been migrated; do not delete historical orders or financial evidence blindly.
