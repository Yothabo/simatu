# Admin workspace

The admin workspace is the platform-governance experience. It is not a provider workspace and must not be used for ordinary provider self-service.

## Responsibilities

- Platform administrator authentication and privileged session management.
- Service taxonomy governance and publication.
- Provider verification, discoverability and service eligibility decisions.
- Safety, complaints, moderation, appeals and abuse controls.
- Platform configuration, operational oversight and audit review.

## Current implementation locations

The public entrypoint in `index.ts` composes the existing Super Admin page from `src/pages/admin`. Admin authentication and feature modules remain under `src/features/admin` during the gradual migration.

## Authority boundary

Admin-only actions must be authorised by the server against the platform administrator identity and recorded where they change material platform state. Provider accounts cannot grant themselves admin privileges or self-approve verification/publication.
