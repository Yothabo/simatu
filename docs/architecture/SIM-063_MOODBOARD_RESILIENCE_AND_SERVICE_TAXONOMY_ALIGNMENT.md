# SIM-063 — Moodboard Resilience and Service Taxonomy Alignment

**Status:** PLAN — awaiting owner review  
**Branch:** `codex/simatu-work`  
**Scope:** Service-only taxonomy, provider tenancy compatibility, and database-independent Moodboard discovery.

## 1. Objective

The customer Moodboard must always render its canonical service categories and 64-tile layout from application-owned static data. Database taxonomy is an optional source of managed metadata and service eligibility; it is not a prerequisite for rendering, category navigation, or the Moodboard shell.

The database must not silently enable categories, onboarding, publishing, or booking capabilities at launch. The provider/service model remains service-only.

## 2. Confirmed baseline

- The frontend already owns 18 canonical service categories, 173 subcategories, and a fixed 64-tile manifest.
- Before the UI maintenance fix, normal Moodboard rendering initialized with no categories, waited for `/api/marketplace-discovery-tiles`, and cleared its category list when the request failed or returned no rows.
- The discovery endpoint directly queries `service_taxonomy_categories` and `service_taxonomy_subcategories`; missing relations produce PostgreSQL `42P01` and an HTTP 500.
- The current UI maintenance change makes the local taxonomy and manifest immediately available, merges server metadata only when available, and preserves the local board on request failure.
- Migration `20261230_001` currently seeds both category and subcategory discovery/onboarding/publishing/booking flags as `TRUE`, contrary to disabled-by-default launch governance.
- Migration `20261230_002` establishes canonical providers and `provider_service_taxonomy_categories`, while retaining legacy `provider_categories`, `marketplace_category_id`, and `store_id` relationships.
- The prior read-only schema audit found the two canonical taxonomy relations absent and seven existing provider-service rows in draft state. No hosted schema or data was changed.

## 3. Proposed implementation

### A. Discovery endpoint fails soft

- Treat database-backed tile metadata as optional.
- On missing taxonomy relations or other database read failures, log a warning with the database error code and return HTTP 200 with `{ "tiles": [] }` and `Cache-Control: no-store`.
- Do not return a discovery-wide 500 solely because optional metadata is unavailable.
- Keep method validation and successful metadata response behavior unchanged.
- The frontend remains independently resilient to network failures; the endpoint fallback is an additional API contract, not the primary source of tiles.

### B. Canonical taxonomy launch defaults

- Seed all 18 categories and 173 subcategories with `discovery_visible=false`, `provider_onboarding_enabled=false`, `service_publishing_enabled=false`, `booking_request_enabled=false`, `waitlist_enabled=false`, and `negotiation_enabled=false`.
- Preserve the existing `ON CONFLICT` behavior for operator-controlled capability flags: a migration rerun may refresh canonical names, descriptions and sort order, but must not overwrite explicit launch decisions.
- Keep all canonical categories/subcategories in the schema even while their launch capabilities are disabled.
- Leave activation to explicit administrative governance, not migration seeding.

### C. Provider tenancy and legacy compatibility

- Keep `providers` as the canonical service-provider identity and `provider_service_taxonomy_categories` as canonical service-category participation.
- Keep legacy `provider_categories` and `marketplace_category_id` only as compatibility records while their dependants are audited and migrated.
- Retain legacy `store_id` mappings and ownership constraints until all provider, service, availability, assignment, and booking paths have moved to canonical provider identity.
- Do not drop or rewrite existing provider, service, booking, or audit records.
- Do not infer a canonical service classification from a product-only legacy category. Map only exact, reviewed service-taxonomy slug matches; unmatched draft services remain draft and unmapped.

### D. Customer-visible behavior

- The local catalogue remains the source of truth for category and tile availability.
- Server metadata may decorate existing local tiles but may not remove categories or subcategory tiles.
- Provider listings and booking eligibility remain independently governed by provider approval, taxonomy capability flags, and published service state.
- A provider-discovery failure may affect provider results inside a selected category; it must not blank the Moodboard or its category navigation.

## 4. Verification plan

1. Run the full TypeScript, architecture, production build and unit-test suite.
2. Verify the Moodboard component tests cover:
   - full local category catalogue when the API returns an empty list;
   - full local category/subcategory catalogue when the API returns only a partial set;
   - full 64-tile local board when the taxonomy endpoint rejects or returns an error;
   - no full-screen discovery-unavailable state on taxonomy metadata failure.
3. Review migration seed statements to confirm all six capability flags default to false for new rows and operator-controlled flags are not overwritten on conflict.
4. Review migration 002 compatibility mappings and ensure no legacy product-category relation becomes a prerequisite for service discovery or provider ownership.
5. Run the Supabase schema audit read-only. Do not apply DDL/DML as part of this plan.
6. Review the final diff and confirm no deployment, production configuration, or protected-branch operation occurred.

## 5. Approval and safety boundaries

- The UI-only Moodboard resilience change is handled through the standing `SIM-UI` maintenance lane; it does not change SIM-063's backend/database scope.
- SIM-063 implementation is limited to the reviewed migration and discovery-handler changes plus documentation.
- No migration execution, hosted database writes, category activation, provider publishing activation, deployment, or beta/main operation is included.
- Applying the corrected migration to the previously inspected Supabase test project requires a separate, explicit owner authorization naming that target.
