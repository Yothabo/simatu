# Commission and Provider Wallet Policy — Version 1 Approval Draft

**Document ID:** SIM-FIN-POL-001 | **Version:** 1.0 — Approval Draft  
**Status:** Not implementation-authorising  
**Document owner:** Platform Owner — name required  
**Approver:** Authorised Business/Platform Approver — name and authority required  
**Prepared:** 31 December 2026 | **Effective date:** Only after formal approval  
**Supersedes:** Working proposals, including Version 2.2, only upon approval.

## 1. Commercial boundary
Providers independently set prices and deliver services. Clients pay providers directly. Simatu does not receive, hold, split or settle client service payments. Provider commission is a separate provider-to-platform obligation. Wallet credit is not client money.

## 2. Commission
Proposed formula: **Commission = accepted service price × approved commission rate.** The base is accepted service price, not remaining wallet balance. Disclose commission before confirmation and snapshot accepted price, rate, amount, rounding rule and policy version on the booking.

Price changes require both parties' recorded agreement. Increases require sufficient additional available credit before changed terms are confirmed. Decreases release excess hold. Post-settlement changes require authorised auditable adjustment.

## 3. Confirmation and free allowance
A booking is Confirmed only when the client accepts the current offer and either full applicable commission or one eligible free-booking slot has been atomically reserved. An offer is not a booking. Insufficient credit means Awaiting Top-up, not Confirmed.

Proposed Awaiting Top-up expiry: 30 minutes. Tell the client the booking is not confirmed; after expiry, fresh acceptance is required.

Proposed allowance: first 10 qualifying completed bookings per provider account; repeat clients count. Reserve one slot at confirmation. Completion consumes it. Cancellation/expiry without service returns it. Established non-delivery reversal restores it.

## 4. Wallet ledger
Use an append-only ledger; derive balances from entries. Distinguish available, held, pending top-ups, lifetime top-ups, lifetime commission charged, lifetime commission released and authorised adjustments/reversals.

Hold moves available to held. Settlement moves held to commission charged atomically. Release moves held to available. Charged/released are transaction totals, not spendable balances.

Illustration only: 10% of R300 is R30. With R100 available, confirmation gives R70 available and R30 held; settlement charges the R30. Simatu never receives the R300 service payment. Prevent concurrent double reservation and duplicate retry effects. Ordinary negative wallet balances are not proposed.

## 5. Completion and silence
Proposed client response period after provider completion report: 48 hours. If client reports non-completion first, proposed provider response: 48 hours.

If neither party responds after expected completion, notify both, remind and issue final notice. Proposed seven-calendar-day period follows final notice; then held commission may be provisionally charged. This is not proof of delivery. Label the charge provisional and make it reversible.

## 6. Evidence and consistent burden
Same standard for delivery disputes, non-delivery claims and reversal requests:
1. The party asserting delivery/non-delivery provides a specific statement of what happened and when.
2. Notify the other party and allow a proposed five-calendar-day response.
3. Assess both accounts and relevant booking records consistently.
4. Neither role nor silence alone proves delivery, non-delivery or fault.
5. If neither account is sufficiently supported, do not retain commission for an unestablished service: release hold or reverse charge and restore provider credit.
6. If delivery is sufficiently supported, commission may be charged/retained; if non-delivery is sufficiently supported, release/reverse.

A contest identifies booking, relevant event/date, agreed service and precise disagreement, and supplies reasonably available supporting information or explains its absence. Empty, irrelevant or conclusory objections do not pause settlement.

A specific allegation does not automatically pause settlement. An authorised reviewer assesses whether it is sufficiently credible to open a formal dispute and records reasons. Accepted formal review pauses ordinary settlement; intake is not a final finding.

Proposed formal-dispute long-stop: 14 calendar days from opening. If no supported outcome, release hold or reverse charge. Extension requires documented reason, notice to both parties and authorised approval; no indefinite hold. Repeat unsupported claims/reversals and suspicious paired activity are review signals, not proof or automatic grounds to retain commission.

## 7. Reversal deadline
Either party may request review within 14 calendar days after provisional charge. Give the other party the response period in Section 6. Proposed decision deadline: seven calendar days after that response period closes. Issue reasoned decision and notify both parties. If missed, automatically reverse provisional charge and restore provider credit. Any later supported adjustment requires separate notice, authorisation and ledger record, subject to law.

## 8. Cancellation
Mutual pre-service cancellation: release hold. Established non-delivery: release/reverse. One-sided/disputed cancellation: Cancellation Unconfirmed; preserve statements/evidence and notify both; no automatic charge or release as if mutual. Unresolved matters follow evidence/long-stop rules. No provider cancellation penalty proposed at launch. No client cancellation fee (Simatu does not collect client service payments). Three or more same-pair cancellations in rolling 90 days is a review signal only.

## 9. Top-ups and financial controls
Credit only after authoritative PSP confirmation and reconciliation. Distinguish pending, failed, reversed and disputed top-ups. Chargebacks are separate ledger events.

Potential South African methods: Capitec Pay, supported Pay by Bank/instant bank payment, local cards and reconciled EFT. Verify provider availability, merchant eligibility, pricing, settlement, refund capability and contract. No PSP/method is selected here.

Simatu absorbing ordinary top-up fees is proposed, subject to commercial/accounting approval. Exceptional recovery after a chargeback after credit was spent requires legal/accounting review. No ordinary negative balance.

## 10. Records and professional review
Every movement needs unique reference, timestamp, amount, currency, type, source, booking/top-up reference, actor and reason. Adjustments preserve original entries and authoriser. Restrict and log admin access; reconcile reports to ledger and PSP records.

Before implementation approval, South African legal/accounting reviewers assess CPA implications, wallet classification/safeguarding/expiry/refunds, payment-services obligations, commission disclosure, VAT/tax invoices, provisional charging/reversal, cancellation terms, POPIA/evidence retention and accounting treatment. No wallet expiry/forfeiture rule is approved. Do not claim credit is non-refundable before review.

## 11. Consolidated sign-off and open decisions

| ID | Decision | Draft position | Required approval/review | Status |
|---|---|---|---|---|
| D01 | Commission basis | Accepted service price, not wallet balance | Business owner | Approved direction |
| D02 | Commission rate | No rate fixed; 10% illustrative only | Business owner | Open |
| D03 | Rounding | Nearest cent, half-up | Accounting | Open |
| D04 | Commissionable components | Travel, materials, call-out fees, discounts and extras | Business + accounting | Open |
| D05 | Free allowance | First 10 qualifying completed bookings per provider; reserve at confirmation; repeat clients count | Business owner | Proposed |
| D06 | Awaiting Top-up | 30-minute expiry; fresh acceptance after expiry | Product owner | Proposed |
| D07 | Completion response | 48-hour response periods | Business + legal | Proposed |
| D08 | Silence procedure | Notices, final notice, seven-calendar-day period, reversible provisional charge | Business + legal | Requires approval |
| D09 | Evidence standard | Same standard for delivery/non-delivery/reversal; unsupported outcome means release/reversal | Business + legal | Requires approval |
| D10 | Contest intake | Specific credible statement; reviewer screening; contest alone does not pause settlement | Business + legal | Requires approval |
| D11 | Dispute long-stop | 14 calendar days from formal dispute opening | Business + legal | Requires approval |
| D12 | Reversal deadline | Seven calendar days after response period; missed deadline reverses provisional charge | Business + legal | Requires approval |
| D13 | Cancellation response | Cancellation Unconfirmed unless mutual or evidence-supported; exact window | Business owner | Open |
| D14 | Provider cancellation penalty | None at initial launch | Business owner | Proposed |
| D15 | Client cancellation fee | Excluded at launch | Business + legal | Proposed |
| D16 | Repeat-cancellation review | Three same-pair cancellations in 90 days as signal only | Trust & Safety/business | Proposed |
| D17 | PSP and methods | Select contracted South African PSP/methods after due diligence | Business + finance + technical | Open |
| D18 | PSP fee treatment | Simatu absorbs ordinary top-up fees | Business + finance | Open |
| D19 | Vouchers | Whether to offer and denomination structure | Business + finance + legal | Deferred |
| D20 | Wallet expiry/refunds | No forfeiture until legal/accounting review | Legal + accounting | Deferred |
| D21 | Negative balances/chargebacks | No ordinary negative wallet; exceptional recovery requires approval | Finance + legal | Open |
| D22 | VAT/tax/invoicing | Confirm commission tax treatment and documents | Accounting/tax adviser | Mandatory review |
| D23 | POPIA/evidence retention | Confirm lawful basis, retention, access and deletion | Privacy/legal owner | Mandatory review |
| D24 | Document owner | Enter accountable role-holder | Platform Owner | Required |
| D25 | Approver and authority | Enter authorised approver and authority | Platform Owner | Required |
| D26 | Effective date | Enter only after approvals | Document owner | Required |

## 12. Formal sign-off
**Document owner:** Name/role: __________ Decision: Approve / Reject / Return for revision. Signature: __________ Date: __________

**Business approver:** Name/role/authority: __________ Decision: Approve / Reject / Return for revision. Signature: __________ Date: __________

**Legal review:** Reviewer/firm: __________ Scope/outcome/conditions: __________ Date: __________

**Accounting/tax review:** Reviewer/firm: __________ Scope/outcome/conditions: __________ Date: __________

**Effective date once approved:** __________

## 13. Version history
| Version | Date | Change | Status |
|---|---|---|---|
| 1.0 | 31 December 2026 | Consolidates commission, wallet, confirmation, evidence, silence, reversal and approval controls | Pending approval |

**End — approval draft only.**
