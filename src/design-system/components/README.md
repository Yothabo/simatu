# Design-system component implementations

This is the public component layer of Simatu's central design system. Components here are available to Client, Provider, Admin and shared product surfaces.

## Rules

1. Components consume the central foundations in `src/design-system/foundations`.
2. Components must not define workspace-specific brand colors, fonts, spacing scales, radius systems or motion systems.
3. Components must not import feature-private modules or create circular dependencies.
4. Every component documents meaningful interaction and accessibility states in a sibling `.states.md`.
5. Components with cross-workspace use belong here; workspace-specific compositions and workflows remain in `src/workspaces/*`.

## Shared page composition

- `PageToolbar` owns the floating back/action controls used by category detail and standalone pages.
- `DiscoveryPageShell` owns the canonical category-style hero, fade, title placement, toolbar and content surface.
- `SubcategoryCarousel` owns the shared horizontal track, chip states and empty rail geometry.

## Specialised components

The `Admin*` components provide specialised Admin workflow behaviour while consuming the same central foundations. They are not a separate theme or design system.
