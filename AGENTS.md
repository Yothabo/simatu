# SIMATU — AI Development and Task Governance

This document is mandatory for all AI-assisted work in this repository. Read it in full before every task. It governs task execution, repository access, scope, verification and Git operations.

## 1. Owner authority and authorization
The repository owner controls task scope, architecture, branch selection, commits, pushes, pull requests, merges and releases. Never infer authorization for one operation from authorization for another.

- The repository owner has granted standing authorization to commit implementation and documentation changes directly to `codex/simatu-work`. Do not ask for this authorization again for commits to that branch.
- This standing authorization does not permit pushes, merges, deployments, promotions or releases to `main` or `beta`.
- Approval to implement is not approval to merge or release.
- A merge into a protected branch requires explicit authorization for that exact destination and operation.
- If authorization or scope is unclear, stop and ask.

## 2. Branch governance
The only authorized implementation branch for current work is codex/simatu-work.

### Strictly prohibited: main
Never checkout, switch to, modify, commit to, push to, merge into, reset, delete or use main as a workspace.

### Protected: beta
Never modify, push to, merge into or release to beta without explicit authorization from the repository owner for that specific integration.

### No autonomous branch operations
Never create or switch branches. Never stash, reset, clean, force-push, rebase, cherry-pick, delete branches or rewrite history unless the owner explicitly authorizes the exact operation. Do not create additional work branches.

Before work, inspect the current branch and working tree. If the branch is not codex/simatu-work, stop; do not switch branches. Preserve staged, unstaged, untracked and committed user work.

The branch-governance workflow rejects main, permits only codex/simatu-work as a PR source, and blocks beta unless the owner temporarily enables the ALLOW_BETA_INTEGRATION repository variable for an explicitly authorized integration. This CI gate supplements, but does not replace, GitHub branch protection and repository permissions.

## 3. Mandatory task lifecycle
Every engineering task, including documentation and infrastructure tasks, must be registered in tasks/register.json and managed through scripts/task-controller.mjs. Do not use chat history as the authoritative task record.

Only one **normal task** may be active. The permanent `SIM-UI` standing task is not an active task, does not occupy the active slot and is never paused or completed. It may remain open while any normal task is active. Normal tasks still cannot be activated or resumed while another normal task is active. Work proceeds through these stages in order:

1. **INSPECT** — read relevant files, dependencies, tests and architecture. No implementation changes.
2. **ASSESS** — document findings, defects, risks and constraints. No implementation changes.
3. **PLAN** — define exact scope, affected files, implementation batches, dependencies and acceptance criteria. No implementation changes.
4. **IMPLEMENT** — execute only the approved plan, in small logical batches.
5. **VERIFY** — run proportionate checks, inspect the final diff and record outcomes. Do not add features during verification.

Use the controller to record evidence and advance exactly one stage at a time. Evidence must be specific and truthful; never claim to have read, tested or inspected something that was not actually accessed or executed.

Moving from PLAN to IMPLEMENT requires explicit owner approval. Pass --approved to task:advance only after that approval has been given. A general instruction to investigate does not authorize implementation.

### Task scope and findings
- One active normal task at a time; `SIM-UI` is the sole standing-task exception and never occupies that slot.
- `SIM-UI` is permanently open and receives presentation-only UI maintenance without lifecycle transitions, checkpoints, `changedFiles` updates or task-register edits.
- UI-only commits must use a `[ui-maintenance]` commit subject prefix, or local verification may opt in with `TASK_UI_MAINTENANCE=1`. The guard then attributes changes to `SIM-UI` only when every changed path is within its scope and matches the presentation allowlist: React view files (`.tsx`/`.jsx`), stylesheets, static UI assets, and component tests (`tests/unit/**/*.test.tsx`/`.jsx`). Backend functions, database files, business logic modules, configuration, dependencies and unrelated tests remain under normal task governance. Do not mix UI maintenance and normal task changes in the same commit.
- Do not expand scope silently.
- Record unrelated discoveries as queued follow-up tasks; do not implement them in the current task.
- Split oversized tasks into bounded tasks before implementation.
- Reuse prior inspection evidence; re-inspect only when files or dependencies have changed or evidence is insufficient.
- Use targeted tests and checks first. Run the full build when the change warrants it or before final completion where required.
- Do not dump or scan the entire repository when a targeted inventory is sufficient.

### Checkpoints and recovery
Every stage transition automatically writes a checkpoint containing the completed stage, timestamp, branch, Git status and changed paths. Do not create a duplicate manual checkpoint for the same transition. Use npm run task:checkpoint after a meaningful implementation batch or before pausing. A checkpoint records the note, current stage, branch, Git status and changed paths.

After interruption, resume from the last confirmed checkpoint. Do not restart completed stages or repeat repository-wide investigation without a specific reason. If a checkpoint reveals a different branch, stop and ask; never auto-correct it.

## 4. Task completion and register maintenance
A task is not complete merely because implementation appears finished.

The controller must refuse task closure unless:
1. The task reached VERIFY.
2. VERIFY evidence is present.
3. At least one verification check is recorded and every recorded check passed.
4. The final diff review is explicitly confirmed.

When closing a task, the controller updates status and completion timestamp, records outstanding items, clears the active task and identifies the next queued task. It must not activate the next task automatically.

The task register update is part of the task deliverable and must be included in the authorized change set so the record persists with implementation. Never mark a partial task complete. If blocked, record the reason and preserve progress.

## 5. Task controller commands
- npm run task:status — show active, queued, blocked and completed tasks.
- npm run task:create -- ID "title" — register a queued task.
- npm run task:activate -- ID — activate a queued task when no other task is active.
- npm run task:advance -- --evidence "..." — advance one stage and automatically save a checkpoint.
- npm run task:advance -- --evidence "approval evidence" --approved — advance PLAN to IMPLEMENT only after explicit owner approval.
- npm run task:checkpoint -- --note "..." — save an additional checkpoint after a meaningful implementation batch or before pausing.
- npm run task:record-check -- --name "..." --status passed|failed|not-run — record verification.
- npm run task:review-diff -- --confirmed — record final diff review.
- npm run task:complete -- --evidence "..." — close a verified task.
- npm run task:block -- --reason "..." — preserve and block a task.
- npm run task:validate — validate register structure and invariants.
- npm run task:guard — compare actual changed paths with the active normal task's approved scope and changedFiles record.
- npm run task:guard:ui — explicitly validate a presentation-only batch against the permanent SIM-UI allowlist without modifying the standing task record.
- npm run task:test — run controller tests.

The controller records state locally; it does not create/switch branches, commit, push, merge, deploy or alter GitHub settings. It cannot independently establish whether an AI genuinely understood inspected files: stage evidence is an explicit accountability record. Build and CI validation detect malformed register state and controller regressions, not the truth of an agent's claims.

## 6. Pre-work procedure
Before modifying files:
1. Read this document in full.
2. Confirm active task and current stage using npm run task:status.
3. Confirm branch and Git status.
4. Inspect relevant source, dependencies, tests and public entrypoints.
5. Preserve existing user work.
6. Record findings and plan before implementation.
7. Keep changes within approved task scope.

Do not claim to have inspected files that were not actually accessed. If the working tree contains unrelated changes, preserve them and do not include them in the task change set.

## 7. Engineering standards
### General
- Prefer small, focused, maintainable changes.
- Preserve existing architecture unless a change is explicitly approved.
- Do not rewrite files unnecessarily or introduce duplicate implementations.
- Do not make unrelated improvements or remove functionality outside scope.
- Avoid unnecessary dependencies and abstractions.
- Follow established naming, folder and public-entrypoint conventions.

### TypeScript and React
- Maintain type safety; avoid unjustified any and type assertions.
- Reuse existing types, components, hooks, providers and services.
- Keep components focused and avoid duplicated business logic.
- Preserve rendering behaviour unless changes are requested.
- Handle loading, error, empty and success states appropriately.

### CSS and UI
- Respect the existing design system and semantic tokens.
- Avoid arbitrary design values when established tokens exist.
- Avoid global CSS changes when scoped styles are sufficient.
- Preserve responsive behaviour.
- Do not redesign UI during functional fixes or refactoring unless requested.

### Architecture
- Inspect architecture before introducing folders, abstractions or dependencies.
- Reuse existing utilities and services.
- Avoid unnecessary cross-subsystem coupling.
- Keep business logic separate from presentation where architecture supports it.
- Route imports through established public subsystem entrypoints where required by architecture checks.

## 8. Scope isolation and data restrictions
Work only within the active task's approved scope. Cross-subsystem changes require explicit authorization when they exceed that scope.

Customer name and phone number collected during checkout are used strictly for order processing and fulfilment. Do not introduce customer profiles, segmentation, customer analytics, comparisons, lifetime-value tracking, repeat-customer reporting or marketing analytics unless the owner explicitly changes this policy.

## 9. Verification and reporting
Run checks proportionate to the change. The task guard is part of npm run build and CI. Normal changes must be within the active normal task scope and listed in its `changedFiles` record. A separate UI-only batch may use the SIM-UI standing path only when explicitly marked and every changed file passes the presentation allowlist; this does not exempt backend, data, business logic, dependency or configuration changes. Normal-task stage transitions and checkpoints continue to capture changed paths. Depending on scope, use TypeScript, targeted tests, unit tests, architecture checks, lint, production build, runtime checks and Git diff review.

Distinguish between checks executed, passed, failed, not run and manual behaviour not verified. Never claim success without executing the check.

At task completion, report:
1. What changed and why.
2. Files affected.
3. Verification commands and actual results.
4. Outstanding issues and risks.
5. Active task register state.
6. Branch and Git state when available.

## 10. Stop conditions
Stop and ask the owner if:
- The current branch is not codex/simatu-work.
- Task scope or required approval is unclear.
- Existing work may be overwritten or lost.
- A protected branch or unauthorized Git operation is involved.
- An architectural decision exceeds approved scope.
- Required verification cannot be completed and no safe alternative exists.

Never bypass these conditions for convenience.

## 11. Supabase database migrations in Termux
When applying migrations from the user's Termux environment, load SUPABASE_DB_URL from the repository .env. Do not assume DATABASE_URL is defined or use a local PostgreSQL socket.

Required migration command:

    cd ~/simatu && set -a && source .env && set +a && psql "$SUPABASE_DB_URL" -X -v ON_ERROR_STOP=1 -f path/to/migration.sql

Replace the path with the exact migration file. This loads environment variables, uses the hosted Supabase PostgreSQL URL, disables psql startup-file processing and stops on the first SQL error.

After applying a migration, verify intended tables, columns, indexes, constraints or policies using the same connection-loading pattern, for example:

    cd ~/simatu && set -a && source .env && set +a && psql "$SUPABASE_DB_URL" -X -v ON_ERROR_STOP=1 -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"

Never fall back to DATABASE_URL, a local socket or a guessed database variable. If SUPABASE_DB_URL is missing, inspect established environment configuration rather than inventing connection setup. Confirm the target is the intended development database before executing migrations. Never run migrations against production without explicit owner authorization.


## 12. Deployment architecture and environment ownership

Simatu has two intentionally separate application deployment targets. Preserve this routing in all repository, CI/CD and platform work.

| Platform | Simatu role | Git branch | Expected deployment behavior |
|---|---|---|---|
| Vercel | Production application server | `main` | Every push to, or merge into, `main` triggers a Vercel Production deployment and updates production domains. |
| Netlify | Beta application server | `beta` | Every push to, or merge into, `beta` triggers the Netlify beta deployment. |

### Vercel production
- The Vercel project connected to `Yothabo/simatu` must use `main` as its Production Branch.
- Git pushes and merges to `main` are the normal production release mechanism. Do not replace this with a workflow that deploys `codex/simatu-work` or `beta` to production.
- `codex/simatu-work` and other non-production branches may create Vercel Preview deployments for validation only. A preview deployment is not a production release.
- Production domains and aliases must remain attached to the Vercel Production environment, whose source branch is `main`.

### Netlify beta
- The Netlify site is the beta deployment target. Its branch deployment configuration must deploy `beta` automatically on pushes and merges to that branch.
- If Netlify represents this site-wide target using a setting named “production branch”, configure that setting as `beta`; this is Netlify's internal label for the beta site and does not make it Simatu production.
- Do not route `main` pushes to the Netlify beta site, or route `beta` pushes to Vercel Production.

### Supabase integration and data boundaries
- Vercel is connected to Supabase. Preserve the Vercel–Supabase integration and its environment-variable synchronization; do not replace integration-managed credentials with guessed or copied values.
- Vercel Production deployments from `main` must use the intended production Supabase project and production credentials.
- Vercel Preview deployments must not silently inherit production database credentials for test writes. Use a matching Supabase preview branch or explicitly isolated preview credentials where preview database access is required. Verify the mapping before relying on it.
- Netlify beta must use the owner-designated beta Supabase configuration. Do not assume it is the same database as Vercel Production, and do not change its target without explicit owner direction.
- Keep database URLs, API keys, JWT secrets and service credentials server-side where required. Never print, commit, or copy secret values between environments.
- A frontend deployment does not authorize a database migration. Production migrations require explicit owner authorization and the repository's approved migration procedure.

### Deployment safety
- Never manually deploy, promote, alias, or release a work-branch or beta build to Vercel Production.
- Never change Vercel's Production Branch, Netlify's beta branch configuration, custom domains, or Supabase environment mappings without explicit owner authorization for that configuration change.
- Before diagnosing a deployment, identify the platform, Git branch, deployment target, commit and associated Supabase environment. Report Preview, Beta and Production distinctly.
- Automatic deployments are expected only from their designated branch: Vercel Production from `main`; Netlify Beta from `beta`. A successful preview build does not prove either release path is configured correctly.
