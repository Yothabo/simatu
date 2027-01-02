# Simatu design system

This is the single source of truth for Simatu's visual language across Client, Provider, Admin and shared product surfaces.

## Canonical entrypoint

Import `src/design-system/foundations/index.css` once from the application entrypoint. It assembles:

- Brand colors and semantic feedback colors
- DM Sans typography and type scale
- 4px-based spacing
- Sizing, layout and responsive breakpoints
- Motion, effects and elevation language
- Semantic `--simatu-*` tokens

New UI code should use semantic `--simatu-*` tokens. The existing `--hp-*` variables are compatibility names retained for Moodboard and dock styles.

## Component boundaries

- `src/shared/components/ui`: workspace-neutral primitives.
- `src/design-system/components`: existing Admin component implementations and compatibility layer during migration. These are not a separate theme.
- `src/workspaces/*`: workspace-specific compositions and workflows.

Admin must use the same palette, typography, spacing, shape, motion and interaction foundations as the homepage. It may have Admin-specific information architecture and specialized components, not a separate visual identity.

## Migration rule

Do not create parallel token sets. When an existing component uses literal visual values or old Admin variables, migrate it to the central semantic token API while preserving its behavior and checking visual regressions. Retain compatibility aliases until all consumers have moved.

## Shared components

- `SubcategoryCarousel` is the canonical horizontal subcategory track for Client, Provider, Admin and other product surfaces. Import it from `src/design-system` (or `src/design-system/components`).
- The consuming page supplies items and callbacks. The component owns positioning, scrolling, chip states, focus treatment and empty-track geometry.
- Use `showEmptyTrack` when a page needs the carousel rail visible before subcategory data exists. It renders no labels or selectable placeholder items.
- Do not add page-specific CSS to reposition or restyle the carousel. Place it inside a positioned hero/surface and use the shared component contract.

## Category-based page composition

- `DiscoveryPageShell` is the canonical full-page composition for client-facing pages: full-bleed 16:9 image hero, bottom fade, floating `PageToolbar`, optional global `SubcategoryCarousel`, title placement and shared content surface.
- Category detail views use the same `PageToolbar` primitive through `CategoryToolbar`; standalone pages use `DiscoveryPageShell`. Do not recreate toolbar geometry or hero gradients in page-local CSS.
- Use `usePageNavigation` from `src/shared/hooks/usePageNavigation` for back navigation. It returns to the actual history origin and falls back to the Moodboard only for direct-entry routes.
- The client Moodboard is intentionally kept mounted beneath client pages. Page navigation must not remount the discovery root or reset its category, scroll, and dock state.
