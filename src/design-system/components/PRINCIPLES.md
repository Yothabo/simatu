# Design System Principles

## 1. Tokens over literals
Every color, spacing, size, radius, and font in a design-system component resolves through a token. If a value does not exist as a token, add it through the approved token definition.

## 2. One card, one chrome
Use the approved shared card surface and documented variants. Do not create one-off card chrome without a demonstrated requirement and review.

## 3. Every component documents states
Document default, hover, focus-visible, active, disabled, loading and error states where applicable. States are defined by the design system, not ad hoc page-level overrides.

## 4. Accessibility is part of the contract
- Focus indicators remain visible.
- Interactive components require accessible names.
- Semantic elements come first.
- Keyboard and touch interaction must be supported.

## 5. Composition, not configuration
Pages compose design-system components. They do not pass arbitrary style overrides to restyle them. A reusable variation must be an intentional component variant.

## 6. Current implementation is the reference
Use the current, approved Admin implementation as a reference where applicable, but verify the current source path before treating a path as authoritative.

## 7. Standalone first
The design system must remain independently testable. Adoption by a feature is a separate reviewable change; do not introduce unverified runtime dependencies.
