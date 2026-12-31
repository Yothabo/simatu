# Simatu

Simatu is a **service-provider marketplace** connecting clients with independent people and businesses who offer services. Providers manage their services, availability and bookings; clients find an available provider, agree on a price and pay the provider directly.

## Product direction
- Service discovery across configurable categories and subcategories.
- Independent provider profiles, service menus, locations, availability and booking requests.
- An inDrive-style request and acceptance flow with fair, availability-first matching.
- Potential provider-funded platform commission, subject to formal commercial, legal and accounting approval. No commission rate or collection mechanism is approved for activation.
- Provider statements and commission allocation reporting are proposed only and remain subject to the same approval gate.
- Guest lead capture so clients can enquire without being forced to register.
- Central platform administration, provider access controls and audit history.

**Out of scope:** physical or digital goods sales, product catalogues, storefronts, shopping carts, product checkout, product inventory and customer payments collected by Simatu. Clients pay providers directly using cash, EFT or a provider-controlled payment link.

The commission base and fee design remain subject to the Version 1 financial approval process. The rate is not final; 10% is illustrative only. No monthly subscription, second service fee or live commission collection is approved.

## Technology stack
- React 18 and TypeScript
- Vite and Tailwind CSS
- Supabase PostgreSQL, Auth and Storage
- Vercel Node.js Functions

## Getting started
Requirements: Node.js and npm.

    npm ci
    cp .env.example .env
    npm run dev

For the integrated local application and API workflow, install the Vercel CLI and link this repository to the existing Simatu Vercel project once with `vercel link`. Copy `.env.example` to `.env`, add the required non-production values, then run `npm run dev:local`. This starts the Vite frontend at `http://127.0.0.1:5173` and the Vercel development runtime at `http://127.0.0.1:3000`; open port 5173 in the browser. Vite proxies `/api` requests to the Vercel runtime on port 3000. Use `npm run dev` only when you intentionally want the frontend without the Vercel API runtime. Netlify CLI and Netlify emulation are not part of the development workflow.

## Engineering task lifecycle
Every engineering task is tracked in `tasks/register.json` and follows five stages: INSPECT, ASSESS, PLAN, IMPLEMENT and VERIFY. The task controller requires evidence to advance each stage; moving from PLAN to IMPLEMENT requires explicit owner approval. Completion requires VERIFY evidence, passing recorded checks and final diff review.

The active execution sequence is recorded in `tasks/register.json`. The authorized implementation branch is `codex/simatu-work`; `main` is strictly prohibited and `beta` remains protected.

Task-only governance changes use the dedicated **Simatu Task Governance** workflow. Application changes use **Simatu Build Verification**, and the Supabase read-only metadata audit runs only for database-path changes or manual dispatch. Replaying an already successful task request is idempotent and does not execute its command twice.

## Development commands
| Command | Description |
|---|---|
| `npm run dev` | Start frontend-only Vite on port 5173 |
| `npm run dev:local` | Start Vite 5173 plus Vercel API runtime 3000 |
| `npm run build` | Task validation, TypeScript, architecture, production build and size checks |
| `npm run lint` | Run ESLint |
| `npm run test:unit` | Run unit tests |
| `npm run task:status` | Show active, queued, blocked and completed tasks |
| `npm run task:validate` | Validate task register structure and dependencies |

Follow `AGENTS.md` for repository, branch, task, security and Supabase migration governance. Never commit or push to `main`; never integrate into `beta` without explicit authorization.

## Documentation
The current product scope and service-only boundary are defined in `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`. The service request and booking lifecycle is defined in `docs/product/SERVICE_BOOKING_LIFECYCLE.md`. The provider commission and wallet model is documented separately as an approval draft in `docs/finance/COMMISSION_AND_PROVIDER_WALLET_POLICY.md`; it is not approved for implementation.

Use `docs/DOCUMENTATION_STATUS.md` as the documentation authority and status index. Historical retail/product/store documents are not active product requirements. Preserve generic security, privacy, identity, transaction-integrity, testing and release controls where applicable.

## Environment and security
- Keep credentials and private environment values in local environment files.
- Never commit `.env` or files containing secrets.
- Use `.env.example` as the reference for required environment variables.
- Keep service-role credentials server-side; never expose them to the browser.
