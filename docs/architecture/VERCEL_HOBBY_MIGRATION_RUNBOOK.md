

## Current service-only and deployment-governance override — 31 December 2026

This section supersedes inventory/retail scheduling and migration assumptions in earlier sections.

- The active product is service-provider-only. Inventory reservation expiry, product orders, checkout, refunds and store-specific customer journeys described in this runbook are historical and are not active service workflows.
- Do not activate or maintain scheduled jobs for retired inventory reservations. Any scheduled service workflow must be separately specified, approved, implemented and tested against current service requirements.
- The current local workflow is the repository's `npm run dev:local` script; it starts the configured Vite frontend and Vercel API runtime. Use the actual script rather than treating the older `vercel dev` instruction as the canonical developer command.
- Vercel is the sole intended application/API runtime. Netlify is not an active runtime target. Code retirement and route parity work remain subject to the controlling task and approval process.
- Automatic Vercel Git deployment source is beta only. No deployment from `codex/simatu-work` is permitted. A beta deployment requires explicit owner authorization. No manual deployment is permitted.
- Do not change Vercel settings, domains/DNS, hosted secrets, Supabase extensions, cron jobs, database schema or hosted data without explicit owner authorization for the exact operation.
- The runbook's historical regional and extension inspection values must be re-verified before any future operational action; they are not a current live-state assertion.

See `AGENTS.md` for controlling repository and deployment restrictions.
