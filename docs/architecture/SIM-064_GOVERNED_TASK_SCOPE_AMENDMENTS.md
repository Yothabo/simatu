# SIM-064 — Governed Task Scope Amendments

## Status
PLAN. Repository implementation is authorized under the owner's standing instruction to resolve Simatu repository and task-governance blockers. Work is restricted to `codex/simatu-work`. No protected-branch operations, deployments, hosted database writes, or migration execution are included.

## Problem
SIM-063's implementation changed the Moodboard discovery endpoint and taxonomy migration, but its registered scope omitted the two verification suites required to prove those changes. The task was correctly paused because the task controller had no safe mechanism to amend an existing task's scope. Direct edits to `tasks/register.json` are prohibited.

## Design
1. Add an `amend-scope` task-controller command for queued or paused tasks only.
2. Accept one or more repository-relative paths and a non-empty reason.
3. Reject absolute paths, parent-directory traversal, malformed characters, duplicate entries, empty paths and trailing separators.
4. Record every amendment in `scopeAmendments` with the added paths, reason, timestamp, task status and repository-owner actor marker.
5. Expose the command only through the existing remote request processor, whose context checks require the repository owner, the Simatu repository and `refs/heads/codex/simatu-work`.
6. Validate request keys, path arrays and reason length before forwarding to the controller.
7. Add controller and request-processor tests for accepted, rejected and unauthorized lifecycle states.
8. Amend paused SIM-063 to include `tests/unit/discovery-taxonomy.test.ts` and `tests/unit/vercel/marketplace-discovery-tiles.test.mjs`, then resume it through the task controller.
9. Finish SIM-063 implementation and verification, including final diff review. Keep database migration execution and deployments outside scope.

## Verification
- Task-register lifecycle validation.
- Task-scope guard.
- Task-controller unit tests.
- Remote task-request processor unit tests.
- TypeScript check.
- Architecture checks.
- Production build.
- Full unit suite.
- A recorded scope-amendment audit entry for SIM-063.
- SIM-063's discovery tests prove a missing taxonomy relation and other database errors return optional empty metadata without blocking the Moodboard's local tile catalogue.

## Safety boundaries
- No direct edits to `tasks/register.json`; all state changes use the task controller.
- No operations on `main` or `beta`.
- No Vercel deployment or hosted Supabase DDL/DML.
- No enabling of categories, provider onboarding, service publishing or booking capabilities.
