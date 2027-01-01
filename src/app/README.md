# Application composition

This directory owns the application shell: route registration, route guards, top-level provider composition, startup configuration and truly global styles.

The application has three participant workspaces:

- Client workspace: `src/workspaces/client`.
- Provider workspace: `src/workspaces/provider`.
- Admin workspace: `src/workspaces/admin`.

Routes import executable pages only through workspace public entrypoints. The app shell does not implement client discovery, provider operations or admin workflows.

The provider workspace is not routed until its provider-authenticated UI and server-authorised operations exist. Route visibility is not an authorisation boundary; all privileged operations must be enforced server-side.

The active application entry point is `src/app/main.tsx`, with route composition in `src/app/App.tsx`.
