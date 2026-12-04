# System ownership

The application is organised around explicit system boundaries:

- `homepage/`: discovery landing experience, category discovery, and network application entry.
- `marketplace/`: product catalogue interactions, global cart, checkout, and marketplace order presentation.
- `workflows/`: reusable provider workflow engine and workflow rendering.
- `customer-identity/`: customer authentication and identity integration.
- `media/`: shared marketplace media optimisation.

The authenticated admin experience is owned by `src/features/admin/` and `src/pages/admin/`.

A system owns its pages, layouts, components, hooks, data, services, types, assets, styles, configuration, design tokens, and tests. A file belongs to the system responsible for its business or visual behaviour, not merely the system that imports it.

Only genuinely system-neutral infrastructure belongs in `src/shared/`. Cross-system imports are prohibited. Systems may depend on approved shared modules, but not on another system's implementation details.

Application composition imports systems through their public `index.ts` entry points. Providers are mounted only around the routes that need them; the global marketplace cart is scoped to marketplace discovery and checkout routes.
