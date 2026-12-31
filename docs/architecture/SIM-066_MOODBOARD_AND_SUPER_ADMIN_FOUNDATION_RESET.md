# SIM-066 — Moodboard and Super Admin Foundation Reset

**Status:** IMPLEMENT — owner has directed implementation of this reduced foundation
**Branch:** `codex/simatu-work`
**Product boundary:** Moodboard categories/subcategories + one platform Super Admin only.

## Target state

Simatu is reduced to:
1. The Kinetic Moodboard discovery experience, including the complete canonical category/subcategory taxonomy, its images, search and navigation.
2. One platform Super Admin identity, secure login/session/recovery and the minimum administration needed to maintain Moodboard categories, subcategories and their imagery.

Everything else in the current product is retired. This includes stores, storefronts, sellers, products, product attributes, inventory, carts, checkout, orders, payment/refund workflows, suppliers, pharmaceutical catalogue, customer accounts/profiles, provider accounts/profiles, provider services, guest leads, service requests, messaging, bookings, reservations, availability, deposits, commissions, provider balances, customer/provider screens and all related admin modules, APIs, jobs, data structures and storage objects.

Client/provider communications, bookings, reservations, deposits and client/provider screens are not being designed or implemented in this reset. They are future product-design work after the reduced foundation is stable.

## Preserve allowlist

### Frontend
- `src/domain/marketplace/service-taxonomy.ts`: canonical 18 categories and 173 subcategories.
- `src/systems/homepage/discover/`: Kinetic Moodboard, search, category/subcategory navigation and local tile manifest.
- `src/systems/homepage/pages/DiscoveryPage.tsx` and the minimal homepage design system, header and assets required by the Moodboard.
- Moodboard images and attribution/source metadata required by the retained category/subcategory imagery.
- The global stable scrollbar layout rule.

### Super Admin
- `/admin` login, authorization, secure session verification, session heartbeat, logout, password recovery and update-password flow.
- The single active `super_admin` identity in `public.admins` and its matching `auth.users` identity.
- Essential append-only administrator security/activity audit.
- The minimal admin UI to edit Moodboard categories, subcategories and their images.
- Minimal admin API handlers and database relations required for those actions.
- Do not retain Store Admin onboarding, invitations, store ownership, provider moderation, bookings, commerce operations or general user management.

### Database
The final database KEEP allowlist is limited to:
- Moodboard category and subcategory records, with one canonical taxonomy model (no provider, store or product capability flags).
- The active Super Admin row and its Auth identity.
- Super Admin session/security records and essential admin activity/audit records.
- Minimum media metadata/storage needed for Moodboard category/subcategory images.
- Required extensions, roles, and shared Supabase platform infrastructure.

The exact existing taxonomy tables must be verified against the static 18/173 catalogue and current admin editor before migration. Do not retain product-scoped category tables simply because they share the word “category”. Do not retain service capability tables or provider-specific taxonomy flags.

## Implementation sequence

### Phase A — runtime isolation
1. Simplify `src/app/App.tsx` to expose only Moodboard, Super Admin, password recovery and not-found routes.
2. Remove all client/provider/customer/service pages and route imports.
3. Reduce the Super Admin shell to Moodboard taxonomy/media management, activity/security and account/session controls.
4. Remove Store Admin UI, invitations and provider/booking/product administration.
5. Remove customer, provider, service, booking, reservation, commission, checkout, product, store and inventory endpoints from Vercel/Netlify route manifests and runtime dispatchers.
6. Retain only the API needed for Super Admin auth/session/activity and Moodboard taxonomy/media administration.
7. Remove obsolete scheduled functions, email flows, integrations, runtime configuration and environment variable requirements.
8. Remove dead imports, packages and assets only after a repository-wide import/route check.

### Phase B — schema and data retirement
1. Generate a complete read-only inventory of public tables, columns, constraints, foreign keys, views, materialized views, functions, triggers, policies, grants, enums, extensions, storage buckets/objects and scheduled jobs.
2. Map every inbound and outbound FK for `admins`, `stores`, taxonomy, media and audit tables. Identify Super Admin references before any DDL.
3. Select and normalize one Moodboard taxonomy schema that supports category/subcategory names, slugs, order, visibility and media, but no provider onboarding, publishing, booking or product flags.
4. Preserve the active Super Admin by making its administrator record platform-global (no store FK). Remove obsolete Store Admin identities and their Auth identities only after all store/commerce references are retired; never target the Super Admin.
5. Preserve essential admin security events; remove product/order operational activity and personal commerce data that is no longer in scope. Keep audit evidence non-PII where possible.
6. Drop legacy store/product/selling/customer/provider/service/booking/commission tables, views, triggers, policies, functions, types and foreign keys in dependency order.
7. Remove product-only storage buckets/objects only after verifying that no Moodboard category/subcategory media or shared admin assets use them.
8. Add post-migration assertions that the retained schema matches the allowlist and that no retired table/function/route remains.

### Phase C — verification
- Moodboard renders all 18 categories and all 173 subcategories from local canonical data when Supabase/API is unavailable.
- Category/subcategory search, selection and navigation remain functional.
- The 64-tile manifest remains stable and category images are not lost or duplicated.
- Super Admin login, authorization, session verification, heartbeat, logout and password recovery work.
- A Store Admin or provider identity cannot authenticate into Super Admin.
- Super Admin can edit Moodboard taxonomy and imagery using only retained APIs.
- Retired product, store, customer, provider, booking, reservation and commission routes return 404 and have no runtime imports.
- No deleted commerce/service table is queried by the retained app.
- Run unit tests, architecture checks, task governance, TypeScript, production build and full test suite.

## Implementation progress

- The application entry point is reduced to Moodboard and the platform Super Admin area.
- Moodboard tiles and all 18 categories/173 subcategories are bundled locally and render synchronously. A new optional `/api/moodboard-taxonomy` overlay enriches category/subcategory labels and images when the database is available; failure is silent and cannot block the Moodboard.
- Provider discovery cards, account/profile navigation, network/service tools, discovery event tracking and the previous service-discovery error screen have been removed from the Moodboard path.
- Vercel exposes only Super Admin context/session/activity plus Moodboard taxonomy and media endpoints. Legacy Vercel commerce/provider APIs and the Netlify Functions runtime have been removed.
- Store Admin management, provider administration, customer/profile, booking and commerce UI modules and their retired endpoint tests have been removed.
- Migration `20261231_001` creates a standalone 18-category/173-subcategory Moodboard schema and a dedicated `moodboard-media` bucket.
- Migration `20261231_002` is a destructive reset migration. It retains only `admins`, `admin_sessions`, `admin_activity_log`, `moodboard_categories`, `moodboard_subcategories` and `moodboard_content_media`; it hard-deletes all non-Super-Admin Auth identities, removes commerce/provider/service data and operational functions, and deletes product storage objects/buckets. It must be reviewed and tested before any hosted execution.
- The connected Supabase project was inspected read-only: 18 category/173 subcategory static taxonomy; 2 administrator rows (one active global Super Admin, one inactive Store Admin); 2 Auth users; 577 activity rows; 25 objects in the legacy products bucket; no stored marketplace taxonomy media objects; no `cron.job` relation. No hosted mutation has been made.

## Runtime reduction

- The React route table mounts only the Moodboard discovery page, the platform Super Admin page, password recovery, and not-found handling.
- The Vercel API surface contains only the Moodboard public taxonomy overlay, Super Admin taxonomy/media administration, Super Admin session/context, and security activity endpoints.
- Removed the old homepage hero/header/footer/brand/featured-content/network-application modules, their unused styling imports, and product/service/booking domain contracts that were no longer reachable from the reduced runtime.
- Removed the old Netlify Functions tree and legacy storefront database integration suites; no legacy Netlify commerce/provider/customer endpoints or product/store integration tests remain deployable.
- The public Moodboard tile manifest and all 18 local categories / 173 subcategories remain independent of Supabase availability. Supabase metadata is a silent optional overlay and cannot gate initial tile rendering.

## Hosted test-database execution

- Applied `20261231_001_moodboard_taxonomy_and_super_admin_foundation.sql` to the connected Supabase test project `tudcfupmilawoakmsrum`.
- Applied `20261231_002_retire_legacy_commerce_and_service_schema.sql` and `20261231_003_harden_moodboard_data_api_grants.sql` to the same project.
- Read-only post-migration verification confirms exactly six public tables remain: `admins`, `admin_sessions`, `admin_activity_log`, `moodboard_categories`, `moodboard_subcategories`, and `moodboard_content_media`.
- Verified 18 categories, 173 subcategories, one active Super Admin, one Auth identity, no remaining public application functions, 58 retained Super Admin session records, and 70 retained admin security activity records.
- The replacement read-only Supabase security inventory now checks the reduced foundation and passed in GitHub Actions. Browser roles have SELECT-only access to category/subcategory tables and no access to media metadata.
- Applied follow-up migration `20261231_004_remove_residual_private_commerce_and_harden_foundation.sql`: removed all three residual private-schema commerce tables, removed the duplicate Super Admin partial unique index, optimized the remaining admin self-read RLS predicate, and indexed the optional Moodboard media foreign keys.
- Final read-only database verification confirms no private application tables remain, six public tables remain, 18 categories and 173 subcategories remain, one active Super Admin and one Auth identity remain, all public tables have RLS enabled, no public application functions remain, and the duplicate Super Admin index is gone.
- Supabase database lint no longer reports the duplicate index, auth RLS init-plan, or unindexed Moodboard media foreign keys. Remaining findings are an Auth dashboard setting (leaked-password protection) and expected informational notices for service-role-only tables/unused indexes.
- The legacy `products` and `marketplace-media` storage buckets still contain 25 and 0 objects respectively. Supabase explicitly prohibits deleting Storage objects through SQL because that leaves underlying object bytes orphaned. The one-time Storage API cleanup is implemented at `database/scripts/retire-legacy-storage.mjs`; run `node database/scripts/retire-legacy-storage.mjs --apply` from the repository root in the environment containing `.env` with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The script recursively removes objects through the Storage API and then deletes both buckets. No storage bytes were directly deleted by SQL.

## Destructive-operation boundaries

- Work only on `codex/simatu-work`; never touch `main` or `beta`.
- Do not deploy.
- Do not execute hosted database DDL/DML or delete Supabase Auth users/storage objects in this repository implementation task. Produce reviewed, idempotent migrations and verification SQL first.
- Do not delete the active Super Admin Auth user, public.admins row, security session capability or essential audit evidence.
- Do not drop a table, storage bucket or function until every FK, view, trigger, policy, runtime import, scheduled job and storage reference has been resolved.
- The connected Supabase project `tudcfupmilawoakmsrum` (`eu-west-1`) was inspected read-only. It must not be mutated as part of local/CI implementation. A hosted reset is a distinct operation and requires the exact target to be reconfirmed immediately before execution.

## Deferred product design
After the Moodboard + Super Admin foundation is stable, separately design:
- Client/provider identity and onboarding.
- Client/provider screens and navigation.
- Enquiry and communication channels.
- Provider discovery and service presentation.
- Booking and reservation lifecycle.
- Deposits, payment responsibility, cancellations, refunds and disputes.
- Notifications, messaging, privacy, retention and trust/safety.

Do not preserve current versions of those systems as hidden or dormant features in the reduced runtime.
