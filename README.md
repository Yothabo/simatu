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
- Netlify Functions

## Getting started

Requirements: Node.js and npm.

Install dependencies:

    npm ci

Create and configure the local environment file:

    cp .env.example .env

Start the application:

    npm run dev

Start Vite with local Netlify Functions:

    npm run dev:local

## Available commands

| Command | Description |
|---|---|
| `npm run dev` | Start Vite |
| `npm run dev:local` | Start Vite and local Netlify Functions |
| `npm run build` | TypeScript, architecture, production build and size checks |
| `npm run build:analyze` | Build and analyse file sizes |
| `npm run lint` | Run ESLint |
| `npm run test:unit` | Run unit tests |
| `npm run preview` | Preview the production build |

## Administration and security

Simatu uses central platform administration. Authorization, ownership, inventory access, order transitions and financial verification are enforced by server-side and database controls. Frontend navigation is not an authorization boundary.

## Development workflow

All implementation work must follow the repository's branch governance and the active work-branch instructions. Protected branches must not be modified without explicit authorization.

## Documentation

Architecture, implementation, security and operational documentation is maintained under `docs/`.

## Environment and security

- Keep credentials and private environment values in local environment files.
- Never commit `.env` or files containing secrets.
- Use `.env.example` as the reference for required environment variables.
- Keep production and non-production deployment configurations separate.
