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

## 5. Offers and price changes
Providers set their own prices. Simatu must not negotiate or rank offers by price. Clients see offer scope, price, timing and material conditions before acceptance.

A post-acceptance price change requires both parties' recorded agreement. If commission applies, its reservation adjustment must succeed before changed terms take effect. Failed adjustment leaves previous accepted terms intact.

## 6. Availability and scheduling
Providers manage availability, service areas, appointment modes and capacity. Requests must be checked against current server-side capability and scheduling constraints. Record expected service date/time and mutually agreed changes. For multi-day work, update expected completion by mutual agreement before any silence workflow begins.

## 7. Completion and cancellation
Completion is separate from confirmation. Provider reports and client confirmations must be timestamped and attributable. Never infer delivery from booking age, message delivery or silence.

A cancellation request is not mutually agreed until the other party confirms or an authorised process establishes the outcome. A one-sided request is Cancellation Unconfirmed. Preserve statements and evidence; do not automatically charge a penalty or release a hold solely because one party requested cancellation.

## 8. Communications
Messages and notices are linked to the correct booking and participants. Notification delivery is not proof that a party read or agreed. Record notice attempts and delivery status without exposing private content.

Ephemeral/encrypted chat requires a separate security and retention specification. Booking state, agreements and required dispute evidence must not depend on an ephemeral transcript as the sole record.

## 9. State integrity
Every transition must be authorised, validate current server-side state, be idempotent where retries are possible, record actor/time/prior state/new state/reason, reject stale/conflicting transitions, preserve audit history and trigger notifications only after authoritative transaction success.

Concurrent acceptance, cancellation, expiry and admin intervention must not create duplicate bookings or inconsistent reservations.

## 10. Acceptance criteria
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

## 11. Related documents
- `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`
- `docs/finance/COMMISSION_AND_PROVIDER_WALLET_POLICY.md`
- `docs/implementation/TRANSACTION_INTEGRITY_AND_IDEMPOTENCY_STANDARDS.md`
