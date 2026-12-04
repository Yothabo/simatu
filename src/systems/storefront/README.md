# Provider storefront experience

Provider storefronts are brand-scoped discovery and service-presentation surfaces. Physical product discovery, shared cart and product checkout belong to Simatu Marketplace.

## Structure

- `core/`: storefront configuration, route-aware store selection and semantic theme selection.
- `experience/`: shared storefront shell, service discovery, About and customer-information pages, plus storefront-only presentation styles.
- `stores/yotaabo/` and `stores/poshies/`: store-owned theme styles and brand assets.
- `shared-design-systems/`: reusable layout and component foundations used by storefront experiences.

## Design-system selection

Each store is configured in `core/configuration/storefronts.ts`. The route-scoped `StorefrontThemeProvider` sets the active `data-storefront` identity, loads the store stylesheet and applies semantic token overrides. Shared components consume semantic tokens; brand-specific values remain in the store configuration and scoped theme.

## Domain boundaries

- Simatu Marketplace owns physical product discovery, product details, the global cart, checkout and marketplace orders.
- Provider storefronts own provider identity, service discovery, service information and future booking entry points.
- Storefront routes must not reintroduce a separate physical-product catalogue, store-specific shopping cart or legacy store-order checkout.
- Store-specific visual decisions and copy belong in the relevant store configuration or scoped theme.
- Shared components must not contain brand-name conditionals or hardcoded store palettes.
- Customer identity and contact details are used only for the relevant order or booking workflow; they are not a general-purpose analytics source.
- Keep platform authorization and provider ownership enforcement on the server; storefront route visibility is not a security boundary.

## Adding a provider storefront

Add a configuration entry in `core/configuration/storefronts.ts` that satisfies `StorefrontConfiguration`. The application generates the provider home, services, About and configured customer-information routes from that entry. Do not add provider cart or physical catalogue routes.

Supply semantic theme values through `designSystem.overrides` and add a scoped stylesheet only when the store needs distinct visual rules. Keep selectors scoped to `:root[data-storefront='<key>']`.

Before accepting a new provider storefront, run `npx tsc --noEmit && npm run build`, verify its routes and responsive presentation, and confirm existing provider identities remain intact.
