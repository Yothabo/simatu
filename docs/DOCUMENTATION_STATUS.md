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
| Client discovery, trust, privacy and negotiation | `docs/product/CLIENT_DISCOVERY_TRUST_PRIVACY_AND_NEGOTIATION_MODEL.md` |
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


## 11. Service-only documentation reconciliation — 31 December 2026

The documentation reconciliation pass has inventoried the repository's 154 Markdown files and changed 146 files relative to the pre-reconciliation documentation baseline. The remaining 8 files were reviewed and retained because they are current design-system component contracts/templates, remote task-control instructions, or the already service-aligned platform data-governance draft. The pass includes canonical product and booking documents, finance approval draft, README, architecture/system boundaries, corporate governance clarifications, API/security/data standards, operations, release controls and design-system guidance.

### Important status distinctions
- Product and booking documents are current direction baselines pending owner approval; they do not prove implementation.
- The commission/wallet policy is Version 1 approval draft only. Its named document owner/approver, effective date, commission rate, travel/material treatment, PSP, fee treatment, voucher decision, wallet expiry/refund treatment and required legal/accounting reviews remain open as recorded in its sign-off table.
- Historical parent-company/store documents may remain for corporate or audit context. They do not create marketplace store, retail or provider-employment capabilities.
- Historical Vercel/Netlify migration material has explicit current runtime and deployment restrictions. It does not authorize hosted operations.
- Component-state documents were retained or terminology-aligned without changing component implementation.

### Verification limitations
This was a documentation-only GitHub change. No application source, database schema, migration, hosted data, credentials, Vercel settings, DNS, scheduled jobs or deployment configuration was changed. No tests, TypeScript check, build, runtime verification or database inspection was executed. Internal-link validation and full line-by-line legal/accounting review remain outstanding. Do not describe this pass as an implementation or production-readiness verification.

### Repository change record
- Branch: `codex/simatu-work`
- Pre-reconciliation baseline: `108110adc81ac780d86ee9db45df44f6d6422904`
- Reconciliation checkpoint: 31 December 2026; use the Git branch reference for the current head.
- Changes relative to baseline: 146 files.
- Markdown inventory: 154 files; 146 changed, 8 reviewed and intentionally retained unchanged.
- Protected `main` and `beta` were not used as work branches or targets.


## 12. Client discovery and trust model — 1 January 2027

A new product-direction baseline was added at `docs/product/CLIENT_DISCOVERY_TRUST_PRIVACY_AND_NEGOTIATION_MODEL.md`. It records guest-first discovery, progressive conversational registration, email-control verification, location and identity separation, service matching and fair provider exposure, client-controlled individual or multi-provider invitations, bounded client-side negotiation assistance, and two-sided verified reviews.

The product baseline and service lifecycle were reconciled to remove conflicting prohibitions against all negotiation assistance and to establish that distance is not an automatic exclusion. Identity/access, search/discovery, security and dispute governance documents now reference or contain service-specific addenda. Older retail-specific content remains historical and must not be used as active service-marketplace requirements.

This is documentation and task-governance work only. It does not implement authentication changes, provider matching, messaging, negotiation, reviews, address storage, data retention enforcement or booking workflows. It does not authorise hosted database changes, deployment, beta merge or production release. Legal review of POPIA and other applicable South African requirements remains necessary.
