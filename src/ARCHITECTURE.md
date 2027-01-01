# Source architecture

Simatu has three participant workspaces and one central visual design system. The homepage established the visual language; it is now the shared visual foundation for Client, Provider and Admin.

## Ownership map

```text
src/
├── app/                         # Application bootstrap, routing and global shell
├── design-system/               # Single central Simatu visual system
│   ├── foundations/             # Brand palette, typography, spacing, sizing, motion and effects
│   ├── components/              # Workspace-specific component implementations during migration
│   ├── themes/                  # Compatibility bridges into central tokens
│   └── tokens/                  # Typed token APIs backed by central foundations
├── shared/                      # Workspace-neutral UI primitives and utilities
│   ├── components/
│   │   └── ui/                  # Button, Badge, Card, FormField and native controls
│   ├── hooks/
│   └── utilities/
├── workspaces/
│   ├── client/                  # Service seeker experience and discovery API
│   ├── provider/                # Provider self-service boundary
│   └── admin/                   # Platform governance boundary
├── domain/                      # Service taxonomy and business-domain rules
├── systems/
│   └── homepage/                # Moodboard and dock product system; consumes central foundations
├── features/                    # Feature implementations pending workspace migration
└── pages/                       # Remaining route-level implementations pending workspace migration
```

## Central visual system

The canonical CSS entrypoint is `src/design-system/foundations/index.css`, imported once by `src/app/main.tsx`. Its source tokens are the established homepage palette, DM Sans typography, 4px spacing scale, sizing, motion, effects and breakpoints.

The semantic `--simatu-*` variables in `foundations/semantic.css` are the preferred API for new code. Existing `--hp-*` names are retained as compatibility aliases for the Moodboard and dock; they are not a separate homepage theme.

Admin's previous theme and typography APIs now resolve to the same central foundation tokens. Admin retains specialised component behavior and layout, but not a separate brand palette, font system, spacing scale or theme. The compatibility `--admin-*` variables exist only to migrate existing Admin styles without changing every component in one risky pass.

## Component ownership

- `shared/components/ui` contains neutral primitives usable by all workspaces. These consume central `--simatu-ui-*` semantic aliases.
- `systems/homepage` owns Moodboard and dock feature components. It consumes the central design system and is not itself the design-system owner.
- `workspaces/admin` owns Admin workflows and can compose shared primitives with Admin-specific components. Admin-specific behavior must not fork the central visual language.
- Client, Provider and Admin business workflows belong to their respective workspaces. Shared UI must never own business rules or authority checks.

## Migration status

The central token source and app-wide entrypoint are in place. Admin's token bridge has been aligned, but legacy Admin component CSS and inline styles still need a systematic pass to replace remaining literal visual values with semantic tokens. The Admin page and feature implementation also retain legacy locations. The Provider workspace is an ownership boundary, not a completed provider application. This is a verified migration stage, not a claim that all UI code is already fully modular.
