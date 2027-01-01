# Design-system component implementations

These are specialised component implementations currently used by Admin workflows. They are not a second design system.

## Rules

1. Components consume the central foundations in `src/design-system/foundations`.
2. Components must not define workspace-specific brand colors, fonts, spacing scales, radius systems or motion systems.
3. Components must not import feature-private modules or create circular dependencies.
4. Every component has a sibling `.states.md` documenting default, hover, focus-visible, active, disabled, loading and error states where applicable.
5. Public Admin component APIs are exposed through the Admin workspace compatibility entrypoint while migration proceeds.

## Scope

This folder contains Admin-specific behavior and composition. Shared low-level primitives belong in `src/shared/components/ui`. Client, Provider and Admin all consume the same central visual foundations.

## Adoption

Migration into shared primitives or workspace-owned components happens in bounded reviews with visual and interaction regression checks. Keep Admin-specific components where their behavior is genuinely specialised; do not duplicate their visual tokens.
