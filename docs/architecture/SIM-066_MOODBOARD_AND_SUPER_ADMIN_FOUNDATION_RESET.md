# SIM-066 — Moodboard and Super Admin Foundation Reset

**Status:** COMPLETE — source, database and legacy storage reset verified.
**Branch:** `codex/simatu-work`
**Final product boundary:** Kinetic Moodboard categories/subcategories and one platform Super Admin only.

## Retained product

- The Kinetic Moodboard, including local taxonomy, tile manifest, images, search, category/subcategory navigation and optional metadata overlay.
- The canonical 18-category / 173-subcategory catalogue.
- One global Super Admin with Supabase Auth, application-session verification, heartbeat, logout and password recovery/update.
- Super Admin management of Moodboard categories, subcategories and their images.
- Essential administrator security/activity audit.
- The empty `moodboard-media` bucket for future Moodboard image uploads.
- Global `scrollbar-gutter: stable;`.

Client/provider accounts and screens, enquiries, communications, services, availability, bookings, reservations, deposits, payments, commissions, stores, storefronts, products, inventory, checkout, orders, suppliers and related workflows are outside the active product. Client/provider communications, bookings, reservations and deposits will be designed separately later; they are not dormant runtime features.

## Verified Supabase state

Target: `tudcfupmilawoakmsrum` (Simatu, `eu-west-1`, `ACTIVE_HEALTHY`).

Read-only verification on 2026-12-31 confirms:

| Item | Verified state |
|---|---:|
| Public application tables | 6 |
| Moodboard categories | 18 |
| Moodboard subcategories | 173 |
| Moodboard media metadata rows | 0 |
| Active global Super Admin | 1 |
| Supabase Auth users | 1 |
| Active Super Admin application sessions | 55 |
| Admin security/activity events | 70 |
| Unexpected public application tables | 0 |
| Private application tables | 0 |
| Public application functions | 0 |
| Non-internal public triggers | 0 |
| Storage objects | 0 |
| Retained storage buckets | 1 (`moodboard-media`) |

The six retained public tables are:

- `public.admins`
- `public.admin_sessions`
- `public.admin_activity_log`
- `public.moodboard_categories`
- `public.moodboard_subcategories`
- `public.moodboard_content_media`

RLS is enabled on the retained public tables. Public roles can read active Moodboard categories/subcategories only. Media metadata and all writes remain behind the authenticated Super Admin server APIs.

Legacy `products` and `marketplace-media` storage buckets were removed through the Storage API. The legacy `products` bucket's 25 objects were deleted; `marketplace-media` contained zero objects. The `moodboard-media` bucket remains and is empty.

## Applied migrations

The target project records and has applied the four ordered reset migrations:

1. `20261231_001_moodboard_taxonomy_and_super_admin_foundation.sql`
2. `20261231_002_retire_legacy_commerce_and_service_schema.sql`
3. `20261231_003_harden_moodboard_data_api_grants.sql`
4. `20261231_004_remove_residual_private_commerce_and_harden_foundation.sql`

The destructive migration hard-deleted obsolete public commerce/provider/customer/service tables and non-Super-Admin Auth identities, removed legacy public application functions and triggers, and retained the six-table allowlist. The follow-up removed residual private commerce tables and hardened the remaining admin and Moodboard indexes/policies.

Historical migrations already recorded in Supabase are retained for reproducible environment reconstruction. Unapplied 2026-12-30 provider/service/booking/commission migrations are removed by SIM-067 because they were never part of the target project's migration history and contradict the final product boundary.

## Runtime verification

- The React application exposes Moodboard, `/admin`, password update and not-found routes only.
- Vercel exposes Moodboard taxonomy/media, Super Admin context/session and administrator activity only.
- Moodboard categories and tiles are bundled locally and render synchronously. The Supabase taxonomy endpoint is an optional metadata overlay; failures do not blank or block the Moodboard.
- The active Super Admin is the only permitted admin role. Session validation checks the Supabase user, global admin row and application session.
- The Moodboard media upload handler uses the retained `moodboard-media` bucket.
- Netlify runtime and legacy commerce/provider/customer endpoint trees have been removed.
- The database and storage reset were executed on the named non-production Simatu project only. No main/beta operations or deployments were performed.

## Deferred design

The next product-design work will separately define client/provider identity, screens, communication, enquiries, service presentation, booking/reservation lifecycle, deposits, payment responsibility, cancellations, refunds, disputes, notifications and trust/safety. None of the retired implementations should be reused without a new owner-approved design.
