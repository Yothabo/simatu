# Simatu Cooperative

Simatu is a marketplace and business network platform built for discovery, commerce and opportunity.

## Platform capabilities
- Marketplace product discovery across participating businesses.
- Shared product catalogue and global cart.
- Centralised checkout and marketplace order processing.
- Business and provider discovery.
- Provider service and booking workflows.
- Central platform administration.
- Customer identity and order ownership.
- Administrative activity and security controls.

## Technology stack
- React 18 and TypeScript
- Vite and Tailwind CSS
- Supabase and PostgreSQL
- Vercel Node.js Functions

## Getting started
Requirements: Node.js and npm.

    npm ci
    cp .env.example .env
    npm run dev

For the integrated local application and API workflow, install the Vercel CLI and link this repository to the existing Simatu Vercel project once with `vercel link`. Copy `.env.example` to `.env`, add the required non-production values, then run `npm run dev:local`. This starts the Vite frontend at `http://127.0.0.1:5173` and the Vercel development runtime at `http://127.0.0.1:3000`; open port 5173 in the browser. Vite proxies `/api` requests to the Vercel runtime on port 3000. Use `npm run dev` only when you intentionally want the frontend without the Vercel API runtime. Netlify CLI and Netlify emulation are not part of the development workflow.

## Available commands
| Command | Description |
|---|---|
| npm run build | Task validation, TypeScript, architecture, production build and size checks |
| npm run lint | Run ESLint |
| npm run test:unit | Run unit tests |
| npm run task:status | Show active, queued, blocked and completed tasks |
| npm run task:create -- ID "title" | Register a queued task |
| npm run task:activate -- ID | Activate a queued task |
| npm run task:advance -- --evidence "..." | Record evidence and advance one stage |
| npm run task:checkpoint -- --note "..." | Save a checkpoint and capture Git state |
| npm run task:record-check -- --name "..." --status passed | Record verification outcome |
| npm run task:review-diff -- --confirmed | Record final diff review |
| npm run task:complete -- --evidence "..." | Close a verified task and select the next queued task |
| npm run task:validate | Validate register structure and invariants |
| npm run task:guard | Ensure changed files are scoped to and recorded against the active task |
| npm run task:test | Run task controller tests |

## Engineering task lifecycle
Every engineering task is tracked in tasks/register.json and follows five stages:

1. INSPECT — relevant files, dependencies and architecture; no changes.
2. ASSESS — findings, defects, risks and constraints; no changes.
3. PLAN — exact scope, files, implementation batches and acceptance criteria; no changes.
4. IMPLEMENT — execute only the approved plan in bounded batches.
5. VERIFY — run relevant checks, inspect the final diff and record outcomes.

The controller requires evidence to advance each stage. Moving from PLAN to IMPLEMENT requires explicit owner approval; use the --approved flag only after receiving it. Completion requires VERIFY evidence, all recorded checks passing and explicit final diff review. The register is updated and the next queued task is identified but not automatically activated.

Save checkpoints after each stage and meaningful implementation batch, and before pausing. On interruption, resume from the last checkpoint. Checkpoints capture branch, Git status and changed paths when Git is available.

The build and CI task guard compare changed files against the active task's declared scope and recorded file list; unregistered or out-of-scope changes fail verification. The controller does not create or switch branches, commit, push, merge or deploy. It cannot prove that an AI genuinely read or understood a file; evidence must accurately describe work actually performed. Register changes are local until included in the authorized task change set.

## Administration and security
Simatu uses central platform administration. Authorization, ownership, inventory access, order transitions and financial verification are enforced by server-side and database controls. Frontend navigation is not an authorization boundary.

## Development workflow
Follow AGENTS.md. The authorized implementation branch is codex/simatu-work. main is strictly prohibited. beta remains protected and requires explicit owner authorization for integration.

## Documentation
Architecture, implementation, security and operational documentation is maintained under docs/.

## Environment and security
- Keep credentials and private environment values in local environment files.
- Never commit .env or files containing secrets.
- Use .env.example as the reference for required environment variables.
- Keep production and non-production deployment configurations separate.
