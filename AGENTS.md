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
- Every queued normal task must declare priority `P0`, `P1` or `P2` and a dependency array. Dependencies must reference registered task IDs, must not contain duplicates or cycles, and a task cannot depend on itself.
- A queued task may be activated only after every declared dependency is `complete`. A blocked, paused, active or merely implemented dependency does not satisfy this gate.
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
- npm run task:create -- ID "title" --priority P0|P1|P2 [--depends-on "SIM-001;SIM-002"] — register a queued task with explicit priority and optional prerequisites.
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

Guest contact details may be collected only when a person explicitly submits a service enquiry or booking lead. Use those details only to respond to that enquiry and manage the requested service interaction; apply documented consent, retention, access and deletion rules. Do not create customer profiling, segmentation, lifetime-value tracking, repeat-customer marketing or unrelated analytics. Simatu does not collect client service payments; clients pay providers directly.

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


## 12. Unified pre-pilot system and deployment rules

Until the January 2027 pilot has been completed and evaluated, Simatu is one integrated pre-pilot system. Do not introduce a production environment split during this phase. The owner has approved Vercel as the sole intended application/API runtime. The remaining route and scheduler parity review and Netlify runtime retirement are tracked under SIM-058; SIM-018 is historical and superseded.

### Current operating model
- Maintain one application codebase and one frontend.
- Maintain one backend/API system on Vercel. The owner has explicitly authorised complete retirement of Netlify. Migrate every request handler, shared runtime service, scheduled job, local-development workflow, CI integration and route before removing its Netlify implementation. Do not retain a Netlify compatibility adapter as the final architecture and do not introduce NestJS or a second backend.
- Use one shared, non-production Supabase testing database for local development and deployed pilot testing. Confirm the configured project is the intended test project before any data-changing operation.
- Vercel is the sole intended application hosting and backend runtime. Local development must use Vercel-compatible tooling. Do not use Netlify as a runtime, deployment target or API proxy after migration.
- Complete the remaining Vercel runtime parity and Netlify code retirement under SIM-058 after service routes and required schedules have been verified. This authorises code, configuration, documentation and test changes on `codex/simatu-work`, but does not authorise deployment, production cutover, domain/DNS changes, hosted secret changes, Netlify cron deactivation or changes to protected branches. Those operations require separate explicit approval.
- Development and verification are local-only on `codex/simatu-work`; Vercel is not a development preview, review-app or deployment channel.
- The Vercel project `simatu` must be linked only to `Yothabo/simatu`. Its only permitted automatic Git deployment source is the `beta` branch. The Vercel Production Branch setting must be `beta`; this is a separate dashboard setting and must be confirmed in Project Settings → Environments → Production → Branch Tracking.
- Do not allow automatic Vercel deployments or previews from `codex/simatu-work` or any other non-`beta` branch. The root `vercel.json` `git.deploymentEnabled` map is the repository-side enforcement for automatic Git deployments.
- No manual Vercel deployments are permitted: do not deploy through the CLI, API, dashboard, Deploy Hooks, Vercel Drop or external CI. This is an owner operating rule, not a technical block on the current Hobby plan; Vercel Deployment Policies require Pro or Enterprise.
- `git.deploymentEnabled` suppresses automatic Git deployments for non-matching branches. It does not guarantee that Vercel will not receive Git event metadata or retrieve repository configuration/source, and it does not block separate manual deployment methods.
- A deployment from `beta` is still prohibited until the owner explicitly authorizes that exact deployment. Do not merge, push, modify or otherwise operate on `beta` without explicit owner authorization.
- Keep one stable, verified Resend sender-domain configuration across development and pilot. Do not rotate domains per deployment; keep credentials server-side and verify sender configuration before enabling transactional delivery.
- Route administrator invitations, service booking notifications and requested guest-lead follow-ups through the Vercel-native shared email service using the verified sender identity. See `docs/architecture/COMMUNICATIONS_ARCHITECTURE.md`.
- Do not collect or process client service payments: clients pay providers directly by cash, EFT or a provider-controlled payment link. Provider commission-balance top-ups must remain simulated/test until the provider ledger, legal treatment and payment channel are separately reviewed and approved. Never treat customer service funds as Simatu funds.

### Product boundary
- The active customer-facing experience is the Kinetic Moodboard and its category/subcategory discovery foundation.
- Keep the product focused on independent service-provider discovery and direct client-to-provider relationships.
- Do not introduce goods retail, storefront management, inventory management or product-commerce workflows.

### Data and access safeguards
- The shared Supabase database is non-production and must contain only authorised development/pilot data.
- Preserve clear test-fixture identification and isolation. Do not allow synthetic fixtures to appear as ordinary user-facing data.
- Do not run destructive SQL, hosted migrations, bulk fixture operations or schema changes without explicit owner approval and a verified target.
- Keep service-role keys, database URLs, Resend credentials and payment secrets out of frontend bundles, logs and source control.
- Keep authentication, role checks, authorization boundaries, transaction integrity and auditability enforced by the backend even in the shared test environment.
- Guest lead contact details are purpose-limited to the service enquiry or booking the person requested. Do not use them for profiling, segmentation, lifetime-value calculations or unrelated marketing analytics; support access, correction, retention and deletion controls.

### Pilot delivery sequence
1. Complete the integrated application and database workflows.
2. Validate TypeScript, architecture rules, unit tests, API behaviour, security boundaries and critical service discovery, booking, provider-ledger and administrator journeys.
3. Do not deploy as part of routine development or verification. A beta deployment may occur only after the owner explicitly authorizes that exact deployment; Vercel must use beta as its Production Branch and must not create previews from development branches.
4. Verify the deployed frontend, API, shared testing database, authentication, provider media, transactional email, service booking and simulated provider commission top-up paths together; clients continue paying providers directly.
5. Stabilise pilot findings and confirm the pilot outcome.
6. Only after successful pilot completion, assess whether production infrastructure, separate databases, production domains, release branches, hosting changes, backups and operational service levels are required.

Scalability, security, recoverability and clear module boundaries remain design requirements. Do not implement additional infrastructure or distributed services until measurable pilot needs justify them.

### Branch and operation governance
- The only authorised development branch is `codex/simatu-work`.
- Never checkout, modify, commit to, push to, merge into, reset or delete `main`.
- `beta` remains protected. Do not modify or integrate into it unless the owner explicitly authorises that exact operation.
- Do not create additional work, Beta or Production branches.
- Approval to implement does not authorise a deployment, hosted database mutation, protected-branch operation or production release. Obtain explicit approval for those operations.


## 13. Service-only product scope clarification

The service-provider-only scope supersedes earlier references in this file to stores, storefronts, retail products, inventory, product checkout and store customer records. These terms may remain in parent-company corporate governance where they describe a separate corporate entity, but they are not Simatu marketplace product capabilities. Current product authority is `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`. Do not restore Yotaabo/Poshies retail stores or goods commerce. The Vercel, Supabase, branch, task-governance, deployment and authorization restrictions above remain in force.
## 14. Shared floating dialogs and UI non-regression invariants

The More menu and attachment picker are instances of the same anchored FloatingDialog. Their interaction contract is established and must not be weakened or replaced by parallel implementations.

### Required dismissal behaviour
- Clicking the trigger while its dialog is open must close that dialog. Clicking it while closed must open it.
- Clicking inside the dialog must not dismiss it.
- Clicking outside the dialog must dismiss it.
- Pressing Escape must dismiss it.
- Selecting a menu action or attachment action must close the dialog before performing navigation or opening the file picker.
- The trigger must remain an actual reachable pointer target while the dialog is open. Do not place a full-viewport, pointer-active backdrop over the trigger.
- Implement outside-pointer dismissal at the document level. Ignore pointer events whose target is inside either the dialog panel or its own anchor. This allows the trigger's normal click handler to perform the open/close toggle. The dialog must not intercept its anchor's click.
- Do not add a second competing dismissal handler or invert/toggle state from a close callback. Close callbacks must set state explicitly to false.

### Layering and viewport behaviour
- Keep the dialog portal-backed and anchored to its trigger.
- Preserve VisualViewport-aware placement, viewport clamping, resize/scroll observation, bounded height and internal scrolling.
- Keep the floating layer non-interactive outside the dialog itself (pointer-events: none on the layer; pointer interaction enabled on the dialog). Do not reintroduce a backdrop that blocks the trigger.
- More and attachment must continue using the same shared primitive and the same centralized floating elevation token. Do not create a separate attachment-only positioning or z-index system.

### Regression prevention and change discipline
- Before changing shared dialog code, inspect the current implementation, both call sites, trigger handlers, state owners and existing tests. Do not infer behaviour from CSS appearance alone.
- Add or update regression tests for all dismissal paths: trigger toggles closed, outside click closes, inside click stays open, and Escape closes. Tests must verify the actual event/interaction contract, not only the presence of source-code strings where behavioural tests are feasible.
- Preserve the already verified viewport placement and long-message composer sizing when changing dismissal behaviour. Run the focused dialog tests, TypeScript, production build and full unit suite after a shared-dialog change.
- Do not refactor or rewrite unrelated code to solve a local defect. Change only the smallest responsible implementation surface, and only when inspection identifies a concrete defect or a required architectural reason.
- When a previously fixed defect returns, identify the regression mechanism, add a durable invariant here and a regression test before considering the repair complete. Do not repeatedly patch symptoms or reintroduce a known competing implementation.
- A passing automated build is not a substitute for checking the actual pointer interaction in the browser. Record visual verification separately and truthfully.
