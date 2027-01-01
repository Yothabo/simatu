# Simatu Design System Principles

## 1. One central visual foundation
The homepage established Simatu's visual language. Its palette, typography, spacing, sizing, motion, effects and responsive foundations are the shared source of truth for Client, Provider and Admin.

## 2. Tokens over literals
Every reusable component resolves color, spacing, size, radius and typography through central semantic tokens. New code uses `--simatu-*`; existing `--hp-*` and `--admin-*` names are compatibility aliases only.

## 3. One card, one chrome
Use the approved central surface and documented variants. Do not create one-off card chrome without a demonstrated requirement and review.

## 4. Every component documents states
Document default, hover, focus-visible, active, disabled, loading and error states where applicable. States are defined by shared foundations and intentional component variants, not ad hoc page-level overrides.

## 5. Accessibility is part of the contract
- Focus indicators remain visible.
- Interactive components require accessible names.
- Semantic elements come first.
- Keyboard and touch interaction must be supported.

## 6. Composition, not configuration
Pages compose shared primitives and workspace-specific components. They do not introduce another theme or pass arbitrary style overrides to restyle components.

## 7. Compatibility aliases are transitional
Do not add new `--admin-*` or `--hp-*` tokens. Migrate existing consumers to `--simatu-*` incrementally and remove compatibility aliases only after all consumers have moved.
