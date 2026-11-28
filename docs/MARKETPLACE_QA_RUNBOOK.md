# Marketplace QA runbook

This is a read-only verification suite. It does not apply database migrations, mutate storage, or change administrator content.

## 1. Local PostgreSQL TLS
Keep TLS certificate validation enabled. If local PostgreSQL uses a non-public certificate authority, set `SUPABASE_DB_SSL_CA_FILE` to a PEM CA file that verifies the server certificate. Never use `NODE_TLS_REJECT_UNAUTHORIZED=0` or turn off `rejectUnauthorized`.

## 2. Verify migration/schema
Set `SUPABASE_DB_URL` to the intended database and run `npm run qa:marketplace:db`. It verifies the required tables are present. A missing table is a stop condition: confirm the target database and migration history before applying SQL.

Required migration for Discovery tiles:
`supabase/migrations/20261127100000_create_marketplace_discovery_tiles.sql`

## 3. Taxonomy API smoke tests
Start the Netlify functions on port 9999, then run `npm run qa:marketplace:api`. The script checks response shape and the default 800ms budget; override using `MARKETPLACE_API_BUDGET_MS` for a diagnostic-only run.

## 4. API latency
The same API script records per-endpoint wall-clock latency. These values are client-observed and include network/local runtime overhead; use repeated runs before claiming a stable benchmark.

## 5. Button interaction QA
Run `npm run qa:marketplace:ui` with Vite running. Selenium verifies that a discovery tile click navigates, and that the homepage has a visible enabled button.

## 6. Mobile/desktop regression
The UI smoke test verifies the moodboard at 1365x900 and 390x844, checks viewport fit, and repeats the discovery navigation test at desktop size. This is a basic responsive smoke check, not a full visual regression or accessibility audit.

## Scope and limitations
The scripts are intentionally focused on Marketplace taxonomy/discovery. They do not test checkout, orders, inventory, products, payments, or store-specific admin workflows. Live database migrations, storage audit, and full browser screenshots require the local runtime and credentials and are not executed from the remote repository connection.
