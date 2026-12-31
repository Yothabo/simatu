# Simatu Documentation Reconciliation Plan

**Version:** 1.0 | **Status:** Active documentation maintenance plan | **Date:** 31 December 2026  
**Owner:** Platform Owner (assignment required)

## Objective
Make repository documentation consistent with Simatu's service-provider-only product direction without changing working application behaviour, database state, credentials, deployment configuration or protected branches.

## Authority
Use `docs/DOCUMENTATION_STATUS.md` as the status index, `docs/product/PRODUCT_AND_SCOPE_BASELINE.md` for product scope, `docs/product/SERVICE_BOOKING_LIFECYCLE.md` for service workflow and `docs/finance/COMMISSION_AND_PROVIDER_WALLET_POLICY.md` for the unapproved financial proposal.

## Reconciliation rules
1. Preserve generic technical controls that remain valid.
2. Mark product-retail/store-specific material historical or superseded; do not silently delete audit-relevant records.
3. Rewrite active operational instructions that assume products, stores, inventory, checkout, goods orders or refunds.
4. Do not assert implementation without source/schema/test evidence.
5. Do not implement financial behaviour from an approval draft.
6. Update links when documents are moved, renamed, superseded or removed.
7. Keep documentation-only work separate from code, database and deployment changes.
8. Retain existing repository and branch governance.

## Priority
1. Product scope and service lifecycle.
2. Decision register and platform decision history.
3. Architecture and data/API terminology.
4. Discovery and client/provider account standards.
5. Financial and payment standards.
6. Support, dispute, privacy and retention standards.
7. Roadmap, migration plan and operations runbooks.
8. Root documentation links and consistency validation.

## Acceptance criteria
- No active normative document describes Simatu as a retail/product-selling multi-store marketplace.
- Client service payments are consistently provider-direct.
- Provider commission is not represented as client checkout.
- Booking confirmation, completion, cancellation and dispute states are distinct.
- Financial approval draft is clearly unapproved and all open decisions appear in its sign-off table.
- Generic security, privacy, identity, transaction and release controls remain intact.
- Active links resolve.
- Implementation claims have evidence or are marked unverified.
- No code, migrations, hosted data, secrets, main or beta are changed.
