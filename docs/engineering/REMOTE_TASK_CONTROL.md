# Remote task control

Simatu task lifecycle operations can be submitted through GitHub without a local Termux checkout.

## Authorization and safety

- Requests are accepted only in `Yothabo/simatu`, from the repository owner account `Yothabo`, on `codex/simatu-work`.
- The processor hard-fails on every other actor, repository or ref. It never checks out, writes, resets, merges, pushes or otherwise operates on `main` or `beta`.
- Submit exactly one request file in a request-only commit, and wait until it is archived before submitting the next request. Do not put credentials, tokens, personal data or secrets in a request.
- Requests use a strict version-1 JSON schema and an explicit task-controller command allowlist. Values are passed as argument arrays; no shell command is evaluated.
- Processing is serialized. The processor restores the committed request file before invoking the task controller so the controller sees a clean working tree.
- A request remains in `task-requests/inbox/` if validation, task-controller execution, verification or push fails. It is moved to `task-requests/processed/` only after every required check passes and the processed commit is pushed.
- Processed request IDs cannot be reused for new commands. Re-delivery of the exact original request is idempotent: the processor verifies the original commit against its successful archive and exits without rerunning the controller or changing the branch. A mismatched or unsuccessful archive is rejected. GITHUB_TOKEN-generated commits do not recursively trigger the processor.
- Task-only changes run the dedicated lightweight **Simatu Task Governance** workflow (register validation, scope guard and task-controller/remote-processor regression tests). Application changes run **Simatu Build Verification** (TypeScript, architecture, production build and full unit tests). Supabase metadata audit runs only for database-path changes or manual dispatch. Request processing repeats the lightweight task checks before archiving.

## Submit a request in GitHub

1. Open the repository and select branch `codex/simatu-work`.
2. Create a file at `task-requests/inbox/req-YYYYMMDD-NNN.json` (use a unique lowercase ID of 6–48 characters containing letters, digits and hyphens).
3. Use one of the JSON shapes below. The top-level fields are always `version`, `requestId`, `command`, `taskId` and `args`.
4. Commit only that one request file to `codex/simatu-work`. The workflow starts automatically.
5. Follow the **Simatu Task Governance** run and its **Process owner task request** job in GitHub Actions. On success, the request appears under `task-requests/processed/`; on failure, it remains in the inbox with the workflow log explaining the rejected request or failed check.

To retry a failed request after correcting the cause, rerun the failed **Simatu Task Governance** workflow run or commit a corrected version of the same inbox file while it remains pending. Re-running an already successful delivery is safe and idempotent; do not submit a different command under a processed ID.

## Request schema and commands

All examples use `req-20261230-001`; replace it with a unique ID for each operation. Keep `taskId` in `SIM-NNN` format.

Activate a queued task:

```json
{
  "version": 1,
  "requestId": "req-20261230-001",
  "command": "activate",
  "taskId": "SIM-050",
  "args": {}
}
```

Advance a stage. Implementation requires the explicit `approved: true` owner approval flag when advancing from PLAN:

```json
{
  "version": 1,
  "requestId": "req-20261230-002",
  "command": "advance",
  "taskId": "SIM-059",
  "args": { "evidence": "Inspection evidence and source references.", "approved": true }
}
```

Record committed implementation paths after source commits have landed. This is useful when a remote push has already committed the implementation and the automatic working-tree checkpoint cannot see those paths:

```json
{
  "version": 1,
  "requestId": "req-20261230-003",
  "command": "record-committed",
  "taskId": "SIM-060",
  "args": { "base": "0123456789abcdef0123456789abcdef01234567" }
}
```

Replace the example SHA with the exact `implementationBaseSha` stored in the task's approved PLAN record. The task controller pins the current HEAD SHA when the PLAN-to-IMPLEMENT transition is processed; that SHA may be the owner-approved plan request commit. SIM-050 predates automatic baseline pinning, so its existing approved-plan commit remains explicitly pinned. The baseline must be an ancestor of the current branch HEAD. The controller reads committed paths using Git's NUL-delimited `--name-only -z` output, records only paths inside the active task's declared scope, and rejects unassigned paths. SIM-050 may delegate explicitly scoped governance paths to SIM-060; the completed SIM-060 scope remains available for historical path reconciliation and audit. Completing a delegated task does not erase its recorded ownership scope. Other tasks do not inherit that delegation.

Other supported commands and their exact `args`:

| Command | Required args | Optional args |
| --- | --- | --- |
| `create` | `title`, `priority` | `dependsOn`, `scope` |
| `checkpoint` | `note` | none |
| `archive` | `ids`, `reason` | `supersededIds` (paused tasks explicitly superseded by product direction) |
| `record-committed` | `base` (full 40-character commit SHA) | none |
| `record-check` | `name`, `status` | `details` |
| `review-diff` | `confirmed: true` | none |
| `pause` | `reason` | none |
| `resume` | none | none |
| `block` | `reason` | none |
| `complete` | `evidence` | `outstanding` |

`status`, `validate` and `guard` are intentionally not remote mutation commands. The processor rejects unknown fields, oversized values, invalid task IDs, duplicate dependencies/scopes, shell separators and unsupported commands.

## Recovery and audit trail

- A failed run does not commit the task-register mutation and does not move or delete the inbox request. A rerun starts from the latest committed branch state.
- If a push fails because the branch advanced concurrently, the request remains in the inbox; rerun it against the latest branch after checking the intervening commit.
- The processed JSON record includes the original request, actor, timestamp and workflow run URL. The GitHub Actions run and bot commit form the audit trail.
- The task controller remains authoritative for dependency checks, plan approval, lifecycle transitions, checkpoints, verification checks and completion requirements. Remote control does not bypass those invariants.
