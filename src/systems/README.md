> **Service-only product scope:** Simatu is a service-provider marketplace. There are three application workspaces: Client, Provider and Admin. See `src/workspaces/README.md` and `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`. Do not interpret historical product/storefront/inventory/cart/checkout/goods-order language as active product scope. Client service payments are provider-direct; provider commission/wallet remains an unapproved draft.

---

# System ownership

The application is organised around participant workspaces:

- `src/workspaces/client/`: the service-seeker application, currently composed from the homepage/discovery system.
- `src/workspaces/provider/`: the provider application boundary. Provider self-service UI is not yet implemented; the folder documents its ownership and authority contract.
- `src/workspaces/admin/`: the platform-governance application, currently composed from the existing Super Admin page and admin feature modules.

The underlying `src/systems/` directory contains implementation systems and domain-specific subsystems, not the complete list of user roles. The homepage system is a client-side implementation detail; it is not the entire Simatu application.

A system owns its pages, layouts, components, hooks, data, services, types, assets, styles, configuration, design tokens and tests. A file belongs to the system responsible for its business or visual behaviour, not merely the system that imports it.

Only genuinely participant-neutral infrastructure belongs in `src/shared/`. Service-domain rules belong in `src/domain/`. Cross-workspace imports are prohibited; workspaces communicate through domain contracts and authorised server APIs.

Application composition imports executable workspace pages through their public `index.ts` entrypoints. The provider workspace has no route until its real provider-facing application and server-side access boundary are implemented and tested.
