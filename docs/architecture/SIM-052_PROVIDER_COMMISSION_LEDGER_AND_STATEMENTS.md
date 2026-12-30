# SIM-052 Provider Commission Ledger and Monthly Statements

## Status and approval boundary

This document is the implementation plan for SIM-052 on `codex/simatu-work`. It does not approve a commission rate, allocation percentages, live provider-credit collection, a database migration execution, deployment, or a legal/accounting treatment. The PLAN-to-IMPLEMENT transition requires the owner's explicit approval after reviewing this plan.

The marketplace remains service-provider-only. Commission applies only to bookings accepted through Simatu's request/booking flow, including returning clients. Private bookings that never use Simatu are outside the commission agreement. Client service payments remain directly between client and provider; Simatu does not collect, hold, route or pay out client service money.

## Current implementation baseline

- `provider_commission_policies` is the existing effective-dated policy source. It stores basis points and active dates, has no seeded rate, and currently has a single-active-policy partial unique index.
- `accept_service_request` is the canonical request-to-booking transaction. It locks request, recipient and service, resolves the mutually accepted price, requires an active commission policy, and snapshots `commission_basis_points_snapshot` on the booking. It currently creates no provider obligation, balance hold or ledger posting.
- Provider/customer booking lifecycle operations update booking status and append booking events. They currently have no ledger side effects.
- `server/functions/provider-bookings.mjs` contains a legacy admin/provider status PATCH path that independently changes booking status.
- The expiry path and dispute-resolution path must be included in the implementation inventory; dispute resolution is not currently a complete lifecycle command.
- Client service payment is recorded as direct-provider payment in the accepted booking terms.
- No provider-funded balance, commission journal, internal allocation ledger or monthly provider statement exists in the inspected implementation.

## Target invariants

1. One commission obligation per eligible Simatu booking, created atomically with booking acceptance and uniquely keyed to that booking/source event.
2. The commission base is the final mutually accepted booking amount in integer ZAR minor units. Commission is calculated from the immutable, approved policy version effective at acceptance, using deterministic PostgreSQL numeric rounding to the nearest minor unit (half up); the exact formula and zero-value handling are tested.
3. No booking is accepted if there is no approved, active, effective policy or sufficient provider available balance. No silent zero-rate fallback, R50 grace, negative available balance or overdraft.
4. Provider sees listed price, final agreed price, commission amount/rate and provider net before acceptance. The accepted booking stores immutable price, policy, rate, commission and net snapshots.
5. Acceptance reserves the commission in the same database transaction that creates the booking. A retry returns the original booking and cannot create a second hold.
6. Completion captures the hold once. Cancellation, expiry or an authorised provider-favourable dispute resolution releases the hold. An unresolved dispute retains the hold. No-show treatment is an explicit policy decision and must not be inferred.
7. Every booking status mutation route uses one shared transactional database lifecycle operation. No API, admin path or scheduled job may bypass ledger posting.
8. Journal transactions and lines are append-only, balanced per currency and source-event idempotent. Corrections use linked reversals/adjustments, never mutation/deletion of posted financial records.
9. Provider available, held and captured balances are reproducible from the journal. Any cached projection is rebuildable and reconciled to posted entries.
10. Provider commission funds are separate from client service payments and provider payouts. No client money enters this ledger.
11. Provider-funded balance top-ups are not enabled for live use until South African legal/accounting advice and owner approval confirm stored-credit, safeguarding, refund, tax and operational treatment.
12. Internal commission allocation is a distinct management ledger, not a provider liability subledger and not a substitute for accounting expense records. Allocation percentages remain unset/unapproved until cost modelling; an active allocation configuration must total exactly 10,000 basis points.
13. Provider statements expose only high-level allocation labels and provider-facing totals. They must never disclose individual infrastructure vendors, domains, Supabase, Vercel or other internal line items.

## Proposed ledger model

Use integer minor units and explicit `currency_code = 'ZAR'` throughout. Proposed schema names are provisional pending implementation-time naming and migration review:

- `provider_commission_policy_approvals`: immutable approval/version events for a policy, including actor, approval state, effective terms and audit metadata. Policy activation must be explicit and authorised; changing a rate creates a new effective-dated version rather than rewriting historical terms.
- `provider_commission_accounts`: one provider/currency account with a rebuildable balance projection and a concurrency-control version. The journal remains authoritative.
- `provider_commission_journal_transactions`: immutable source event, idempotency key, transaction type, provider, currency, booking/top-up/reversal references, actor, posting timestamp and optional reversal linkage.
- `provider_commission_journal_entries`: immutable debit/credit lines referencing a transaction and controlled account code. Enforce positive amounts, one currency per transaction and balanced total debits/credits.
- `provider_commission_obligations`: one immutable per-booking commission snapshot and lifecycle state, unique on booking ID; records agreed gross amount, policy ID/version, basis points, commission amount, provider net, currency and source event.
- `provider_commission_topups`: top-up request/evidence/reconciliation state, amount, provider, bank reference, submitter and independent verifier. A pending or unverified top-up never increases available balance.
- `provider_commission_allocations`: immutable allocation rows created from captured commission, using a separately approved effective-dated allocation configuration.
- `provider_commission_allocation_configs`: draft/approved configurations for infrastructure/operations, discovery/acquisition, community investment, promotions/benefits and retained operating contribution. Percentages must sum to 100%; no default split is seeded.
- `provider_commission_statements` and `provider_commission_statement_lines`: immutable provider/period snapshots with deterministic source cut-off, opening/closing balance and booking/ledger summaries.
- Internal cost/community records: evidence-backed expense, community allocation inflow/outflow and programme-spend records, kept separate from provider statements and provider liability balances.

Account mapping and financial-statement classification must be reviewed by a South African accounting professional before production activation. A possible journal shape, subject to that review:

- Verified provider funding: debit external cash/clearing; credit provider available-credit liability.
- Booking hold: debit provider available-credit liability; credit provider held-credit liability.
- Cancellation/release: debit provider held-credit liability; credit provider available-credit liability.
- Completion capture: debit provider held-credit liability; credit platform commission clearing/revenue account.
- Approved post-capture reversal: debit commission contra/adjustment; credit provider available-credit liability, with a linked reversal record and policy evidence.
- Internal allocation: separately post balanced management allocations from captured commission into the five cost-centre buckets. Do not treat allocations as additional provider charges or duplicate revenue.

The account mapping above is a design proposal, not a final accounting opinion. No customer service payment, provider service payout, or customer refund is posted through these accounts.

## Transaction and lifecycle design

### Policy governance and provider preview

- Extend policy governance with explicit draft, approval and activation semantics, actor/audit history, effective dates and immutable version references.
- Keep the current rate unset. Reject booking acceptance if there is no approved effective policy.
- Return a server-calculated quote containing listed price, mutually agreed price, policy rate, commission in ZAR, provider net and available/required balance. Client-supplied commission or net values are never trusted.
- Ensure provider feed/offer UI and final acceptance UI display the same server-derived values; recompute at acceptance from the final agreed amount and active policy snapshot.

### Atomic acceptance and hold

- Extend `accept_service_request` as the single transaction boundary.
- Lock the provider balance/account row in a stable order, then validate policy and available funds.
- Calculate commission with integer-safe numeric arithmetic and deterministic rounding.
- Insert booking and immutable commission obligation; post balanced available-to-held journal transfer; update the rebuildable projection; append booking and ledger audit events.
- If funds are insufficient, roll back the entire booking transaction and return exact shortfall in ZAR minor units. No booking is created and no partial hold remains.
- Preserve existing request, recipient, offer and booking idempotency. A replay returns the original booking/obligation without duplicate journal entries.
- Provider-existing/returning clients are treated identically when their booking uses Simatu. No private booking is discovered or charged.

### Lifecycle transitions

- Implement shared database lifecycle functions for provider actions, customer cancellation/dispute, admin status changes, scheduled expiry and authorised dispute decisions.
- Every transition locks the booking and obligation and verifies expected prior state plus idempotency key.
- Confirmed completion captures exactly the held amount once and creates the internal allocation posting.
- Cancellation and expiry release the hold exactly once.
- Disputed bookings retain the hold until an authorised resolution. Provider-favourable resolution releases it. Customer-favourable or partial outcomes require an explicitly approved policy for capture/reversal/adjustment; do not invent a default.
- No-show outcome and any associated fee remain a documented owner/legal decision; until decided, no automatic capture is added.
- Remove direct status mutation from the legacy `provider-bookings` PATCH path; route it through the shared lifecycle function and enforce allowed transitions in the database.
- Scheduled expiry must call the same transition function and be safe under retries/concurrent execution.

### Top-ups, reversals and controls

- Separate top-up initiation from financial posting. A submitted bank reference or uploaded evidence is not funding.
- Require independent verification against bank evidence, unique bank reference, actor/approver separation, reconciliation and duplicate detection before posting.
- Keep live top-up collection/activation feature-flagged off until legal/accounting sign-off and owner approval. Do not create a payment gateway flow for client service money.
- Support append-only reversals and adjustments with reason, actor, approval, original transaction reference and idempotency key. Never edit a posted journal line.
- Reconcile account projections against journal sums and fail closed on imbalance, missing policy, duplicate source events or projection drift.

## Internal allocations and monthly statements

- Allocate each captured commission exactly once using the approved configuration effective for the capture event. Allocation rows must sum to the captured commission to the minor unit; deterministic remainder distribution is specified and tested.
- Do not seed the five allocation percentages. The configuration cannot activate until all five values are approved and total 100%.
- Maintain detailed infrastructure/vendor cost evidence and community fund inflow/outflow/spend evidence in separate internal records. Community spending requires programme, recipient/vendor, purpose, approval and supporting evidence.
- Generate provider statements as immutable period snapshots, not financial postings. Include opening/closing available and held balances, booking count, gross agreed service value, per-booking commission, holds, releases, captures, verified top-ups, adjustments and high-level allocation categories.
- Define period boundaries in Africa/Johannesburg, use a fixed journal cut-off timestamp, and make statement regeneration deterministic. A corrected statement is a new version linked to the superseded snapshot; never overwrite an issued statement.
- Reconcile statement totals to journal transactions and provider balance projections. Do not expose individual supplier invoices, infrastructure vendors, domain fees or platform hosting details.

## Security and operational boundaries

- Use narrowly granted service-role/database function access; no direct anon/authenticated journal writes.
- Enable RLS and revoke broad table privileges on all financial tables. Public/provider APIs expose scoped views or authorised RPC results only.
- Enforce append-only triggers/permissions for posted journal transactions, entries, obligations, allocations and issued statements.
- Keep actor IDs, approval evidence, request IDs, booking IDs and source idempotency keys for audit. Avoid logging customer contact details or bank credentials/evidence contents.
- Maintain separation of duties for top-up verification, reversals, policy approval and allocation approval.
- No deployment, hosted database write, migration execution, live top-up enablement or production financial activation is included in this plan.

## Implementation sequence

1. **Schema and database invariants** — add policy approval/versioning, provider account projection, immutable journal, booking obligation, top-up verification, allocation configuration/ledger, statement snapshots, constraints, indexes, RLS, grants and append-only protections. Include reversible migration/rollback notes.
2. **Shared financial domain functions** — implement balanced journal posting, idempotency, balance rebuild/reconciliation, hold/capture/release/reversal, verified top-up posting, allocation posting and statement generation.
3. **Atomic booking acceptance** — integrate quote/policy/balance checks and obligation/hold posting into `accept_service_request`; preserve booking/request idempotency and rollback semantics.
4. **Lifecycle unification** — route provider/customer/admin/expiry/dispute status transitions through shared database functions; remove bypassing status updates; define unresolved no-show and dispute policy gates.
5. **Provider-facing APIs and UI** — show price/commission/net/balance/shortfall before acceptance; show balance and transaction history; add statement listing/detail/download surface. Keep live top-up controls disabled until approved.
6. **Internal finance surfaces** — add approval workflows for policies, top-ups, reversals and allocation configuration; evidence-backed cost/community records and reconciliation reports.
7. **Documentation and operator runbooks** — document ledger accounts, journal examples, approvals, reconciliation, statement close, incident handling, legal gates and rollback.
8. **Verification** — run unit/integration tests, migration checks against a disposable/test schema, concurrency and retry tests, security/RLS/grant checks, statement reconciliation and architecture/build CI. Hosted non-production migration application requires separate explicit owner approval for the exact migration and target.

## Required verification matrix

- Commission applies once to new and returning clients for Simatu-origin bookings; no private booking can create an obligation.
- Missing/unapproved/expired policy fails closed; no assumed 10% or zero-rate fallback.
- Quote, final agreed amount, booking snapshot and commission calculation agree; boundary/rounding cases are deterministic.
- Insufficient balance returns exact top-up shortfall and leaves no booking, hold, journal or event residue.
- Concurrent acceptance of one request produces one booking, one obligation and one hold.
- Duplicate request, offer, lifecycle and financial source-event retries produce no duplicate posting.
- Available-to-held, held-to-captured and held-to-available journals balance; projection matches journal-derived balances.
- Completion, cancellation, expiry and provider-favourable dispute resolution produce the correct one-time posting; unresolved dispute retains hold.
- Admin PATCH and scheduled expiry cannot bypass ledger transitions.
- No-show and unresolved dispute outcomes fail closed until policy is approved.
- Reversal/adjustment is append-only, linked, authorised and reconcilable; tampering with posted rows is rejected.
- Top-up evidence cannot post without independent verification; duplicate bank references and same-actor verification are rejected.
- Allocation configuration cannot activate unless all five categories total 100%; allocation rounding sums exactly to captured commission.
- Internal cost/community records reconcile without exposing vendor details in provider statements.
- Monthly statements cover period boundaries, opening/closing balances, per-booking amounts, events, allocations and deterministic reissue/versioning.
- RLS, grants, function ownership/search paths and audit controls prevent unauthorised reads/writes.
- Full repository task governance, architecture checks, TypeScript, production build and unit/integration tests pass.

## Explicit owner and professional decisions still required

1. Commission rate and policy effective date.
2. Allocation percentages across the five named cost centres and their effective date.
3. South African legal/accounting treatment of provider-funded stored credit, safeguarding, refunds, tax, unclaimed balances and community allocations.
4. Top-up evidence types, independent verifier roles, refund/withdrawal policy and whether any live top-up facility may be enabled.
5. No-show, customer-favourable dispute and partial-resolution commission treatment.
6. Whether providers may recover unused provider-funded credit and the approved settlement process.
7. Provider statement delivery channel and retention requirements.

Until these decisions are approved, implementation must keep rates/splits unset, fail closed on unapproved financial policy, and keep live top-ups disabled.


## IMPLEMENT source progress — 2026-12-30

The following source changes are in progress on `codex/simatu-work`. This section records implementation, not deployment or hosted database application.

### Implemented in source

- Added `20261230_003_provider_commission_ledger_and_statements.sql` with policy approval records, provider balance projections, append-only double-entry journal, immutable booking commission snapshots, top-up evidence state, allocation configuration/records, internal cost/community evidence tables and immutable monthly statement snapshots.
- Added booking insert triggers for Simatu-origin bookings (`request_id IS NOT NULL`). They require an approved effective policy, calculate the fee from the final accepted ZAR amount, lock the provider account, reject insufficient balance with an exact minor-unit shortfall, and atomically post the available-to-held journal transfer.
- Added lifecycle triggers: confirmed completion captures a held commission; cancellation releases a held commission; a provider-favourable dispute resolution reverses a previously captured commission to provider available credit. Disputes and no-shows otherwise retain their current hold. Customer-favourable and partial outcomes remain blocked pending an explicit policy.
- Added immutable journal/statement protections, deferred journal balancing, payload-checked idempotent posting, account reconciliation, approved adjustments, effective-at-capture cost-centre allocation with deterministic largest-remainder distribution, and Africa/Johannesburg monthly statement versioning with a pinned journal cutoff.
- Changed commission policy administration to create inactive drafts and require approval by a different administrator before activation. Approved policy terms cannot be edited.
- Added allocation draft/approval/activation controls. No allocation percentages are seeded; activation requires all five values and an exact 10,000-basis-point total.
- Added admin statement issuance, independent top-up verification/posting controls, three-party adjustment request/review/posting, and separate internal-cost/community-movement record/review actions. Top-up posting remains closed by default behind legal/accounting and owner-controlled flags.
- Added a provider-scoped balance/statement API and owner/admin-only provider portal display. Request previews now show approved commission, provider net, available commission credit and exact top-up shortfall; acceptance is disabled when policy approval or funding is missing.
- Added unit coverage for API scoping, policy approval gates, statement issuance, top-up closure, feed quote projections and source-level ledger invariants.

### Explicit implementation limitations and verification gates

- Migration `20261230_003` has **not** been executed against Supabase. No hosted schema/data changes have been made.
- The database triggers/functions have not yet been exercised against a disposable PostgreSQL instance. CI static/source tests are not a substitute for transaction, concurrency, rollback, RLS and journal-reconciliation tests against PostgreSQL.
- Live top-up collection/posting is disabled. South African legal/accounting review and explicit owner activation remain required.
- No commission rate or allocation split has been chosen or activated.
- No-show and customer-favourable/partial dispute outcomes remain intentionally unresolved.
- Internal vendor-cost and community-fund evidence tables now have separate record/review API actions and immutable approval records. Dedicated admin management screens and consolidated cost/community reporting remain open.
- Monthly statement generation is available as an authorised admin operation and provider statements can be listed/read. Automated monthly scheduling, delivery, and downloadable export remain open.
- A corrected statement is issued as a new linked version; existing issued statements are never overwritten.

No production deployment, Beta operation, protected-branch action, live funding, or hosted migration is included in this implementation record.
