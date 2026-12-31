> **Service-only product scope (31 December 2026):** Simatu's active product is a service-provider marketplace. See `docs/product/PRODUCT_AND_SCOPE_BASELINE.md` and `docs/product/SERVICE_BOOKING_LIFECYCLE.md`. Do not interpret historical product/storefront/inventory/cart/checkout/goods-order language as active product scope. Preserve applicable current UI, admin, deployment and subsystem guidance. Client service payments are provider-direct; provider commission/wallet remains an unapproved draft.

---

# Vercel Hobby Migration and Supabase Scheduling Runbook

## Decision

Simatu will use Vercel Hobby as its sole application hosting and API execution platform. No Vercel Pro upgrade is required for development.

Supabase remains the managed PostgreSQL, Auth and Storage provider. Supabase Cron is the scheduler for database maintenance and reservation expiry; it invokes the authenticated reservation-expiry API hosted on Vercel. Netlify is transitional migration material and is not part of the target architecture.

Continue source changes only on `codex/simatu-work`. Do not create another Vercel project or change the connected Git repository.

This runbook does not authorize a deployment, production cutover, DNS/domain change, hosted secret change, database extension activation, database migration or Netlify scheduler deactivation. Those actions remain separate approval gates.

## Regional placement

- Vercel Functions are configured for `dub1` (Dublin).
- The active Simatu Supabase project reports region `eu-west-1` (Ireland).
- Preserve this regional alignment and measure request/database latency during Preview verification. The provider region identifiers differ; this is geographic alignment, not a claim that the services share a data centre.

## Application runtime

- Frontend: React/Vite hosted by Vercel.
- API: grouped Vercel Node.js Functions in `api/*.mjs`.
- Shared handlers: `server/functions`.
- Request/response adapter: `vercel/_shared/request-adapter.mjs`.
- Database/Auth/Storage: existing Supabase project.
- Runtime DB URL: server-only `SUPABASE_DB_RUNTIME_URL`, using the Supavisor transaction pooler and TLS verification.
- Local development: `vercel dev`; no Netlify CLI or emulation.

Keep `vercel.json` free of `crons` and legacy `schedules`. Do not introduce a paid Vercel feature merely to run a periodic database task.

## Reservation expiry scheduling

The reservation-expiry endpoint is hosted on Vercel at `/api/marketplace-reservation-expiry`. It:

- accepts GET only;
- requires `Authorization: Bearer <CRON_SECRET>`;
- requires `MARKETPLACE_RESERVATION_EXPIRY_ENABLED=true`;
- requires `SUPABASE_DB_RUNTIME_URL`;
- fails closed when configuration or authorization is missing;
- processes a bounded batch of expired inventory reservations.

Supabase Cron (`pg_cron`) invokes the Vercel endpoint through `pg_net` every five minutes. The HTTP request is asynchronous: `cron.job_run_details` records the scheduled SQL execution, while `net._http_response` records the eventual HTTP result.

### Current extension readiness

A read-only inspection of the active Simatu database on 2026-12-15 found:

- `supabase_vault` installed (version 0.3.1).
- `pg_cron` not installed.
- `pg_net` not installed.
- No `cron.job` or `net._http_response` relation available yet.

No extension was enabled and no database object or data was changed.

### Activation procedure — requires separate owner approval

1. In Supabase Database > Extensions, enable `pg_cron` and `pg_net`. Vault is already enabled in the inspected project.
2. In Supabase Vault, add:
   - `simatu_vercel_reservation_expiry_url`: the approved Vercel environment URL ending in `/api/marketplace-reservation-expiry`.
   - `simatu_vercel_cron_secret`: the same high-entropy secret configured as the Vercel server-only `CRON_SECRET`.
3. Configure the Vercel environment with `SUPABASE_DB_RUNTIME_URL` and `MARKETPLACE_RESERVATION_EXPIRY_ENABLED=true`. Use environment-appropriate values; do not point a development schedule at Production.
4. Invoke the endpoint manually with the matching bearer secret and confirm a successful bounded execution.
5. Review `supabase/operations/marketplace-reservation-expiry-cron.sql` and execute it only after the target host, Vault entries and runtime configuration have been verified.
6. Confirm the job appears in `cron.job`, then inspect both `cron.job_run_details` and `net._http_response` after an execution. Verify the HTTP status and returned JSON.
7. Do not run the Netlify and Supabase schedulers concurrently. Keep the existing Netlify schedule until the Vercel endpoint and Supabase-triggered execution have been proven; obtain separate explicit approval before disabling the Netlify schedule.
8. Repeat verification for Production only after a separately approved production cutover and production secret configuration.

The SQL file is an operator-run template, not a migration. It must not be run automatically by CI or application startup.

## Hobby security controls and known gap

The existing Vercel Hobby Firewall has one active rate-limit rule protecting `/api/marketplace-orders` at 10 requests per minute per IP. Hobby does not provide a second project rate-limit allocation for the former discovery-event 60/minute/IP rule.

The Vercel discovery-event handler now applies a database-backed fixed-window limit of 60 POST requests per trusted client IP per UTC minute before parsing the event payload. It derives a purpose-separated daily HMAC fingerprint from the trusted Vercel proxy IP; raw IP addresses and user-agent strings are not stored. The Supabase operator script `supabase/operations/marketplace-discovery-event-rate-limit.sql` creates an atomic PostgreSQL upsert function and a private rate-limit table. The handler returns 429 with `Retry-After` when the limit is reached and fails closed with 503 if the limiter is unavailable. The SQL script is not yet applied to the hosted database; apply and verify it in Preview before claiming deployed parity or removing Netlify configuration.

## Discovery-event rate-limit activation — requires separate owner approval

The Vercel handler is source-ready. The database function is installed in the shared non-production Simatu project; complete the Preview request-level checks below before enabling pilot traffic. The counter table and function live in the non-exposed `private` schema; the function is `SECURITY INVOKER`, not `SECURITY DEFINER`, and only the `postgres` runtime role receives access. Before enabling discovery-event ingestion in a Preview environment:

1. Confirm the target is the shared non-production Supabase project and obtain explicit approval for the schema change.
2. The owner-approved `supabase/operations/marketplace-discovery-event-rate-limit.sql` has been applied to the shared non-production Simatu project using a tracked database migration. It creates a private-schema RLS-enabled table and an atomic SECURITY INVOKER function.
3. Confirm the function is executable by the `postgres` runtime role and not by `anon`, `authenticated` or `service_role`. Confirm the `private` schema is not in the Data API exposed-schema list, the table has RLS enabled, and no client-role privileges exist.
4. Deploy/verify the corresponding Vercel Preview source only after the SQL is installed. Send 60 valid POST requests from one controlled source IP in a UTC minute and confirm they are accepted subject to normal payload validation; the next request must return 429 with `Retry-After`. Verify a second source IP has an independent counter.
5. Confirm the rate-limit table stores only a daily HMAC fingerprint, never the raw IP or user-agent. Confirm a missing function/database connection returns 503 and does not silently accept events.
6. Keep the existing Netlify rate limit and source configuration until this Preview verification and the full API contract matrix pass.

Do not execute this script against Production as part of SIM-018. Production schema changes and traffic cutover require separate approval.

## Verification status

The Preview deployment for commit `8599a205d12942fe9b0281eec33c16b9931225f1` reached READY. Read-only checks returned 200 for the SPA shell, categories, products, subcategories, discovery layout and provider discovery. The businesses route returned its expected 400 validation response when its required category was omitted; reservation expiry returned the expected fail-closed 503 without schedule credentials.

These checks do not establish authenticated admin, checkout, order, refund, invitation, email-delivery or scheduled-execution readiness. The full client/API contract matrix also remains open.

## Netlify retirement gates

Netlify may be removed from the repository only after:

1. Every API route has verified Vercel method, payload, response, auth, role, store-scope and error parity.
2. Discovery-event rate limiting has an equivalent tested implementation.
3. Supabase Cron invokes the Vercel reservation-expiry endpoint successfully and observably.
4. Admin, customer, provider, checkout, order, refund, invitation and transactional email journeys pass in Preview.
5. Local development, CI, redirects, SPA fallback, environment variables, TLS, logging and operational runbooks no longer depend on Netlify.
6. The actual pilot origin and its API destination are verified.

Production traffic cutover, domain/DNS changes and Netlify scheduler deactivation remain separate approval gates.

## References

- https://supabase.com/docs/guides/cron
- https://supabase.com/docs/guides/cron/install
- https://supabase.com/docs/guides/database/extensions/pg_net
- https://supabase.com/docs/guides/functions/schedule-functions
- https://vercel.com/docs/functions
