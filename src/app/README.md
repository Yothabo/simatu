# Application composition

This directory owns the application shell: route registration, route guards, top-level provider composition, startup configuration, and truly global styles.

System-specific providers should be mounted at their route boundary rather than wrapping unrelated systems. The global marketplace cart provider is mounted around the marketplace discovery, product and checkout routes; Admin and customer application routes remain outside that cart scope.

The active application entry point is `src/app/main.tsx`, with route composition in `src/app/App.tsx`.
