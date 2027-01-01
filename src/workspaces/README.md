# Simatu application workspaces

Simatu has three participant-facing workspaces. These are application boundaries, not separate marketplaces.

- **Client** — discovers and compares service providers, communicates, submits enquiries, agrees offers and manages bookings.
- **Provider** — manages one provider identity, service capabilities, prices, coverage, availability, enquiries, offers, conversations and bookings.
- **Admin** — governs platform taxonomy, provider verification/publication, safety, access, moderation and operational oversight.

## Boundary rules

1. Each workspace owns its pages, layouts, components, hooks, state, data access and presentation.
2. A workspace must not import another workspace's private implementation.
3. Cross-workspace behaviour is expressed through domain contracts and authorised server APIs, never by importing another workspace's UI.
4. Shared code belongs in `src/shared` only when it is genuinely participant-neutral. Service rules belong in `src/domain`; platform operations belong in the admin workspace.
5. The app shell registers workspace entrypoints. It does not implement participant workflows.
6. Authentication and authorisation are enforced by the server. Hiding a route or button is not an access-control boundary.
7. A workspace is not considered implemented merely because its directory or API endpoint exists. Its user journeys, server contracts and tests must be present.

## Current implementation status

| Workspace | Current implementation | Status |
|---|---|---|
| Client | Moodboard discovery, account utility pages, safety guidance, calendar and local chat surfaces | Partial; provider matching and booking workflows are in progress |
| Provider | Provider catalogue migration is authored but unapplied; guest discovery read APIs exist, but no provider self-service UI or account workflow | Backend foundation only |
| Admin | Super Admin authentication and Moodboard taxonomy administration | Partial; provider review and wider governance modules remain outstanding |

The provider workspace intentionally has no application route until there is a real provider-facing workflow to expose.
