# Source architecture

Simatu has three distinct participant workspaces, reusable platform UI primitives, domain rules and independently owned product systems.

## Ownership map

```text
src/
├── app/                         # Application bootstrap, routing and global shell
├── shared/                      # Workspace-neutral primitives and utilities
│   ├── components/
│   │   └── ui/
│   │       ├── Badge/
│   │       ├── Button/
│   │       ├── Card/
│   │       ├── FormField/
│   │       ├── SelectInput/
│   │       ├── TextArea/
│   │       └── TextInput/
│   ├── hooks/
│   └── utilities/
├── workspaces/
│   ├── client/                  # Service seeker experience
│   │   ├── discovery/           # Client-owned provider discovery API boundary
│   │   └── pages/
│   ├── provider/                # Provider self-service boundary; screens/workflows pending
│   └── admin/                   # Platform governance boundary
│       └── design-system/       # Admin-only design-system public entrypoint
├── domain/                      # Service taxonomy and business-domain rules
├── systems/
│   └── homepage/                # Reusable Moodboard and dock discovery system
├── features/
│   └── admin/                   # Existing Admin feature implementation (migration in progress)
├── pages/                       # Remaining route-level legacy pages, including Admin implementation
└── design-system/               # Existing Admin-only design-system implementation (legacy location)
```

## Component ownership

- `shared/components/ui` contains neutral controls that can be used by client, provider and admin without inheriting another workspace's theme.
- `shared/components/Modal`, `ConfirmModal` and `SharedImage` are generic shared components.
- `workspaces/admin/design-system` is the intended import boundary for Admin-specific controls. The implementation still lives at `src/design-system` for compatibility while its consumers are migrated.
- `systems/homepage` owns Moodboard and dock presentation and interaction. These are not generic shared components.
- Client, provider and admin business workflows belong to their respective workspaces. Shared UI must never own business rules or authority checks.

## Migration status

This is a transitional architecture, not a claim that every file has reached its final location. The Admin page and feature implementation still have legacy locations. The provider workspace is an ownership boundary, not a completed provider application. Remaining legacy paths must be migrated with import and regression verification rather than duplicated.
