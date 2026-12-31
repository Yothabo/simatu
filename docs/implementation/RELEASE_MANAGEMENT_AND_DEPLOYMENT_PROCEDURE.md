

## Current Simatu release and deployment authority — 31 December 2026

This section overrides conflicting legacy deployment examples in this draft. `AGENTS.md` is the controlling repository and deployment authority.

- Work and commit only on `codex/simatu-work` unless the owner explicitly changes this instruction.
- Never modify, commit, push, merge, reset or otherwise operate on `main`.
- `beta` is protected. Do not modify, push, merge or deploy to beta without explicit owner authorization for that exact operation.
- Vercel is the sole intended application/API runtime. Netlify is not an active runtime or deployment target.
- The only permitted automatic Vercel Git deployment source is `beta`. Development branch previews/deployments are not permitted.
- No manual Vercel deployment, CLI deployment, API deployment, dashboard deployment, hook deployment or external CI deployment is permitted.
- A beta deployment remains prohibited until explicitly authorised. This documentation change does not authorize release or promotion.
- Do not infer production readiness from build success. No production release is authorised by this document.
- Before any future authorised release, verify the actual source revision, required tests, runtime configuration, migration compatibility, monitoring and recovery plan. Do not alter hosted configuration, secrets, DNS or database state without separate approval.

Earlier references to independently deployed storefronts, multiple store releases and store-specific deployment coordination are superseded for active Simatu product scope.
