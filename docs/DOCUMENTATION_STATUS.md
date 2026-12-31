# Simatu Documentation Status

**Baseline:** 31 December 2026 | **Branch:** codex/simatu-work  
**Status:** Documentation reconciliation baseline. This is not a claim that every capability is implemented or verified.

## 1. Current product authority
Simatu's current product direction is a service-provider-only marketplace. Product scope: `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`. Booking workflow: `docs/product/SERVICE_BOOKING_LIFECYCLE.md`. Commission/wallet: `docs/finance/COMMISSION_AND_PROVIDER_WALLET_POLICY.md`, an approval draft that is not implementation-authorising.

## 2. Explicit exclusions
Goods/product catalogues, retail listings, storefronts, stores, suppliers, procurement, inventory, carts, goods checkout, marketplace goods orders, goods fulfilment, retail refunds and platform collection of client service payments are out of scope. Historical documents describing them are not active requirements.

Commissioned tailoring, alterations, repairs and making-to-order may be services. Ready-made goods sales are excluded.

## 3. Status classes
- **Current baseline:** describes current direction with stated approval caveats.
- **Approval draft:** requires named approval and effective date.
- **Implementation standard:** technical control for a capability when present.
- **Historical/superseded:** retained for traceability, not active requirements.
- **Unverified:** implementation status not established by source/schema/test evidence.
- **Deferred:** intentionally not in current implementation sequence.

## 4. Canonical documents
| Domain | Authority |
|---|---|
| Product scope | `docs/product/PRODUCT_AND_SCOPE_BASELINE.md` |
| Service lifecycle | `docs/product/SERVICE_BOOKING_LIFECYCLE.md` |
| Commission/wallet | `docs/finance/COMMISSION_AND_PROVIDER_WALLET_POLICY.md` |
| Architecture | `docs/architecture/SYSTEM_ARCHITECTURE.md`, `APPLICATION_ARCHITECTURE.md` |
| Data | `docs/architecture/DATA_ARCHITECTURE.md` |
| API | `docs/architecture/API_ARCHITECTURE.md` |
| Security | `docs/architecture/SECURITY_ARCHITECTURE.md` |
| Identity/access | `docs/identity-access/IDENTITY_AND_ACCESS.md` |
| Discovery | `docs/implementation/SEARCH_AND_DISCOVERY_STANDARDS.md` |
| Transactions | `docs/implementation/TRANSACTION_INTEGRITY_AND_IDEMPOTENCY_STANDARDS.md` |
| Disputes | `docs/governance/PLATFORM_DISPUTE_COMPLAINT_AND_APPEAL_RESOLUTION_POLICY.md` |
| Release | `docs/implementation/RELEASE_MANAGEMENT_AND_DEPLOYMENT_PROCEDURE.md` |

## 5. Legacy documentation
Multi-store, product-selling, inventory and checkout specifications are historical unless explicitly re-approved. Preserve audit-relevant material, mark it superseded and remove it from active navigation/dependencies. Generic security, privacy, identity, accessibility, testing, transaction-integrity, deployment and governance controls remain applicable where relevant.

## 6. Evidence discipline
A requirement is not proof of implementation. Claims require source paths, schema/migration evidence, automated tests or operational verification. Where these were not inspected, status remains unverified.

## 7. Reconciliation checklist
1. Classify all Markdown documents by domain and status.
2. Resolve links to deleted/superseded commerce documents.
3. Remove retail dependencies from active roadmap and migration sequencing.
4. Align payment/financial standards with client-direct/provider-funded boundary.
5. Align discovery, client/provider accounts and support with service lifecycle.
6. Preserve independent corporate governance only where applicable to platform owner.
7. Validate internal links, terminology and cross-document rules.
8. Keep code, schema and hosted behaviour unchanged during documentation-only work unless separately authorised.

## 8. Change control
A document is authoritative only through its approval process. Conflicts require a recorded owner decision. Approval drafts do not authorise implementation, production deployment or financial activation.


## 9. Historical validation and handover evidence

The previous 27 December 2026 documentation checkpoint recorded 208 unit tests and 29 direct PostgreSQL integration tests passing, 237 combined tests, TypeScript validation passing, a production build passing with bundle-size warnings, and `git diff --check` passing. These are historical results only. They do not validate the current branch head or current service-only behaviour and must not be represented as current verification without rerunning the checks.

The previous checkpoint also recorded outstanding API-handler-to-PostgreSQL integration, authentication/permission, cross-store isolation, catalogue CRUD, performance, concurrency, storefront regression and documentation reconciliation work. Product/storefront-specific items are now superseded by the service-only baseline; generic integration, authentication, isolation, performance, concurrency and regression obligations remain relevant where they apply to current service workflows.

Earlier 27 December multi-store/product-selling decisions and the beta-to-production deployment description are superseded by the 31 December service-only product direction and current repository governance. Never use the historical branch table as an instruction. Follow `AGENTS.md` and current owner instructions for branch/deployment restrictions.

## 10. Current reconciliation checkpoint

On 31 December 2026, the service-only product baseline, service booking lifecycle, commission/wallet approval draft, documentation status index and reconciliation plan were added. High-impact legacy decision, roadmap, migration, architecture, discovery, payment, support, privacy and operations documents received explicit scope authority notices or current service-only addenda. The change is documentation-only. No source code, database schema, migration, hosted data, secrets or deployment configuration was changed. No tests/build were run as part of this documentation update.
