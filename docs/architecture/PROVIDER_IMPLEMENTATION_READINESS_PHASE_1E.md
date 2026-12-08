# Phase 1E — Provider Implementation-Readiness Audit

**Status:** Readiness gate — repository review completed; live-database evidence and owner decisions remain outstanding  
**Branch:** `codex/simatu-work`  
**Parent:** `docs/architecture/PROVIDER_AND_SERVICE_DATA_MODEL.md`  
**Depends on:** Provider foundation Phases 1A–1D  
**Scope:** Cross-phase contract reconciliation, deployed-schema verification, authorization and RLS evidence, migration sequencing, discovery decoupling, and the first implementation slice.

## 1. Purpose and decision

Phase 1E is the final gate between the provider/service design and implementation. It does not authorize a broad implementation or a single all-domain migration. It establishes which decisions are stable, which repository defects are already known, which facts must be verified against the deployed Supabase database, and what the first safe vertical slice may contain.

**Current readiness decision: NOT READY for SQL or application implementation.**

The repository architecture is coherent enough to begin implementation planning, but the live database cannot be certified from repository files. The latest available live audit is historical context, not current deployment evidence. No migration should be drafted for application until the evidence package in Section 5 is collected and reconciled.

This phase itself creates no migration, endpoint, frontend code, RLS policy, live database object or data change.

## 2. Governing invariants — do not reopen during implementation

1. Each existing `public.stores` row remains the provider storefront/tenant identity.
2. `public.admins.store_id` remains the provider-admin tenant boundary. A client-supplied store ID is never proof of authority.
3. Simatu owns the current `public.marketplace_products` catalogue and product commerce.
4. Provider services are separate provider-owned records rooted at `stores.id`; they are not rows in `products` or `marketplace_products`.
5. Product orders, inventory and checkout remain separate from bookings, service requests, quotes, projects and recurring agreements.
6. `store_marketplace_categories` means provider service-category participation, not product-selling eligibility.
7. Public provider discovery requires an eligible provider profile, approved category participation, active/general-audience taxonomy and eligible published service records.
8. Provider discovery must not depend on legacy `public.products`.
9. `simatu_platform_services` remains Simatu's internal service catalogue and is not reused for provider services.
10. `store_product_listings`, third-party product sellers, seller inventory, seller fulfilment, commissions and settlement remain deferred.
11. Historical service engagements survive provider/service suspension, retirement and catalogue edits.
12. No service workflow implies payment collection or payment completion.

## 3. Cross-phase contract reconciliation

The following contracts must be implemented as one connected system, not as independently interpreted phase documents.

| Contract | Source phase | Required implementation invariant |
|---|---|---|
| Provider identity/profile | 1A | One profile per existing store; no automatic publication of Yotaabo or Poshies |
| Category participation | 1A | Provider requests; platform moderator approves; private moderation notes stay private |
| Service catalogue | 1B | Provider-owned service definitions; stable IDs; provider-scoped slugs; controlled lifecycle |
| Service pricing/media | 1B | Integer minor-unit amounts and explicit ISO currency; approved media identity; immutable historical price snapshots |
| Delivery configuration | 1C | Locations, coverage, people, resources and assignments remain tenant-consistent |
| Availability configuration | 1C | IANA timezone and deterministic local-time/DST rules; configuration is not a reservation |
| Booking/request operations | 1D | Separate workflows, explicit commands, transaction-time eligibility checks and concurrency protection |
| Quotes/projects/recurring | 1D | Immutable quote versions, explicit acceptance, bounded idempotent recurrence generation |
| Events and notifications | 1D | Append-only workflow events; transactional outbox; no duplicate side effects on retries |
| Public discovery | 1A–1B | Allowlisted public projection; no private contact, address, notes, tokens or operational data |
| Authorization | 1A–1D | Actor and tenant resolved server-side; deny by default; database constraints backstop API checks |

### 3.1 Decisions that must remain explicit

- `stores.is_active` is an independent hard gate; do not mirror it into profile status.
- Publishing a service does not bypass provider profile or category approval.
- A provider may have several approved categories but no more than one approved primary category.
- A service's subcategory must belong to its selected parent category.
- A service's published delivery modes must have the corresponding Phase 1C configuration.
- Provider personnel/resources are not dashboard admins unless a separately approved membership/authentication design is introduced.
- A booking/request UUID is not an authorization credential.
- Customer account linking remains optional; guest actions require purpose-bound, expiring, single-use or otherwise replay-protected credentials.
- Public provider contact disclosure and physical address disclosure are explicit opt-ins.
- Service price/currency, service terms, timezone and policy details must be snapshotted when accepted.

## 4. Repository audit findings

These findings are grounded in the current `codex/simatu-work` repository snapshot reviewed for this phase. They are not a statement about the live database.

### 4.1 Provider discovery is incompatible with the approved model

`netlify/functions/marketplace-businesses.mjs` currently:
- joins `store_marketplace_categories` to `stores`;
- joins legacy `public.products` using `store_id` and storefront slug;
- requires active, marketplace-visible, non-age-restricted product rows;
- returns a count of eligible legacy product listings.

This endpoint cannot discover a service-only provider with no legacy product rows. It also does not enforce the proposed profile publication state or reviewed category participation state. It must be replaced only after the provider/service tables and their publication rules exist. Do not temporarily treat category assignment alone as public eligibility.

**Required outcome:** provider discovery is based on published provider services and the full provider/category/service eligibility predicate. Product discovery remains a separate platform-owned query.

### 4.2 Admin authentication is a foundation, not a complete provider API policy

The inspected `netlify/functions/_shared/auth.mjs` contains `requireAdmin`, which:
- validates the Supabase user through the Auth user endpoint;
- resolves an active `admins` record;
- distinguishes `super_admin` from `store_admin`;
- rejects inconsistent store scope and inactive provider stores;
- checks the server-side admin session.

This is useful existing infrastructure. Each new provider endpoint must still define its operation-level authorization, tenant predicate and platform moderation policy. A successful `requireAdmin` call does not by itself authorize arbitrary access to a supplied `store_id`, another provider, private customer data or moderation actions.

Before implementation, inspect the complete helper and its callers, including session bootstrap behavior, error handling, role checks, and whether the database connection role can bypass RLS. Do not assume RLS is effective merely because it is enabled.

### 4.3 Existing product attribute migration defect must be isolated

Repository migration `20261127_001_product_attribute_engine_foundation.sql` constrains `product_attribute_definitions.scope` to `system`, `store`, and `product`, and defines an owner constraint under the name `product_attribute_definition_scope_owner`.

Migration `20261127_003_marketplace_attribute_scope.sql` drops and recreates that owner constraint to add `marketplace`, but does not update the separate scope CHECK constraint. The repository therefore contains a migration path in which `marketplace` is still rejected by the original scope constraint.

This is a known product-domain migration defect, not a provider-service dependency. Record and resolve it through a separately reviewed compatibility migration after checking the deployed constraints and current data. Do not fold a product attribute repair into the provider foundation migration without a deliberate dependency decision. Service catalogue attributes are not part of Phases 1A–1E.

The SQL/API attribute type vocabulary also uses `select` while the canonical domain vocabulary has used `single_select`. Any future compatibility adapter must be explicit and tested.

### 4.4 Store product listings migration remains prohibited for this phase

`database/migrations/20261127_006_store_product_listings_foundation.sql` creates a store-to-marketplace-product listing relationship. It is inconsistent with the current-phase provider-only storefront decision if deployed as an active commercial feature.

The migration is not part of this phase. Do not apply it, expose its table in APIs, or build provider product management around it. Future seller-owned product stores require a separate owner-approved phase.

### 4.5 Migration history cannot be inferred from filenames

The available audit history reports migration-directory divergence, duplicate timestamps and no confirmed migration ledger in the inspected schema. A migration filename or repository order is not proof that a migration has or has not been applied.

Before writing SQL:
- establish the actual migration runner and source directory used in deployment;
- inspect the Supabase migration ledger and any project-specific migration tracking;
- compare every relevant deployed object with the repository's intended definition;
- identify partially applied or manually created objects;
- produce a forward-only migration sequence with explicit prerequisites.

Never replay an old migration to make the database resemble the repository.

### 4.6 Media and audit infrastructure are unresolved dependencies

The provider specifications require stable media references and append-only moderation/operational events. The repository design history notes that the existing admin activity log has a narrow entity-type constraint and that media infrastructure must be inspected before foreign keys or public projections are selected.

Before implementation, identify:
- the canonical media asset table or storage identity;
- upload authorization, ownership and deletion semantics;
- whether public URLs are stable or signed/expiring;
- allowed MIME types, file size limits and image processing rules;
- existing audit/event tables, actor identity semantics and immutable-write guarantees;
- whether event records can be written atomically with domain changes.

Do not invent a media FK, reuse a product-only activity log without an explicit contract, or store arbitrary untrusted remote URLs as approved provider media.

## 5. Required live-database evidence package

**All evidence in this section must be freshly collected from the target Supabase project immediately before migration drafting.** The previously reported live row counts and schema are useful leads only; they are not current proof.

### 5.1 Migration and object inventory

Provide:
- active migration runner configuration and the exact directory it applies;
- migration ledger rows, including versions and names;
- table/view/materialized-view inventory for `public`;
- relevant enum/domain definitions;
- relevant function, trigger and sequence definitions;
- schema ownership and database role details used by Netlify functions.

At minimum include `stores`, `admins`, `admin_sessions`, `store_marketplace_categories`, `marketplace_categories`, `marketplace_subcategories`, media/storage metadata, audit tables, and any existing service-related tables.

### 5.2 Columns, constraints and indexes

For each relevant existing table, collect:
- column names, data types, nullability, defaults and generated/identity status;
- primary keys, unique constraints, CHECK constraints and foreign keys, including delete/update actions;
- indexes and partial-index predicates;
- triggers and their functions.

Specifically verify:
- actual `admins.role` and `admins.store_id` constraints;
- `stores.is_active` and provider store key structure;
- exact `store_marketplace_categories` primary/unique keys and current rows;
- category/subcategory parent integrity and publication/audience fields;
- product attribute scope constraints, including both the scope CHECK and owner CHECK;
- references to `products` that must remain operationally intact;
- whether any proposed Phase 1A–1D table already exists from a manual or partial deployment.

### 5.3 RLS and grants

For every relevant table and sequence, collect:
- RLS enabled/forced state;
- policies, command, roles, USING and WITH CHECK expressions;
- table and sequence grants for `PUBLIC`, `anon`, `authenticated`, service roles and the Netlify database role;
- table owner and whether the runtime role bypasses RLS or owns the table;
- default privileges affecting future tables.

The target posture is deny-by-default for direct browser access. Trusted server APIs must still enforce actor/tenant authorization explicitly. If a privileged server connection bypasses RLS, endpoint checks and SQL constraints become critical and must be tested as such.

### 5.4 Existing data and referential risk

Collect row counts and representative, non-sensitive integrity summaries for:
- stores and admins (including active/inactive and role/store combinations);
- category assignments and taxonomy status combinations;
- media and audit rows;
- legacy product dependencies and marketplace order/variant references.

Do not export customer contact data, secrets, tokens or private provider data into the audit report. Identify orphaned rows, duplicate candidates, invalid category links and rows that would violate proposed constraints.

### 5.5 Authentication and endpoint runtime

Verify:
- Supabase Auth user ID equals the expected admin primary key mapping;
- session table semantics, expiry and revocation behavior;
- whether `requireAdmin` is used consistently by protected endpoints;
- platform moderator role definition and whether additional roles exist;
- Netlify database connection role and transaction capabilities;
- secrets/environment names without exposing their values;
- request size, timeout and rate-limit protections for guest/customer endpoints.

### 5.6 Evidence acceptance

The evidence package is acceptable only when:
1. Every claimed deployed object is backed by live catalog output.
2. The migration ledger is reconciled with repository migration files.
3. RLS/grants are evaluated for the actual runtime roles, not just browser roles.
4. Existing data passes proposed constraints or has a documented remediation plan.
5. Any discrepancy has an explicit decision: preserve, migrate, backfill, quarantine or retire.
6. The owner approves the migration sequence and first vertical slice.

## 6. Implementation sequence after the gate

Do not combine all provider tables into one large migration. Use small, forward-only, independently verifiable slices.

### Slice 0 — Preflight and migration safety
- Complete Section 5 evidence.
- Confirm target project and database identity without disclosing secrets.
- Reconcile migration history.
- Confirm backup/restore and rollback strategy; database migrations should be forward-repaired rather than relying on destructive rollback.
- Record exact before-state queries and expected after-state assertions.

### Slice 1 — Provider foundation (Phase 1A)
- Add the provider profile extension and reviewed category participation contract.
- Preserve existing store IDs and category-association keys.
- Backfill existing providers only as unpublished drafts; no inferred public content.
- Add tenant-safe constraints, indexes, audit events and RLS/grants.
- Implement provider profile/category commands with explicit provider-vs-moderator authority.
- Add tests for cross-tenant access, moderation escalation, inactive stores, private-field leakage and public eligibility.

### Slice 2 — Service catalogue (Phase 1B)
- Add provider service definitions, prices and media association.
- Enforce tenant-safe service identity and taxonomy integrity.
- Implement named create/update/submit/approve/suspend/retire commands.
- Validate delivery model/mode and publication readiness.
- Keep service pricing in integer minor units with explicit currency.
- Add immutable audit events and public allowlisted service projection.

### Slice 3 — Delivery configuration (Phase 1C)
- Add locations, coverage, service people/resources, assignments, weekly availability and dated exceptions.
- Enforce same-provider composite references in the database.
- Validate address disclosure and private instructions.
- Test timezone/DST edge cases and readiness gates by delivery mode.
- Do not create bookable slots or claim capacity is reserved.

### Slice 4 — Narrow operational vertical slice (Phase 1D)
Do not implement all six service models simultaneously. The first operational release should select one narrow, owner-approved service model and delivery mode. The preferred engineering candidate is a single-provider, appointment-based booking with:
- one provider and one published appointment service;
- one supported delivery mode and one configured location or remote mode;
- explicit service duration, timezone and availability rules;
- guest contact capture with privacy/retention rules;
- transaction-time revalidation and database-enforced capacity protection;
- idempotent booking request/confirmation commands;
- immutable booking snapshots and append-only events;
- notification outbox written in the same transaction;
- no payment, deposit, refund or payout assumptions.

The appointment candidate is not a decision to force every provider into appointments. On-demand, consultation, project, recurring, accommodation and travel workflows remain separate follow-on vertical slices.

### Slice 5 — Discovery and experience integration
- Replace legacy-product-based provider discovery with eligible published provider services.
- Keep product discovery and product checkout unchanged as platform product flows.
- Build provider/service storefront interfaces against allowlisted APIs.
- Verify empty states for providers with no services, draft-only services, pending category review and suspended records.
- Add end-to-end tests proving a provider with zero legacy product rows is discoverable after all service eligibility gates pass.

## 7. Required security and correctness test matrix

| Area | Required negative/positive test |
|---|---|
| Tenant boundary | Provider A cannot read/write Provider B profile, service, location, person, resource or workflow |
| Role boundary | Store admin cannot approve own profile/category/service or moderate another provider |
| Platform authority | Super admin moderation is explicit, audited and cannot accidentally inherit provider tenant scope |
| Inactive state | Inactive store/profile/category/service blocks new public discovery and new engagements |
| Public projection | No admin email, private contact, private address, moderation note, customer contact or internal note leaks |
| Taxonomy | Inactive/restricted category and mismatched subcategory cannot publish |
| Service lifecycle | Client cannot directly set protected status or bypass review |
| Referential integrity | Cross-store composite FK violations fail at database level |
| Historical snapshots | Service edits/retirement do not rewrite prior bookings, accepted quotes or projects |
| Booking concurrency | Parallel requests cannot overbook a person/resource/service capacity |
| Idempotency | Retried commands do not duplicate bookings, quote acceptance, recurring occurrences or notifications |
| Time semantics | DST gaps/folds, timezone changes and exceptions are deterministic |
| Guest security | UUID guessing/replay/expired token cannot authorize customer record access |
| Product separation | Service workflows never create product order items or reserve product inventory |
| Migration safety | Re-running preflight is read-only; migration postconditions and constraints match expected state |

## 8. Migration and release rules

- All work remains on `codex/simatu-work`; never modify `main`.
- `beta` remains protected and must not receive merges without explicit owner instruction.
- Do not create a new branch for this work.
- No live migration is applied by Phase 1E.
- Never apply `20261127_006_store_product_listings_foundation.sql` as part of provider implementation.
- Do not replay old migrations based solely on filenames.
- Each implementation slice must have a migration review, before/after catalog checks, tenant/RLS tests and application regression tests.
- Existing product/order/inventory foreign-key history must be preserved.
- Report exact changed files, commit IDs, checks run and checks not run. Do not report a build or database verification as passed unless executed against the relevant target.

## 9. Owner decisions required before implementation

The following choices require explicit approval or evidence; do not silently invent defaults:

1. Confirm the target Supabase project/environment for the first migration.
2. Confirm whether the first public provider release requires provider profile moderation and service moderation as two separate approval steps (the current design says yes).
3. Confirm the first operational vertical slice: appointment booking is the proposed engineering candidate, not a blanket product decision.
4. Confirm the initial customer contact/guest-token and data-retention policy before storing operational personal data.
5. Confirm the canonical media asset identity and public/private storage behavior.
6. Confirm the audit/event storage contract and permitted actor types.
7. Confirm currency configuration and supported ISO 4217 currencies; never assume ZAR solely from deployment location.
8. Confirm whether any current providers need staff access beyond the existing `admins` model; do not add staff login as an implicit part of this phase.

## 10. Exit criteria

Phase 1E is complete as a design/readiness document. **Implementation readiness remains blocked** until:
- the live evidence package is supplied and reconciled;
- owner decisions in Section 9 are recorded;
- a concrete migration plan for Phase 1A is reviewed;
- RLS/grant behavior is proven for actual runtime roles;
- the initial API and test contracts are approved.

Once those conditions are met, the next task is to draft the Phase 1A migration and its tests only. Do not jump directly to Phase 1B–1D migrations or implement the full booking platform in one pass.

## 11. Verified repository snapshot details

The following implementation details were checked directly on `codex/simatu-work` while completing this readiness audit. They supplement the earlier repository review above.

### 11.1 Provider discovery query

The current `netlify/functions/marketplace-businesses.mjs` query joins `marketplace_categories`, `store_marketplace_categories`, `stores` and legacy `products`. It requires a product whose `store_id` matches the provider, whose `storefront` matches the store slug, and whose active, marketplace-visible and non-age-restricted flags pass. The returned count is a count of eligible legacy product rows.

This is a concrete blocker for the provider-first model: a provider with valid services but no legacy product rows cannot be returned. The query also has no provider-profile publication gate or reviewed category-participation state gate. Replace it only after Phase 1A and 1B schema and service publication contracts are implemented and verified.

### 11.2 Shared authorization helper

The current `netlify/functions/_shared/auth.mjs` `requireAdmin` helper performs remote Supabase user validation, extracts the Supabase `session_id` claim, resolves an active `admins` row, validates the role/store relationship, checks `admin_sessions` for an active non-revoked session and updates its heartbeat. The helper returns the authenticated admin and its server-resolved `store_id`.

This helper is the canonical starting point for protected provider endpoints. It does not remove the need for explicit per-operation authorization, tenant predicates, public allowlisted projections, RLS/grant verification or cross-tenant tests. Never accept a request-body `store_id` as authority.

### 11.3 Product API boundary

The current `netlify/functions/marketplace-products.mjs` operates on `marketplace_products`, product variants and marketplace product attribute values. It uses `requireAdmin` and an explicit `super_admin` check for administrative product listing. Keep this API and product commerce separate from provider service definitions and service operations.

The product API validates attribute data types using `select` and `multi_select` among its accepted values. The previously identified SQL mismatch between the original scope CHECK and the later owner CHECK must be fixed as a separate, evidence-backed product migration. Do not reuse the product attribute engine for provider service fields.

### 11.4 Migration and infrastructure separation

The repository contains a deferred `20261127_006_store_product_listings_foundation.sql` and an internal `20261127_007_simatu_platform_services_foundation.sql`. Neither is the provider service catalogue. The first remains prohibited in this phase; the second remains Simatu's internal services domain.

## 12. Historical live audit observations — not current certification

The most recent owner-provided live audit available during this documentation work previously reported:

- two provider stores (Yotaabo and Poshies);
- 18 marketplace categories and 87 subcategories;
- no rows in `store_marketplace_categories`;
- no rows in `marketplace_products`, product variants, product orders or product order items;
- no `store_product_listings` table;
- `stores` containing only identity/name/slug/active/created fields;
- an active unscoped super-admin and an inactive Yotaabo store-admin;
- no confirmed migration ledger in the inspected locations.

These are historical observations supplied from an earlier database inspection. They are not re-certified by this repository review and must all be queried again against the intended target project before migration drafting. In particular, re-check exact store UUIDs, active states, table columns, constraints, indexes, RLS, policies, grants, triggers, role ownership and all migration metadata. Do not backfill or publish a provider based solely on the historical row counts.

## 13. Phase 1E execution outcome and remaining gate

Repository review confirms the architectural blockers and the existing authentication foundation described above. It does not provide access to the current live Supabase catalog or prove the deployed runtime database role's RLS behavior.

Therefore the readiness status remains **BLOCKED for SQL and application implementation** until the live evidence package in Section 5 is freshly collected and reconciled. The recommended first implementation remains Phase 1A provider foundation only, with existing providers backfilled as draft and with no automatic public discovery. The first operational booking slice remains a later, separately approved decision.

No migration was written or applied, no application endpoint or frontend file was changed, and no live database was modified as part of this audit.
