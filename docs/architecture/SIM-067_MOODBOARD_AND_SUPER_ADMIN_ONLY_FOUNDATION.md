# SIM-067 — Moodboard and Super Admin Only Foundation

**Status:** IMPLEMENT — orphaned legacy code and architecture artifacts removed; verification in progress
**Branch:** `codex/simatu-work`
**Product boundary:** Kinetic Moodboard taxonomy and one platform Super Admin only.

## 1. Required end state

The only active Simatu product capabilities are:

1. The Moodboard, with its locally bundled 18 categories, 173 subcategories, images, search, tile layout and category navigation.
2. One platform Super Admin with secure Supabase authentication, application-session verification, heartbeat, logout and password recovery/update.
3. The minimum Super Admin tools to manage Moodboard categories, subcategories and their images, plus essential admin security/activity audit.

Client/provider identity, screens, profiles, enquiries, communications, provider discovery, services, bookings, reservations, availability, deposits, payments, commissions, notifications and all other workflows are deferred. They must not remain as dormant or callable runtime capabilities. They will be designed separately after this foundation is stable.

## 2. Verified hosted database state

The active project was reconfirmed as `tudcfupmilawoakmsrum` (Simatu, `eu-west-1`, `ACTIVE_HEALTHY`). Read-only inspection confirms:

- Exactly six public application tables: `admins`, `admin_sessions`, `admin_activity_log`, `moodboard_categories`, `moodboard_subcategories`, `moodboard_content_media`.
- 18 Moodboard categories and 173 Moodboard subcategories.
- One active global Super Admin row and one matching Supabase Auth user.
- 55 active Super Admin application sessions and 70 administrator audit events.
- Zero unexpected public tables and no private application tables.
- No public application functions or non-internal triggers.
- Public policies are limited to Super Admin self-read and public read of active Moodboard categories/subcategories.
- One retained `moodboard-media` bucket with zero objects; no Storage objects remain.

The hosted schema/data reset and legacy storage deletion are already complete. SIM-067 must not repeat DDL/DML or delete the retained Moodboard bucket. Only read-only post-reset verification is required.

## 3. Runtime allowlist

### Keep
- `src/domain/marketplace/service-taxonomy.ts`: the local canonical Moodboard category/subcategory catalogue.
- `src/systems/homepage/discover/`: Kinetic Moodboard, search, local manifest, tile physics and navigation.
- `src/systems/homepage/pages/DiscoveryPage.tsx` and the minimal design-system styles required by the Moodboard.
- `src/features/admin/`, `src/pages/admin/` and the minimum shared UI needed for Super Admin login and taxonomy/media management.
- `src/pages/UpdatePassword.tsx` for Super Admin password recovery/update only.
- `api/admin.mjs`, `api/admin-moodboard.mjs`, `api/core.mjs` and their corresponding Moodboard/admin server handlers.
- The global `scrollbar-gutter: stable;` rule.
- Existing security, TLS and request-adapter infrastructure required by those routes.

### Remove
- The unused discovery analytics client that posts to the retired marketplace discovery event endpoint.
- The disconnected Intelligence event ingestion, model/database runtime and service matcher, with their tests and superseded architecture documentation. They are not wired into the retained Moodboard or Super Admin runtime.
- Invitation-acceptance handling from the password-update screen; the retained single-Super-Admin foundation has no invitation workflow or invitation endpoint.
- Unused Store-specific authorization helpers.
- Unapplied provider/service taxonomy, provider identity/booking and commission-ledger migrations from 2026-12-30. They were never recorded in the target project's migration history and must not be part of the reduced foundation.
- Obsolete store, product, commerce, inventory, provider, customer, booking, reservation, payment and commission architecture documents, including the product-catalogue documentation tree.

## 4. Migration-history policy

Do not delete historical migrations that are already part of the target project's migration history. They are required to reproduce the historical path to the reset migration in a fresh environment. The destructive reset migration is the authoritative final schema boundary. Unapplied 2026-12-30 service/provider migrations may be removed because the target project never recorded them and the new product boundary rejects those capabilities.

## 5. Verification

- Confirm the retained route table contains only Moodboard, Super Admin, password update and not-found routes.
- Confirm Vercel exposes only Moodboard taxonomy/media, Super Admin context/session and admin activity.
- Confirm no retained source references the retired discovery event endpoint, admin invitation acceptance endpoint, provider/service/booking/commerce APIs or Store-specific authorization.
- Confirm the Moodboard still renders its full local taxonomy without any database/API dependency.
- Confirm Super Admin-only authorization remains the only admin role and all admin data routes use server-side verification.
- Confirm database allowlist/counts with read-only queries; do not mutate the hosted project.
- Run task governance, TypeScript, architecture checks, production build and all unit tests.
- Review the final diff against this exact scope.

## 6. Safety boundaries

- Work only on `codex/simatu-work`.
- Never touch `main` or `beta`; do not deploy.
- No further hosted database writes, Auth deletion, Storage deletion or project-setting changes are required or authorized by this task.
- Preserve the active Super Admin, its Auth identity, session capability, audit history, Moodboard taxonomy and `moodboard-media` bucket.
- Preserve applied historical migration files needed for database reconstruction.


## 7. Implementation record

- Removed the unused discovery analytics client that posted to the retired marketplace discovery event endpoint.
- Removed the disconnected Intelligence event contract, ingestion runtime, database helpers, deterministic service matcher and associated unit tests.
- Removed the three unapplied 2026-12-30 provider/service taxonomy, booking lifecycle and commission-ledger migration files. They were not recorded in the target project's Supabase migration history.
- Removed obsolete store, product, commerce, customer, provider, finance, inventory, communications, booking, reservation and Intelligence architecture documents, including the product-catalogue documentation tree.
- Removed the Store-specific `canAccessStore` helper and its tests.
- Removed invitation-acceptance behavior from the password-update page; password reset now updates the existing platform Super Admin account and signs out without calling a retired invitation endpoint.
- Rewrote the SIM-066 reset record and database migration README to describe the verified final state and historical migration policy.
- No additional hosted database changes or deployments were made.
- The source-only cleanup is committed on `codex/simatu-work`; final TypeScript, production-build and unit-test verification is running against the completed implementation.


The Vercel route-map regression suite now asserts that the application exposes no provider/customer/store/product/booking/checkout routes, the password-update flow has no invitation acceptance dependency, the Store authorization helper is absent, and the disconnected Intelligence tree, discovery event client and unapplied service/booking/commission migrations remain absent.
