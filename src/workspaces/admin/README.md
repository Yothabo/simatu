# Admin workspace

The Admin workspace owns platform governance, service taxonomy management, provider oversight and administrative workflows.

## Visual system

Admin uses the central Simatu design system at `src/design-system/foundations`. The homepage established the visual language and is the source of truth for palette, typography, spacing, sizing, motion, effects and responsive foundations.

Admin-specific components may expose Admin workflow behavior and composition, but they must use the central semantic tokens. Do not introduce an Admin-only palette, font family, spacing scale, radius system or theme.

The `design-system/index.ts` file is a compatibility entrypoint for Admin-owned components. It is not a separate visual system. Existing Admin styles still use `--admin-*` aliases while those consumers are migrated to `--simatu-*`.

## Authority

Admin controls platform governance. Provider self-service and client discovery must not import Admin workflows or inherit Admin authorization logic.
