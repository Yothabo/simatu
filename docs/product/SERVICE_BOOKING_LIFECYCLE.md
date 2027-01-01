# Service Request, Offer and Booking Lifecycle

**Document ID:** SIM-PROD-002 | **Version:** 1.0 | **Status:** Workflow baseline; financial timings require approval  
**Owner:** Product owner (unassigned) | **Effective date:** Pending approval | **Reviewed:** 31 December 2026

## 1. Purpose
Defines the service-only client/provider workflow. It does not authorise wallet charging or client payment processing.

## 2. Core records
- **Service request:** client request, service context, preferred timing, location/appointment mode and contact details.
- **Provider offer:** provider-proposed price, scope, timing and conditions. Not a booking.
- **Booking:** mutually accepted service arrangement and lifecycle record.
- **Booking event:** append-only record of material state transitions, agreements, notices and administrative actions.
- **Financial reservation:** separate commission hold or free allowance reservation, only if the approved commission policy is enabled.

## 3. Lifecycle states
Distinguish: Draft Request; Submitted; Provider Reviewing; Offer Submitted; Offer Declined/Expired; Client Acceptance Pending Conditions; Awaiting Top-up (only if approved wallet is enabled); Confirmed; Scheduled/In Progress; Completion Reported; Completion Contested/Formal Dispute; Completed; Cancellation Requested; Cancellation Unconfirmed; Cancelled; Expired; Closed/Archived.

Do not collapse offer acceptance, booking confirmation, service completion and financial settlement.

## 4. Confirmation invariant
A booking is Confirmed only when the client accepts the current provider offer, all applicable confirmation conditions succeed and, if the approved commission policy applies, either the commission amount or one eligible free allowance slot is atomically reserved.

A free booking is confirmed by reserving its free allowance slot. A paid booking is confirmed by reserving commission. Awaiting Top-up is not confirmed. Never show Confirmed if reservation failed.

If the commission wallet is not approved and enabled, do not invent a wallet prerequisite. Follow the currently approved booking policy and state clearly that financial reservation is inactive.

## 5. Offers, counteroffers and price changes
Providers author their own prices, quotations, scope, timing and conditions. Clients may use Simatu assistance to understand an offer, prepare questions and communicate a counteroffer within explicitly authorised limits. Provider-side and client-side assistants must not autonomously negotiate with one another. The client assistant must not accept an offer, exceed a stated maximum, change material scope or commit the client without the required client approval. A provider response remains a provider-authored offer; an assistant-generated draft is not an offer until the relevant party authorises and sends it.

Clients see offer scope, price, timing and material conditions before acceptance. Distinguish indicative estimates, provider quotations, counteroffers, accepted offers and confirmed bookings. Do not rank providers solely by cheapest price. A post-acceptance price or scope change requires both parties' recorded agreement. If commission applies, its reservation adjustment must succeed before changed terms take effect. Failed adjustment leaves previous accepted terms intact.

## 6. Availability and scheduling
Providers manage availability, service areas, appointment modes and capacity. Requests must be checked against current server-side capability and scheduling constraints. Record expected service date/time and mutually agreed changes. For multi-day work, update expected completion by mutual agreement before any silence workflow begins.

## 7. Completion and cancellation
Completion is separate from confirmation. Provider reports and client confirmations must be timestamped and attributable. Never infer delivery from booking age, message delivery or silence.

A cancellation request is not mutually agreed until the other party confirms or an authorised process establishes the outcome. A one-sided request is Cancellation Unconfirmed. Preserve statements and evidence; do not automatically charge a penalty or release a hold solely because one party requested cancellation.

## 8. Communications and privacy
Messages and notices are linked to the correct request, offer, booking and participants. Notification delivery is not proof that a party read or agreed. Record notice attempts and delivery status without exposing private content.

Clients choose which provider or selected providers receive an enquiry. Do not broadcast detailed client requests to all providers in a broad area. Provider invitations are opportunities to respond, not obligations to accept. Exact service addresses are disclosed only to the selected provider when necessary for the agreed service and authorised by the client. Approximate location is sufficient for initial discovery in the ordinary case. Account identity, public display identity, approximate location and exact service location must remain separate data concepts.

Guests may discover and compare before registration, but must create and verify an account before sending provider invitations, starting provider conversations or creating a binding booking. A prepared guest request must not be transmitted silently after registration; the client must explicitly submit it.

Ephemeral/encrypted chat requires a separate security and retention specification. Booking state, agreements and required dispute evidence must not depend on an ephemeral transcript as the sole record.

## 9. State integrity
Every transition must be authorised, validate current server-side state, be idempotent where retries are possible, record actor/time/prior state/new state/reason, reject stale/conflicting transitions, preserve audit history and trigger notifications only after authoritative transaction success.

Concurrent acceptance, cancellation, expiry and admin intervention must not create duplicate bookings or inconsistent reservations.

## 10. Two-sided reviews
After a genuine completed service engagement, both client and provider may submit an independent review of the other party. A rating requires written feedback; a star-only review is invalid. Reviews are published when both parties have submitted or the approved review window expires. Overall ratings are calculated from eligible review records and displayed with the review count. Reviews must not be fabricated or accepted for an uncompleted enquiry. Negative feedback remains subject to consistent reporting, moderation and appeal rules; a review is not automatic proof of every allegation. The detailed reputation, review and moderation rules are defined in `docs/product/CLIENT_DISCOVERY_TRUST_PRIVACY_AND_NEGOTIATION_MODEL.md`.

## 11. Acceptance criteria
- Offers cannot be mistaken for confirmed bookings.
- Confirmation is atomic with required reservation.
- Free allowance reservations are counted and restored only under approved rules.
- Insufficient credit cannot produce a falsely confirmed booking.
- Price changes require mutual agreement.
- Cancellation Unconfirmed is distinct from Cancelled.
- Completion is distinct from confirmation and settlement.
- Retries do not duplicate state transitions.
- Notifications cannot independently change booking state.
- Material transitions are auditable.

## 12. Related documents
- `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`
- `docs/product/CLIENT_DISCOVERY_TRUST_PRIVACY_AND_NEGOTIATION_MODEL.md`
- `docs/finance/COMMISSION_AND_PROVIDER_WALLET_POLICY.md`
- `docs/implementation/TRANSACTION_INTEGRITY_AND_IDEMPOTENCY_STANDARDS.md`
