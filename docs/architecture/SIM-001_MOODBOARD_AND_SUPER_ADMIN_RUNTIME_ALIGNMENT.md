# SIM-001 — Moodboard and Super Admin Runtime Alignment

**Status:** Implementation in progress — approved under the owner's standing authorization  
**Branch:** `codex/simatu-work`  
**Product boundary:** Immediate retained application is the client-facing Moodboard and platform Super Admin. Provider-facing workflows, client/provider communications, enquiries, bookings, reservations, deposits, payments, provider screens and client screens remain deferred for separate product design. This does not change the long-term service-provider-only product direction.

## 1. Problem statement

The production build currently stops in `scripts/check-architecture.js`. The checker is enforcing a Moodboard + Super Admin runtime, but the repository still exposes provider discovery, provider account and provider management routes and handlers. The checker also expects a manifest identifier that the component no longer exports and scans a stale CSS class name as provider-discovery functionality.

The database README identifies the retained foundation as Moodboard categories, subcategories, media, Super Admin identities, sessions and activity. The migration directory currently contains the Moodboard/Super Admin foundation and later provider capability migrations, but the expected legacy-retirement migration is absent. Historical migration files must not be rewritten or deleted to simulate a clean database.

## 2. Target state

1. The Moodboard renders its bundled category/subcategory taxonomy and tile manifest immediately. Database taxonomy is an optional metadata overlay and cannot gate initial rendering or replace the local fallback.
2. Client-facing Moodboard search searches only the bundled/approved taxonomy. It does not call provider discovery, provider account or commerce APIs.
3. The application routes remain Moodboard, Super Admin, password recovery and not-found only.
4. Vercel exposes only the approved Moodboard and Super Admin API routes: activity, admin context, admin Moodboard media, admin Moodboard taxonomy, admin session and public Moodboard taxonomy.
5. API dispatchers and top-level server handlers match that allowlist. Provider discovery/account/management endpoints are removed from the immediate runtime. Any provider administration UI that calls the removed endpoint is removed from the current Super Admin surface; no provider-facing screens are introduced.
6. The retained database foundation is limited to Moodboard taxonomy/media and Super Admin identity/session/activity. The long-term provider marketplace schema is deferred until its workflows are designed and approved.
7. The legacy retirement migration is forward-only and idempotent where practical. The 2026-12-31 read-only catalog audit found only the six retained Moodboard and Super Admin public tables. Migration 010 removes explicitly named provider/retail tables if they exist in an older environment, uses no CASCADE, asserts the six retained tables remain, and never deletes Supabase Auth users.
8. The architecture checker asserts actual product boundaries and real file names, rather than stale identifiers or implementation assumptions.

## 3. Implementation sequence

### A. Close frontend/runtime dependencies
- Inspect all imports and route references to provider management, provider account and provider discovery.
- Remove the provider management section from the current Super Admin interface and its tests if it is coupled to the deferred provider API.
- Remove provider-specific presentation residue from the Moodboard; retain local taxonomy search and the optional `/api/moodboard-taxonomy` overlay.
- Confirm that no provider/booking/payment UI is introduced.

### B. Restrict API surface
- Remove provider discovery, provider account and provider management routes from `vercel.json`.
- Remove their dispatcher registrations from `api/admin.mjs` and `api/core.mjs`.
- Delete the corresponding top-level server handler files after verifying no active imports or tests depend on them.
- Keep the six Moodboard/Super Admin handlers and three Vercel API entrypoints.

### C. Database retirement design
- Inventory all migration files, migration history, foreign keys, views, triggers, functions, policies, storage references and application references before drafting destructive SQL.
- Preserve `moodboard_categories`, `moodboard_subcategories`, `moodboard_content_media`, `admins`, `admin_sessions` and `admin_activity_log`.
- Retire legacy retail/store/product/selling schema and deferred provider workflow schema without dropping or recreating the retained foundation.
- Preserve only the authorised Super Admin identity; do not indiscriminately delete auth users without verifying the admin foreign-key and role model.
- Add a new forward migration with the next available migration version (`20261231_010`). Do not insert a retroactive `20261231_002` after later migrations may have been applied.
- Keep migration application separate from source implementation. No hosted DDL/DML is included in this task.

### D. Align architecture guard and verification
- Match the exported local Moodboard manifest name.
- Detect real provider-discovery dependencies, not harmless stale CSS class names.
- Assert exact Vercel route, API entrypoint and server-handler allowlists.
- Assert the forward retirement migration's preservation safeguards, explicit drop targets and absence of Auth-user deletion.
- Add/adjust tests for local-first rendering, search and the restricted API surface.
- Run task governance, whitespace checks, task-controller tests, TypeScript, architecture checks, production build and unit tests.

## 4. Safety constraints

- Work only on `codex/simatu-work`. Never touch `main`; do not merge or deploy to `beta`.
- No Vercel deployment, Supabase migration execution, hosted database mutation, Auth-user deletion or storage mutation is included.
- Do not delete the retained Moodboard or Super Admin tables, Super Admin identity, media bucket, audit trail or authentication/session controls.
- Do not silently delete user/provider records or historical evidence. Schema retirement and data deletion must be separated and supported by a verified dependency inventory.
- Do not revive stores, product listings, inventory, carts, checkout or goods selling.
- Do not implement future provider/client communications, bookings, reservations, deposits, payments, provider screens or client screens in this task.

## 5. Verification and completion criteria

- Moodboard initial render and taxonomy search work with fetch rejected, HTTP failure and valid metadata responses.
- No provider discovery/account/management API route is exposed by Vercel.
- No current UI imports or calls removed provider handlers.
- Super Admin retains Moodboard taxonomy/media administration and required identity/session/activity controls.
- Architecture checker passes against the actual runtime and migration set.
- TypeScript, production build and all unit tests pass.
- Migration 010 is statically reviewed for retained-object safety and idempotency; it is not executed against any hosted database.
- Final diff is reviewed and the task controller records all checks before completion.

## 6. Deferred decisions

Provider identity and onboarding, provider service data, provider management, client/provider communications, enquiries, matching, availability, bookings, reservations, deposits, payments, refunds, provider commission and client/provider experiences remain deferred. Their data model and lifecycle must be designed together before reintroduction. The existing commission and provider-wallet policy draft does not authorise implementation or activation.
