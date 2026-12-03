# Phase 1A — Provider Foundation Specification

**Status:** Design specification — ready for owner review before migration drafting  
**Branch:** `codex/simatu-work`  
**Parent:** `docs/architecture/PROVIDER_AND_SERVICE_DATA_MODEL.md`  
**Scope:** Provider profile lifecycle, category participation, publication eligibility, administrator authorization and audit requirements.

## 1. Objective and non-goals

Phase 1A establishes the trust and publication boundary for service-provider storefronts. It does not implement the service catalogue or booking engine.

The governing ownership model remains:

- `stores` is the provider tenant identity.
- `store_provider_profiles` is the proposed public-facing profile extension; it does not replace `stores`.
- `admins.store_id` remains the provider dashboard authorization boundary.
- `store_marketplace_categories` records a provider's participation in Simatu's platform taxonomy. It does not grant product-selling rights.
- Services will be provider-owned records in a later phase.
- `marketplace_products` remains Simatu-owned product inventory and commerce.
- `products` is legacy product infrastructure and is not a provider eligibility signal.

Out of scope: staff login/membership, provider verification/KYC, payments/payouts, product seller listings, service catalogue CRUD, bookings, availability and live database changes.

## 2. Findings from the current repository design

The current branch's existing foundations establish the following:

1. `stores` has a stable UUID, name, unique slug, active flag and creation timestamp. It is protected by RLS and has browser-role privileges revoked.
2. `admins` has `store_id`, `is_active`, roles `super_admin` and `store_admin`, and a role/store consistency check. A super admin has no store assignment; a store admin must have one.
3. `requireAdmin` validates the Supabase user remotely, resolves an active admin row, checks provider-store activity for store admins, and verifies the application session. It returns the authoritative `store_id` and `store_slug`.
4. `canAccessStore` grants super admins broad access and compares a store admin's assigned slug to the requested storefront. Endpoint authorization must still apply this helper or an equivalent explicit tenant check.
5. `marketplace_categories` is platform-owned taxonomy and has active/publication/audience controls. `store_marketplace_categories` currently has only `store_id`, `marketplace_category_id`, `created_at` and a composite primary key.
6. The current `marketplace-businesses.mjs` public discovery query still joins legacy `products`. This is incompatible with the provider-first model and must be replaced when the provider/service discovery phase is implemented.
7. The existing admin activity log's entity-type constraint was explicitly limited to `product`, `order` and `admin` in the admin lifecycle foundation. Provider moderation events cannot be written there until the event contract and constraint are deliberately extended.

These are repository/migration-source findings. They are not a substitute for re-reading the live database's deployed constraints, grants, indexes, policies and actual column definitions immediately before drafting/applying SQL.

## 3. Provider profile contract

### 3.1 Proposed record

Create one `store_provider_profiles` row per provider tenant, keyed by `store_id`:

| Field | Contract |
|---|---|
| `store_id` | UUID primary key; FK to `stores(id)`; restrict deletion |
| `display_name` | Required public-facing name; 1–120 trimmed characters |
| `short_description` | Optional card/search summary with bounded length |
| `description` | Optional long-form public description |
| `logo_media_id`, `cover_media_id` | Nullable references only if the existing media system provides a stable, validated asset identity |
| `contact_email`, `contact_phone` | Private by default; public projection requires explicit opt-in |
| `website_url` | Optional validated HTTPS URL; do not permit arbitrary script/data schemes |
| `public_contact_enabled` | Boolean, default false |
| `profile_status` | `draft`, `pending_review`, `published`, `suspended`, `retired` |
| `created_at`, `updated_at` | Database-managed timestamps |

The profile must not duplicate login credentials, admin email, or the provider's legal verification documents. It is a public business presentation record, not a verified legal identity.

### 3.2 Lifecycle and permitted transitions

- `draft → pending_review`: provider administrator submits a complete profile.
- `pending_review → published`: authorized platform moderator approves.
- `pending_review → draft`: moderator returns it for correction; record a private reason.
- `pending_review → suspended`: moderator blocks review/publication pending investigation.
- `published → suspended`: authorized platform moderator suspends public visibility.
- `suspended → pending_review`: provider submits requested corrections; approval is required again.
- `published → retired`: platform moderation or a controlled provider closure workflow retires the profile.
- `retired` is terminal for the first implementation. Reopening requires an explicit platform-admin workflow, not a direct status edit.

Provider administrators may edit their own draft and submit it. After submission, edits that affect public claims should return the profile to `pending_review` or a revision-required state; they must not silently alter an approved public profile. The first implementation should use the simpler rule: any substantive edit to a published profile returns it to `pending_review`, removing it from public discovery until re-approved.

The existing `stores.is_active` remains an independent hard operational gate. Do not mirror it into profile status or automatically flip it when a profile is reviewed. A provider is unavailable if either the store is inactive or the profile is not published.

### 3.3 Existing provider migration behavior

Existing Yotaabo and Poshies store rows must not be automatically marked published. If profile rows are backfilled for them, initialize them as `draft` pending owner-provided profile content and review. No public listing should be created from placeholder data.

## 4. Provider category participation

### 4.1 Participation record

Extend the existing `store_marketplace_categories` relationship; do not create a second provider-category join table.

Add the following reviewed workflow fields:

| Field | Contract |
|---|---|
| `participation_status` | `requested`, `approved`, `rejected`, `suspended`; default `requested` |
| `is_primary` | Boolean default false; at most one approved primary category per provider |
| `requested_at` | Set on first request and refreshed only by an explicit resubmission |
| `reviewed_at` | Nullable; set when a moderator approves/rejects/suspends |
| `reviewed_by` | Nullable FK to `admins(id)`; moderator identity |
| `review_note` | Private moderation note; never returned by public APIs |
| `created_at` | Preserve existing timestamp |

Preserve the existing composite primary key `(store_id, marketplace_category_id)`. Do not add duplicate rows to represent status history. If a category is rejected, the same association can be resubmitted through an explicit transition and the audit log preserves prior decisions.

### 4.2 Rules

- New participation starts as `requested`; provider-side clients cannot set `approved`.
- Only an active platform moderator/super admin may approve, reject or suspend a participation.
- Provider administrators may request, withdraw a pending request, or resubmit a rejected request for their own tenant.
- A suspended participation cannot be made public by changing the provider service record.
- A primary category must be approved and active. Enforce one primary approved category per store with a partial unique index; verify actual PostgreSQL support and existing data before migration.
- A provider may participate in multiple approved categories.
- The category must itself be active, published and general-audience for public discovery.
- A category relationship grants permission to submit services under that category. It does not publish a provider profile or any service.
- Every service's category/subcategory must match the platform taxonomy relationship and the provider's approved category participation.
- Restricted/age-gated categories are excluded from the initial provider discovery path. They require a separately approved policy and age-verification design.

### 4.3 Review history

Every request, resubmission, approval, rejection and suspension must create an immutable moderation event containing actor, provider, category, previous status, new status, timestamp and private reason where supplied.

Do not rely on `review_note` as the only audit trail because it represents the latest state, not the decision history.

## 5. Provider administrator authorization

Retain the current administrator identity model for this phase:

- A `store_admin` is scoped to exactly one non-null `store_id`.
- A `super_admin` has a null `store_id` and can perform platform moderation only through explicit privileged endpoint checks.
- An inactive admin is denied regardless of role.
- An inactive store blocks provider-admin access and public discovery.
- A provider administrator must never choose the effective `store_id` from request JSON, query parameters or a route slug. Resolve it from the authenticated admin row.
- A platform admin may specify a target provider only on an endpoint whose operation explicitly permits cross-tenant moderation.
- All update/delete SQL must include the authoritative tenant predicate, or first lock and verify the target row's `store_id` within the same transaction.
- Public discovery uses a strict allowlisted projection. It must not return private contact fields, moderation notes, internal IDs for staff, admin data, or unpublished content.
- Do not grant browser clients direct write access to profile/category workflow tables. Keep writes behind authenticated Netlify functions using the existing server-side database connection pattern.
- RLS remains enabled and browser roles remain denied unless a future reviewed policy explicitly requires otherwise. Do not treat RLS alone as a substitute for endpoint authorization.

The current `canAccessStore` helper compares slugs. New provider endpoints should prefer immutable UUID tenant checks after resolving the target provider; slugs are routing identifiers, not authorization credentials.

## 6. Public discovery eligibility

A provider appears in a category result only when every condition is true:

1. `stores.is_active = true`.
2. A `store_provider_profiles` row exists with `profile_status = 'published'`.
3. The requested `store_marketplace_categories` row exists with `participation_status = 'approved'`.
4. The platform category is active, published and `audience_policy = 'general'`.
5. At least one service belonging to that provider is published and eligible in the requested category.
6. The provider service's category and subcategory are active/published and correctly related.
7. No provider, profile, category participation or service suspension/retirement gate applies.

The public response should include only the fields needed for discovery: provider display name, public slug, approved public description/media references, public contact only when opted in, category identity, and a count of eligible published services if useful.

The query must not join `public.products`, `marketplace_products`, inventory or product orders to decide whether a provider is discoverable. Product availability and provider service availability are independent.

Until the provider service catalogue exists, the new eligibility query cannot be enabled. Do not temporarily substitute legacy products or treat an empty service catalogue as proof that a provider has no services.

## 7. Audit and moderation event contract

Reuse the existing admin activity/audit infrastructure only after verifying its actual deployed schema and extending its entity-type contract deliberately. The migration source currently constrains the entity type to `product`, `order` and `admin`.

Required event types include:
- `provider.profile_submitted`
- `provider.profile_approved`
- `provider.profile_returned`
- `provider.profile_suspended`
- `provider.profile_retired`
- `provider.category_requested`
- `provider.category_approved`
- `provider.category_rejected`
- `provider.category_suspended`

Events must record the authenticated actor ID, actor email snapshot if the existing audit schema requires it, target provider UUID, category UUID where applicable, before/after status and timestamp. Moderation notes are private. Do not store credentials, access tokens or unnecessary customer data in audit metadata.

If the existing audit table cannot safely express these fields or has retention/permission limitations, introduce a dedicated append-only provider moderation event table rather than weakening the existing audit model.

## 8. Migration design requirements — not yet authorized for application

Before drafting SQL, re-read the live database for:

- Exact `stores`, `admins`, `marketplace_categories` and `store_marketplace_categories` columns, types, defaults and nullability.
- All primary, unique, check and foreign-key constraints on those tables.
- Existing indexes, including partial indexes and their predicates.
- RLS enabled/forced state, policies and grants for `PUBLIC`, `anon`, `authenticated` and backend roles.
- Existing provider/category rows and duplicate or invalid data.
- Exact `admin_activity_log` schema, entity-type checks, indexes and retention/access controls.
- Existing media/storage tables and stable media reference types before adding media FKs.
- Current deployment migration history and the actual migration runner convention. The repository has both `database/migrations` and `supabase/migrations`; do not assume either directory alone describes deployed state.

The migration must be additive and safe for existing tenants. It must not rename/drop `stores`, rewrite admin identities, delete legacy products, or apply the deferred `store_product_listings` migration.

Do not automatically publish Yotaabo or Poshies. Backfill profiles as drafts only if owner-approved content is available; otherwise leave profile creation to the provider onboarding workflow.

## 9. Phase 1A acceptance criteria

Phase 1A is ready for migration drafting only when:

- [ ] Provider profile fields and public/private disclosure rules are approved.
- [ ] Profile lifecycle and edit/re-review behavior are approved.
- [ ] Category participation states and permitted transitions are approved.
- [ ] Primary category rule is approved.
- [ ] Platform moderation authority is explicit.
- [ ] Provider admin tenant authorization rules are explicit.
- [ ] Public discovery gates are accepted and no longer depend on legacy products.
- [ ] Audit event contract is compatible with the deployed audit table or a dedicated table is selected.
- [ ] Live schema, constraints, indexes, RLS and grants have been re-read.
- [ ] Migration ordering and deployment path are confirmed.

## 10. Next implementation phase

After Phase 1A approval, draft a single additive Provider Foundation migration that creates the profile extension, adds category participation review fields and indexes, establishes safe constraints and RLS/privilege boundaries, and extends or introduces provider moderation audit records.

Do not create service catalogue, booking, availability, quote, payment or seller-listing tables in that migration. Those belong to later phases.
