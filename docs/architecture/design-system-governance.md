# Design-system governance

## Active systems

The design system must follow the current application system boundaries and the service-only product baseline. System ownership is determined from the current source tree and public subsystem entrypoints, not from historical retail documentation.

## Moodboard and service discovery

The Moodboard owns its approved visual language, category/subcategory discovery presentation and related components. Preserve its established dark Kinetic Moodboard direction and existing brand-specific tokens where present. Do not introduce storefront or retail theme selection.

## Admin

Admin owns its tokens, themes, foundations and component library. Admin styles must be scoped to the Admin system and must not leak into client-facing Moodboard or provider experiences.

## Shared design primitives

Shared primitives must be genuinely system-neutral, accessible and documented. Do not share private implementation details across systems. A named shared design system requires explicit ownership and migration evidence.

## Change control

Visual changes require an explicit design request. Structural migrations must preserve computed styles, responsive behaviour, interaction states, accessibility and motion behaviour. Token consolidation must not silently alter rendered output.

## Superseded direction

Previous Yotaabo/Poshies storefront theme selection, shared storefront foundation and store-local design system rules described in earlier versions are historical. They are not active Simatu product architecture. Do not restore retail/storefront folders or dependencies based on those references.
