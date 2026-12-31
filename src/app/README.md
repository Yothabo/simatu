> **Service-only product scope (31 December 2026):** Simatu's active product is a service-provider marketplace. See `docs/product/PRODUCT_AND_SCOPE_BASELINE.md` and `docs/product/SERVICE_BOOKING_LIFECYCLE.md`. Do not interpret historical product/storefront/inventory/cart/checkout/goods-order language as active product scope. Preserve applicable current UI, admin, deployment and subsystem guidance. Client service payments are provider-direct; provider commission/wallet remains an unapproved draft.

---

# Application composition

This directory owns the application shell: route registration, route guards, top-level provider composition, startup configuration, and truly global styles.

System-specific providers should be mounted at their route boundary rather than wrapping unrelated systems. The global marketplace cart provider is mounted around the marketplace discovery, product and checkout routes; Admin and customer application routes remain outside that cart scope.

The active application entry point is `src/app/main.tsx`, with route composition in `src/app/App.tsx`.
