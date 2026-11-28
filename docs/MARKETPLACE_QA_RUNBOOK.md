# Marketplace QA runbook

This is a read-only verification suite. It does not apply database migrations, mutate storage, or change administrator content.

## 1. Local marketplace read API transport

The public read endpoints for marketplace categories, subcategories, and discovery tiles use the Supabase HTTPS Data API via `netlify/functions/_shared/supabase-rest-read.mjs`. They do not open direct PostgreSQL connections, so they do not require a local PostgreSQL CA configuration.

The helper requires:
- `SUPABASE_URL` (or `VITE_SUPABASE_URL`) to identify the Supabase project.
- `SUPABASE_SERVICE_ROLE_KEY` (or server-side `SUPABASE_SECRET_KEY`) for server-only Data API access.

Keep the service-role/secret key in server-side environment variables only. Never prefix it with `VITE_` or place it in frontend code. Because this key bypasses RLS, the endpoints apply explicit published, active, general-audience category/subcategory filters. Do not broaden those filters without a security review.

The Supabase REST Data API is HTTPS; the helper enforces HTTPS for remote project URLs and uses a 12-second request timeout.

## 2. Local PostgreSQL TLS

Other Netlify functions still use direct PostgreSQL connections. Keep TLS certificate validation enabled. If local PostgreSQL uses a non-public certificate authority, set `SUPABASE_DB_SSL_CA_FILE` to a PEM CA file that verifies the server certificate. Never use `NODE_TLS_REJECT_UNAUTHORIZED=0` or turn off `rejectUnauthorized`.

For Termux, ensure Node can read the CA file and that the path is accessible to the shell session running Netlify. Obtain the CA certificate from the network/database administrator or another trusted source; do not blindly trust a certificate copied from a failing connection. Set the local-only environment variable to that PEM file path before starting `netlify functions:serve`, for example `SUPABASE_DB_SSL_CA_FILE=$HOME/certs/supabase-ca.pem`. The shared SSL helper loads the PEM and continues to require certificate validation. The same helper remains used by direct-Postgres admin-tile, category-assignment, order, and product pools.

## 3. Verify migration/schema

Set `SUPABASE_DB_URL` to the intended database and run `npm run qa:marketplace:db`. It verifies the required tables are present. A missing table is a stop condition: confirm the target database and migration history before applying SQL.

Required migration for Discovery tiles:
`supabase/migrations/20261127100000_create_marketplace_discovery_tiles.sql`

## 4. Taxonomy API smoke tests

Start the Netlify functions on port 9999, then run `npm run qa:marketplace:api`. The script checks response shape and the default 800ms budget; override using `MARKETPLACE_API_BUDGET_MS` for a diagnostic-only run.

## 5. API latency

The same API script records per-endpoint wall-clock latency. These values are client-observed and include network/local runtime overhead; use repeated runs before claiming a stable benchmark.

## 6. Button interaction QA

Run `npm run qa:marketplace:ui` with Vite running. Selenium verifies that a discovery tile click navigates, and that the homepage has a visible enabled button.

## 7. Mobile/desktop regression

The UI smoke test verifies the moodboard at 1365x900 and 390x844, checks viewport fit, and repeats the discovery navigation test at desktop size. This is a basic responsive smoke check, not a full visual regression or accessibility audit.

## Scope and limitations

The scripts are intentionally focused on Marketplace taxonomy/discovery. They do not test checkout, orders, inventory, products, payments, or store-specific admin workflows. Live database migrations, storage audit, and full browser screenshots require the local runtime and credentials and are not executed from the remote repository connection.
