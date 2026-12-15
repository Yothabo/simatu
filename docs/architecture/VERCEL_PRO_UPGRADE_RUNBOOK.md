# Vercel Pro Upgrade and Runtime Activation Runbook

## Decision

The migration target is the existing Vercel `simatu` project on the `yothabos-projects` team, upgraded from Hobby to Pro. This is a hosting-plan target only; it does not authorize a billing change, production cutover, DNS change, Netlify scheduler deactivation, or database migration.

Do not create a second Vercel project or change the linked Git repository. Continue using `codex/simatu-work` for source changes.

## Why Pro is the target

The current Hobby project has one active rate-limit rule, assigned to `/api/marketplace-orders` at 10 requests per minute per IP. The former Netlify `/api/marketplace-discovery-event` protection (60 requests per minute per IP) has no Vercel equivalent because the Hobby rate-limiting allowance is one rule per project. Vercel documents 40 rate-limit rules per project on Pro.

The current Hobby deployment validator also rejected the required ten-minute reservation-expiry schedule. Do not reduce reservation cleanup to daily merely to fit Hobby. Vercel's current Cron Jobs documentation must be rechecked against the team's upgraded entitlement before activation.

References:
- https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting
- https://vercel.com/docs/schedules/cron-jobs
- https://vercel.com/docs/limits

## Source manifests prepared

The Pro-specific settings are deliberately kept out of the active `vercel.json` until the team plan is upgraded and the runtime cutover is approved:

- `vercel/pro/cron-jobs.json`: the ten-minute reservation-expiry schedule.
- `vercel/pro/firewall-rules.json`: the missing discovery-event 60/minute/IP rule.
- `tests/unit/vercel/pro-plan-readiness.test.mjs`: protects both manifests and confirms the Hobby-safe deployment config does not register a sub-daily schedule.

Do not deploy these manifests directly as if they were active Vercel configuration. They are activation inputs, not a second Vercel project configuration.

## Upgrade and activation sequence

1. The account owner upgrades the existing `yothabos-projects` team to Pro in Vercel Billing. Do not create a new team or transfer the project.
2. Re-read Vercel team/project metadata and confirm the plan is Pro before making any hosting configuration changes.
3. Re-run GitHub task validation, TypeScript, architecture checks, the complete unit suite, and the Vercel Preview deployment.
4. Confirm the current active firewall configuration still contains the order rule. Add the rule from `vercel/pro/firewall-rules.json` through a single incremental firewall update; do not replace the full firewall configuration. Verify both rules are active and retain the existing order rule unchanged.
5. Verify the Pro Cron entitlement and register the schedule from `vercel/pro/cron-jobs.json` in the deployment configuration. Confirm the schedule appears in Vercel's Cron Jobs listing.
6. Before enabling reservation expiry, provision the Production-only `CRON_SECRET`, `SUPABASE_DB_RUNTIME_URL`, and `MARKETPLACE_RESERVATION_EXPIRY_ENABLED=true`. Keep credentials server-side. The current project metadata inspection found these required values absent from Production; no secret values were read or changed.
7. Invoke the authenticated endpoint once in a controlled verification window. Confirm it returns a structured result, the database function completes, and a subsequent scheduled execution is observed in logs.
8. Keep the Netlify scheduler active until the Vercel execution path has been proven. Then obtain separate owner approval to deactivate Netlify scheduling. Never run both schedulers concurrently.
9. Only after API, authentication, email, commerce, rate-limit and scheduled-job parity has been verified may Netlify runtime/configuration retirement be proposed. Production traffic cutover and domain/DNS changes require separate explicit approval.

## Current Preview verification (2026-12-15)

The branch-head Preview for commit `8599a205d12942fe9b0281eec33c16b9931225f1` reached READY.

Read-only HTTP checks against that exact deployment returned:
- `/`: 200, Vite-built SPA shell.
- `/api/marketplace-categories`: 200, live Supabase-backed category response.
- `/api/marketplace-products`: 200, 194 public products; the response contained no `is_test_data=true` or `test_batch_id` fields. This confirms no fixture markers were exposed in the public projection; it does not replace source-level fixture exclusion tests.
- `/api/marketplace-subcategories`: 200, 100 subcategories.
- `/api/marketplace-discovery-layout`: 200.
- `/api/provider-discovery`: 200.
- `/api/marketplace-businesses` without its required category parameter: expected 400 validation response.
- `/api/marketplace-reservation-expiry` without runtime schedule credentials: expected 503 fail-closed response.
- Vercel reported no runtime error clusters for the sampled public endpoints in the last hour. The Hobby plan's runtime-log retention prevented a separate log query for the requested full hour.

These checks establish Preview route/runtime availability only. They do not establish authenticated admin/checkout readiness, scheduled execution, production readiness, or permission to cut over traffic.

## Explicitly not performed

- No plan upgrade, billing or payment-method change.
- No Vercel Firewall configuration change.
- No production environment-variable change.
- No database write or migration.
- No production deployment promotion, domain/DNS change, or Netlify scheduler deactivation.
- No operation on `main` or `beta`.
