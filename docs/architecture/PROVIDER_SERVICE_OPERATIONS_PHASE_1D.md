# Phase 1D — Provider Service Operations Specification

**Status:** Design specification — owner review required before SQL or API implementation  
**Branch:** `codex/simatu-work`  
**Parent:** `docs/architecture/PROVIDER_AND_SERVICE_DATA_MODEL.md`  
**Dependencies:** Phase 1A provider foundation, Phase 1B service catalogue and Phase 1C delivery configuration  
**Scope:** Transactional appointments/experience bookings, on-demand and consultation requests, immutable quotes, projects/milestones, recurring agreements/occurrences, operational event history and concurrency protection.

## 1. Objective and governing boundaries

Phase 1D defines how a customer engages a provider after discovering an eligible service. It turns a published service and its delivery configuration into explicit operational records while preserving strict separation between workflow types.

The central design rule is:

> A booking, a request, a quote, a project and a recurring agreement are distinct business records with distinct lifecycles, constraints and audit histories. Do not collapse them into a generic polymorphic transaction table.

Ownership remains:

- `stores.id` is the provider tenant root.
- Every operational record belongs to exactly one provider tenant.
- Each operational record references a provider-owned `provider_services` row using tenant-safe composite foreign keys.
- Customer identity/contact data is private operational data, not public provider profile data.
- Product catalogue, product orders, inventory and product checkout remain Simatu-owned and separate.
- `simatu_platform_services` remains Simatu's internal provider-facing service catalogue, not a customer engagement model.
- Provider admins manage only their tenant's operational records; platform moderation is a separate authority.

This document is a design specification. It does not authorize migrations, endpoint changes, frontend work, live database changes, payment integrations or deployment.

## 2. Workflow selection and service delivery models

The Phase 1B service delivery model determines which operational workflow can be initiated:

| Service delivery model | Phase 1D workflow | Primary record |
|---|---|---|
| `appointment` | Schedule and confirm a time-bound engagement | `service_bookings` |
| `experience` | Schedule a time-bound session/experience with participant count | `service_bookings` |
| `consultation` | Request assessment, optionally schedule a consultation | `service_requests`, optionally a booking |
| `on_demand` | Submit work request, assess and optionally quote/schedule | `service_requests` |
| `project` | Scope and quote work, then manage delivery milestones | `service_requests`, `service_quotes`, `service_projects` |
| `recurring` | Agree recurring service terms and generate bounded occurrences | `service_recurring_agreements`, `service_recurring_occurrences` |

A service may have a workflow policy that selects whether an appointment is instantly confirmable or provider-approved. That policy must be explicit and validated server-side. Do not infer it from price type or the provider's availability rules.

A consultation request is not automatically a booking. A provider may convert an accepted request into a booking through an explicit operation, preserving the request and recording the relationship.

## 3. Shared operational invariants

All workflows must enforce the following:

1. **Tenant integrity:** operational row, service, person, resource and location references belong to the same `store_id`.
2. **Authoritative ownership:** provider tenant is derived from the authenticated admin using `requireAdmin`; never trust a client-supplied `store_id`.
3. **Service eligibility:** new customer engagements require an active store, published provider profile, approved category participation, active/general-audience taxonomy and published eligible service.
4. **Historical continuity:** suspension or retirement prevents new engagements but does not erase or invalidate historical records.
5. **Snapshot integrity:** customer contact, selected price, currency, service name/description, delivery terms, cancellation policy and accepted quote terms are snapshotted where needed. Historical records must not change when catalogue data changes.
6. **Server-side transitions:** clients request named actions; they cannot directly patch status or protected financial/schedule fields.
7. **Atomicity:** multi-record operations run in a database transaction and either fully succeed or fully roll back.
8. **Idempotency:** retryable customer/provider commands use an idempotency key or an equivalent unique command identity to prevent duplicate records and duplicate side effects.
9. **Auditability:** state changes and material edits append immutable event records.
10. **Privacy:** customer details, private addresses, access instructions, attachments and internal provider notes are excluded from public discovery and public service projections.
11. **No product coupling:** service engagements never create product order items, reserve marketplace product stock or use product cart semantics.
12. **No assumed payment completion:** a booking or quote can be accepted without implying that Simatu has collected money. Payment/deposit state is deferred to a separately designed payment integration.

## 4. Appointments and experiences — `service_bookings`

### 4.1 Purpose and proposed record

A booking represents one scheduled provider engagement for an appointment or experience service. It is not a product order or a generic request.

Proposed fields:

| Field | Contract |
|---|---|
| `id` | UUID primary key |
| `store_id` | Required immutable provider tenant |
| `service_id` | Required provider service reference |
| `person_id`, `resource_id`, `location_id` | Nullable assigned entities, tenant-safe |
| `customer_account_id` | Nullable; only after verified customer identity linking is designed |
| `customer_name_snapshot` | Required customer display-name snapshot |
| `customer_email_snapshot`, `customer_phone_snapshot` | Contact snapshot, with at least one approved contact channel |
| `starts_at`, `ends_at` | Absolute `timestamptz` instants |
| `timezone_snapshot` | IANA timezone used to present the agreed local time |
| `participant_count` | Positive integer, within service limits |
| `status` | Controlled booking lifecycle |
| `price_snapshot` | Selected price label/type, amount and currency, or explicit quote-required/free representation |
| `service_snapshot` | Immutable minimal description of what was booked |
| `policy_snapshot` | Cancellation/rescheduling terms accepted at booking |
| `hold_expires_at` | Nullable expiry for temporary holds only |
| `customer_note` | Private customer-provided note, bounded and access-controlled |
| `created_at`, `updated_at` | Database-managed timestamps |

The final implementation may normalize snapshots into columns or a versioned JSON document, but it must validate the snapshot schema and preserve it immutably. Do not rely on joining the current service or price row to reconstruct a historical booking.

### 4.2 Booking lifecycle

Proposed states:

- `requested`: customer submitted a booking request requiring provider approval.
- `held`: capacity has been temporarily reserved until `hold_expires_at`.
- `confirmed`: provider/customer confirmation is complete under the service's approval policy.
- `in_progress`: service delivery has started.
- `completed`: provider marks delivery complete.
- `declined`: provider declined a requested booking.
- `cancelled`: booking was cancelled by an authorized actor.
- `expired`: temporary hold or pending request expired according to a defined expiry policy.
- `no_show`: customer did not attend, recorded by provider under policy.

Allowed transitions must be implemented as explicit commands and documented in a transition matrix. Terminal states (`completed`, `declined`, `cancelled`, `expired`, `no_show`) cannot be reopened by generic update. Corrections require a separate audited administrative operation.

A booking request that is awaiting approval must not consume confirmed capacity unless the provider explicitly configures pending requests to hold capacity. That policy must be clear to the customer and enforced consistently.

### 4.3 Booking commands

The API contract should expose explicit operations such as:

- create booking request;
- create temporary hold;
- confirm booking;
- decline booking;
- cancel booking;
- reschedule booking;
- start booking;
- complete booking;
- record no-show;
- expire stale holds/pending requests.

Each command authenticates the actor, resolves tenant authority, validates current state, verifies service eligibility and availability, applies concurrency protection, records an event and returns an allowlisted projection.

Customer-facing commands must use a verified customer session or a secure, expiring, single-purpose action token. Possession of a booking UUID alone must never authorize reading or modifying a booking.

### 4.4 Rescheduling and cancellation

Rescheduling is a transaction, not a direct update to `starts_at` and `ends_at`:

1. Validate the actor's authority and current booking state.
2. Validate the requested new interval against current service duration, buffers, lead time, booking window, person/resource/location assignment and availability configuration.
3. Acquire the same capacity locks used by booking creation.
4. Verify capacity at the new interval.
5. Apply the new schedule atomically.
6. Release the old interval's capacity within the same transaction.
7. Append a reschedule event containing old/new interval, actor, reason and timestamp.
8. Preserve the original agreed terms and record any new terms explicitly accepted.

Cancellation must record actor, reason, timestamp and applicable policy snapshot. Refund eligibility and refund execution are not part of this phase; cancellation must not claim a refund has occurred.

## 5. Booking availability, capacity and concurrency

This is the critical transactional boundary of Phase 1D. A frontend availability result is advisory only. A previous availability query does not reserve capacity.

### 5.1 Validate at transaction time

When creating, holding, confirming or rescheduling a booking, the server must revalidate:

- store and provider profile are active and eligible;
- service remains published and bookable;
- selected delivery mode is supported;
- assigned location/person/resource is active and assigned to the service;
- lead time and booking window are satisfied;
- weekly rules and dated exceptions allow the requested interval;
- service duration and before/after buffers are respected;
- participant count is within service min/max;
- person/resource capacity and any service-level ceiling are not exceeded;
- no conflicting confirmed booking or unexpired capacity hold exists;
- the selected price is active and valid at the time of acceptance.

The validation and capacity reservation must happen in one database transaction using a concurrency strategy proven against simultaneous requests.

### 5.2 Locking strategy

The migration/implementation design must choose and document a concrete PostgreSQL concurrency strategy. Acceptable approaches may include:

- deterministic row-level locks on the relevant service/person/resource capacity records, followed by overlap/capacity evaluation;
- transaction-scoped advisory locks using a stable, documented lock key strategy;
- exclusion constraints for strictly exclusive resources, if extension availability and interval representation are verified;
- a normalized capacity-allocation ledger with serializable or explicitly locked writes for multi-capacity resources.

Do not assume `btree_gist` or any extension is installed. Do not rely on a check constraint that performs a cross-row overlap query; PostgreSQL CHECK constraints are not a safe concurrency mechanism for this.

For multi-resource bookings, acquire locks in deterministic sorted order to reduce deadlock risk. Retry serialization/deadlock failures only through a bounded server-side retry policy with idempotency protection.

### 5.3 Capacity semantics

The model must distinguish:

- **Exclusive resource:** overlapping active bookings are not allowed.
- **Quantity capacity:** multiple participants/bookings may consume a shared finite capacity.
- **Person capacity:** a professional cannot be double-booked for overlapping work, after buffers.
- **Service participant limit:** maximum participants for one booking, not necessarily aggregate provider capacity.
- **Service-level slot capacity:** aggregate concurrent capacity only if explicitly defined and supported by the model.

Do not sum resource capacities blindly. A booking requiring a room and a professional must satisfy both constraints. Capacity allocation must be all-or-nothing; a booking cannot reserve the room while failing to reserve the assigned professional.

### 5.4 Holds and expiry

- Every hold has an explicit `hold_expires_at`.
- Expired holds stop consuming capacity based on the expiry timestamp, even if a cleanup worker has not yet updated their status.
- Hold creation and expiry use the same lock/transaction model as confirmation.
- A confirmation racing with expiry must have one deterministic winner based on transaction-time validation.
- Hold expiry jobs are idempotent and safe to retry.
- Do not allow a client to extend a hold indefinitely.
- Hold duration is a server-controlled policy, not a client-supplied arbitrary value.

### 5.5 Idempotency and outbox

Customer retries, network timeouts and webhook retries must not create duplicate bookings or duplicate notifications. Use an idempotency record scoped to actor/command and tenant, with a unique key, request fingerprint and stored result reference. Reuse with a different payload must be rejected.

For notifications or external side effects, write an outbox event in the same transaction as the booking state change. A worker delivers the notification after commit and records delivery/retry state. Do not send an email/SMS before the transaction commits or rely on an in-process callback that can be lost.

## 6. Customer requests — `service_requests`

### 6.1 Purpose and fields

A service request is a customer-submitted brief for on-demand work, consultations, projects or other provider-assessed services. It is not a booking and does not imply capacity reservation.

Proposed fields:

- `id`, immutable `store_id`, `service_id`;
- nullable verified `customer_account_id` only after account-linking design;
- customer name and contact snapshots;
- `request_type` governed by service delivery model;
- customer brief and structured answers using a versioned schema;
- requested delivery mode, locality/address snapshot where necessary, and preferred date/window;
- status, priority and provider-assigned person;
- submitted, assessed, accepted, declined, cancelled and expired timestamps;
- created/updated timestamps.

Customer addresses and access instructions are private. Store only the minimum location precision required to assess/fulfil the request. Do not return them in provider public pages or discovery results.

### 6.2 Request lifecycle

Suggested states:

`submitted → assessing → quote_pending → quoted → accepted → scheduled → in_progress → completed`

Exceptions: `declined`, `cancelled`, `expired`, and optionally `withdrawn` if customer withdrawal is distinct from cancellation.

A request may be accepted without a quote only when the service's commercial policy explicitly permits it. A request may convert into a booking or project through an explicit transactional command; the source request remains intact and linked.

### 6.3 Attachments

Request attachments must use controlled media references, not arbitrary remote URLs or client-supplied storage paths. Enforce file type, size, malware scanning where supported, private storage and signed short-lived access. Authorization must verify both request ownership and provider tenant. Attachment deletion/retention policy must be defined before launch.

## 7. Quotes — `service_quotes` and `service_quote_items`

### 7.1 Versioned commercial offer

A quote is a time-bounded offer made by a provider in response to a request or approved project workflow. Each revision creates a new immutable version.

Quote header concepts:

- `id`, `store_id`, `request_id`, version number;
- status: `draft`, `sent`, `accepted`, `rejected`, `expired`, `withdrawn`, `superseded`;
- ISO currency code;
- subtotal, tax and total in integer minor units;
- validity timestamp;
- terms/scope snapshot and optional customer-visible notes;
- created-by actor, sent/accepted/rejected timestamps;
- immutable quote version and content hash or equivalent integrity marker.

Quote item concepts:

- quote ID, tenant ID, sequence;
- description snapshot;
- quantity with explicit precision rules;
- unit amount and line amount in integer minor units;
- optional reference to a service/package, while preserving the description and price snapshot.

### 7.2 Financial arithmetic and currency

- Use integer minor units for monetary amounts; never floating-point arithmetic.
- Currency is explicit ISO 4217 and must not be inferred as ZAR from the provider's location.
- Currency exponent must be handled from a maintained currency definition, not assumed to be two decimal places for every currency.
- Validate quantity precision, unit amount, line amount, tax and total server-side using deterministic decimal/integer arithmetic.
- Store tax basis/rate and rounding policy snapshots if tax is shown. Tax calculation itself is deferred.
- A sent quote version is immutable. Editing creates a new version and marks the old version superseded where appropriate.
- Acceptance records the exact version, amount, currency, terms and actor accepted.
- Do not rewrite a quote after acceptance; create an amendment or new quote and obtain explicit acceptance.

Quote acceptance does not collect money, guarantee provider payment or imply that a payment provider has confirmed funds.

### 7.3 Quote concurrency

Only one current, actionable quote version per request should be accepted at a time. Acceptance must lock or conditionally update the request/quote state in a transaction, verify that the quote is still sent and valid, and record a unique acceptance. Concurrent acceptance of superseded versions must fail.

## 8. Projects and milestones — `service_projects`, `service_project_milestones`

A project represents delivery of an agreed scope of work. It may originate from an accepted request and quote, or from a permitted direct project workflow.

Project snapshot fields:

- tenant, service and optional source request;
- customer contact/account snapshot;
- accepted quote/version reference where applicable;
- agreed scope, deliverables, exclusions and terms snapshot;
- agreed total and currency snapshot;
- planned start/due dates;
- status, created/accepted/completed timestamps.

Suggested lifecycle:

`planned → active → delivered → accepted`

Exceptions: `paused`, `cancelled`, `disputed`. Completion and customer acceptance are distinct: provider delivery does not automatically mean customer acceptance.

Milestone fields:

- project and tenant references;
- stable sequence/order;
- title, description and deliverable snapshot;
- due date;
- optional amount allocation in minor units;
- status: `pending`, `in_progress`, `submitted`, `accepted`, `rejected`, `cancelled`;
- submitted/accepted timestamps and evidence references.

Rules:

- Sum of allocated milestone amounts cannot exceed the accepted project total; if full allocation is required, it must equal the total.
- Milestone changes after acceptance require an audited scope-change/amendment operation.
- Deliverable evidence uses controlled private media references.
- A milestone being marked accepted is not a payment event.
- Disputes and legal escalation need a separate policy and are not resolved by status changes alone.
- Project and milestone event history must preserve who changed what and when.

## 9. Recurring agreements and occurrences

### 9.1 Agreement — `service_recurring_agreements`

A recurring agreement is the accepted commercial and operational basis for a repeating service. It is not an infinite series of bookings.

Proposed fields:

- `id`, `store_id`, `service_id`;
- customer contact/account snapshot;
- recurrence definition and recurrence-rule version;
- IANA timezone;
- local start date, optional local end date, and agreed time-of-day where applicable;
- interval/frequency and selected weekdays/monthly rule;
- agreed duration, delivery mode and location/coverage snapshot;
- price/currency/billing basis snapshot and terms version;
- status: `draft`, `active`, `paused`, `ended`, `cancelled`, `expired`;
- accepted timestamp and actor, created/updated timestamps.

Do not accept arbitrary unvalidated RRULE text from the browser. Define a supported recurrence subset, validate it server-side, version its interpretation and document behavior for month ends, leap years, daylight-saving transitions and nonexistent/repeated local times.

### 9.2 Occurrences — `service_recurring_occurrences`

Each generated occurrence is a distinct operational instance with:

- tenant and agreement references;
- stable occurrence key derived from agreement + recurrence version + local scheduled identity;
- scheduled start/end instants and timezone snapshot;
- status: `planned`, `scheduled`, `completed`, `cancelled`, `skipped`, `failed`;
- immutable agreement/price/terms snapshot reference;
- optional link to a `service_booking` when an occurrence needs ordinary booking execution;
- generation timestamps and operational event history.

### 9.3 Bounded generation and idempotency

- Generate occurrences only within a bounded rolling horizon, never an unbounded future series.
- The horizon is a platform policy and should be configurable server-side.
- Enforce uniqueness on the stable occurrence key so repeated generation jobs cannot create duplicates.
- Generation must be idempotent and safe under concurrent workers.
- Agreement edits create a new terms/recurrence version with an explicit effective date; do not silently rewrite past occurrences.
- Cancellation/pause rules must state whether already generated future occurrences remain, are cancelled or require provider review.
- Each occurrence is independently cancellable/reschedulable under the agreed policy.
- Recurring billing and automated payment collection are out of scope.

## 10. Customer identity, contact and consent

A customer account is optional in the initial model. Do not invent a customer profile or assume every customer has a Simatu login.

For guest engagement:

- capture only necessary name and contact channel;
- verify contact ownership before allowing sensitive self-service actions;
- use short-lived, single-purpose, rate-limited tokens for guest booking/request links;
- store only a hash of action tokens where feasible;
- never put raw tokens, contact data or private booking details in URLs, analytics or logs;
- allow provider access only to customers engaged with that provider;
- define retention, deletion, export and correction policies before production use.

If a customer account is linked later, link only after proving control of the identity and prevent one account from claiming another person's historical engagement.

Consent to receive operational notifications must be distinct from marketing consent. Notifications should disclose only the minimum information needed.

## 11. Notifications and external side effects

Notifications are derived from committed operational events, not the source of truth.

- Use a transactional outbox for booking, request, quote, project and recurring-occurrence events.
- Outbox records include event identity, tenant, recipient reference, channel, template/version, delivery state, retry count and timestamps.
- Workers must be idempotent and tolerate duplicate delivery attempts.
- Avoid embedding full customer notes, addresses or quote documents in provider logs.
- Notification failure must not roll back a confirmed booking or accepted quote; expose delivery status separately.
- Email/SMS provider selection, templates, opt-out handling and costs require a later integration decision.
- Do not send marketing messages as a side effect of a service booking.

## 12. Audit, event history and record retention

Use explicit event tables for core workflows rather than one polymorphic `entity_type/entity_id` event table unless a future design proves referential integrity and authorization.

Required event concepts:

- `service_booking_events`: transition, reschedule, assignment, cancellation and no-show events;
- `service_request_events`: submission, assessment, assignment, acceptance, decline, conversion and cancellation;
- `service_quote_events`: draft, sent, superseded, accepted, rejected, expired and withdrawn;
- `service_project_events`: scope, status and milestone changes;
- `service_recurring_agreement_events`: acceptance, pause, resume, amendment, cancellation and end;
- `service_recurring_occurrence_events`: generation, reschedule, skip, cancellation and completion.

Each event records tenant, parent record, event type, previous/new state where applicable, actor type/ID, reason, event time and minimal structured metadata. Event rows are append-only to application roles. Corrections are compensating events, not history edits.

Do not log full customer contact snapshots, private addresses, access instructions, uploaded document contents or raw action tokens in event metadata. Retention and deletion must reconcile legal obligations with the need to preserve financial/contractual evidence.

## 13. Security, authorization and RLS

### 13.1 Actor classes

The design distinguishes:

- **Provider admin:** authenticated `admins` row with active provider `store_id`; can manage operational records only for that provider.
- **Platform admin/moderator:** separately authorized platform role; no implicit access to all customer private data without an explicit support/operations permission.
- **Customer account:** verified account may access only its own linked engagements.
- **Guest customer:** may access only a specific engagement through a valid, scoped, expiring action token.
- **Background worker:** restricted service identity with only the operations needed for expiry, occurrence generation and outbox delivery.

A service person is not an actor class until a separate staff authentication and membership model is approved.

### 13.2 Tenant-safe schema

- Operational tables carry `store_id`.
- Composite FKs prove tenant consistency for service, person, resource, location, request, quote, project and agreement relationships.
- A quote's request and project source references must be tenant-consistent.
- Customer account references are not tenant ownership keys.
- Immutable tenant identity prevents moving an engagement to another provider.
- All provider queries include the authoritative tenant predicate even when RLS is enabled.

### 13.3 RLS and endpoint policy

For every operational table:

1. Enable RLS.
2. Revoke direct client privileges from `PUBLIC`, `anon` and `authenticated` unless a reviewed customer-safe policy explicitly grants access.
3. Keep provider mutations behind trusted server-side commands.
4. Verify service-role credentials never reach the browser.
5. Test provider A versus provider B, guest token scope, customer account ownership, inactive admins, suspended providers and platform support access.
6. Public service discovery must not expose operational records.
7. Validate file ownership and tenant access for all private attachments.
8. Rate-limit guest token endpoints, request creation and quote acceptance.

RLS does not replace endpoint authorization, and endpoint authorization does not replace composite database constraints.

## 14. API and command design

Prefer named command endpoints or server actions with strict schemas, for example:

- `POST /service-bookings` — create request/hold under service policy;
- `POST /service-bookings/:id/confirm`;
- `POST /service-bookings/:id/decline`;
- `POST /service-bookings/:id/cancel`;
- `POST /service-bookings/:id/reschedule`;
- `POST /service-requests`;
- `POST /service-requests/:id/accept`;
- `POST /service-requests/:id/convert`;
- `POST /service-requests/:id/quotes`;
- `POST /service-quotes/:id/send`;
- `POST /service-quotes/:id/accept`;
- `POST /service-projects/:id/milestones/:milestoneId/submit`;
- `POST /service-recurring-agreements/:id/pause`;
- `POST /service-recurring-agreements/:id/resume`.

These are conceptual contracts, not commitments to a particular routing convention. Every command validates payload shape, actor, tenant, state transition, business rules, idempotency and concurrency before committing. Do not expose generic status PATCH endpoints or unrestricted table CRUD.

Read APIs must return role-specific projections. Provider dashboards may see their own customer contact and operational notes; customers see only their own engagement and customer-facing terms; public users see none of these records.

## 15. Failure handling and operational correctness

- Use database transactions for all state transitions involving more than one row.
- Use unique constraints to enforce one-time acceptance and idempotent occurrence generation.
- Treat stale status, expired quote, expired hold, changed service eligibility and lost capacity as expected conflict responses, not server errors.
- Return stable machine-readable error codes without exposing internal SQL or another tenant's record existence.
- Use an outbox for email/SMS and other asynchronous effects.
- Background jobs must be retryable, bounded, observable and safe under duplicate execution.
- Provide reconciliation queries/jobs for stuck holds, undelivered outbox messages and occurrence-generation gaps.
- Never silently repair historical snapshots or state transitions.
- Define backup/restore and retention behavior for operational and audit data before production launch.

## 16. Explicitly deferred domains

The following are not implemented by this phase:

- Payment intents, payment capture, deposits, refunds, provider payouts, commissions and settlement.
- Tax calculation, invoices and jurisdiction-specific accounting.
- Customer membership, identity profile and cross-provider customer history.
- Staff sign-in, granular staff roles and self-service scheduling.
- Accommodation inventory, room/unit availability, nightly rates and guest reservations.
- Travel itinerary, departure inventory, passenger/seat capacity, suppliers and ticketing.
- Events with ticket tiers and ticket inventory.
- Healthcare/regulated records, clinical notes, legal advice records or sensitive case management.
- Marketplace-wide shared staff/resources or cross-provider bookings.
- Mixed product/service cart and checkout.
- Dispute resolution, chargebacks and formal contract-signature workflows.

These domains require separate product, compliance and data-model decisions before implementation.

## 17. Migration and implementation gates

No SQL migration, endpoint or frontend implementation is included or authorized by this specification.

Before implementation:

1. Confirm owner approval of Phases 1A–1D and resolve any cross-phase conflicts.
2. Re-read live schema, constraints, indexes, grants, RLS policies, auth helpers and audit facilities.
3. Verify actual PostgreSQL version, installed extensions and transaction isolation capabilities.
4. Inspect the deployed `admins` schema and `requireAdmin` behavior; do not assume repository code matches production.
5. Choose and test the booking concurrency/locking strategy with simultaneous transactions.
6. Define currency metadata/exponent handling and immutable snapshot formats.
7. Decide guest identity verification, action-token storage, rate limits and privacy retention.
8. Confirm media storage access controls and scanning capabilities for private attachments.
9. Define outbox delivery, retry, dead-letter and monitoring contracts.
10. Specify transition matrices and write authorization tests before schema creation.
11. Plan rollout so existing stores/services are not automatically published or given fabricated operational schedules.
12. Keep accommodation and travel booking disabled until their specialised inventory designs are approved.

The first implementation slice should be deliberately narrow: one provider service, one supported booking mode, safe guest contact, transactional capacity enforcement, audit events and reliable notifications. Add requests/quotes/projects/recurring workflows only after this core is proven, unless owner-approved delivery priorities require another sequence.

## 18. Phase 1D acceptance criteria

- [ ] Each engagement uses a dedicated workflow table and explicit FK relationships.
- [ ] Booking, request, quote, project and recurring agreement lifecycles are documented and server-enforced.
- [ ] Customer contact and accepted commercial/service terms are snapshotted.
- [ ] Booking creation, confirmation, rescheduling and expiry are transactionally concurrency-safe.
- [ ] Simultaneous requests cannot overbook a person, exclusive resource or configured capacity.
- [ ] Expired holds stop consuming capacity even before cleanup runs.
- [ ] Multi-resource capacity is acquired atomically and locks are ordered deterministically.
- [ ] Retried commands cannot create duplicate engagements or side effects.
- [ ] Quote versions are immutable after sending and acceptance binds to one exact version.
- [ ] Monetary calculations use integer minor units with explicit currency exponent rules.
- [ ] Project scope and milestone changes are auditable.
- [ ] Recurring occurrence generation is bounded, versioned and idempotent.
- [ ] Guest access is scoped, expiring, rate-limited and does not rely on UUID secrecy.
- [ ] Provider/customer/platform/worker authorization boundaries are explicit and tested.
- [ ] Private customer data and attachments are never exposed through public discovery.
- [ ] Notification delivery is decoupled through a transactional outbox.
- [ ] No payment, accommodation reservation, travel departure or product checkout capability is implied.
- [ ] No migration, application code or live database change is made as part of this design-only phase.

## 19. Next phase

After owner review of Phase 1D, the next work should be a cross-phase implementation-readiness audit: reconcile the approved 1A–1D designs against the live schema, deployed authorization helpers, RLS/grants, migration history, media infrastructure and existing APIs. Only then should the first narrowly scoped migration and implementation slice be proposed.

Accommodation and travel workflows should receive separate specialised designs before transactional booking is enabled for those provider categories.
