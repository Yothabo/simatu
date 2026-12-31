# Admin Design System

Standalone component library for platform administration. Its purpose is to provide consistent, accessible admin interaction primitives for provider, service taxonomy, booking support, safety and platform operations.

## Rules

1. Components here import only from approved tokens and themes.
2. Components must not import feature-private modules or create circular dependencies.
3. Every component has a sibling `.states.md` documenting default, hover, focus-visible, active, disabled, loading and error states where applicable.
4. Tokens are the source of color, size, spacing, radius and typography values.
5. Public Admin components are imported through the documented design-system entrypoint, not deep private paths.

## Scope

This library is for platform administration. It is not a provider-facing design system and must not contain client Moodboard business logic.

Examples of Admin use include provider review, service taxonomy management, booking support, moderation, access control and operational reporting. Retail product/store/inventory administration is out of scope.

## Adoption

The design-system components are not assumed to be wired into every app feature. Migration happens in a separate bounded review, one feature at a time, with visual and interaction regression checks.
