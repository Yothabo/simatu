# Simatu system boundaries

**Status:** Current product-domain boundary; exact source paths must be verified against the current repository tree.  
**Authority:** `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`

## Systems and domains

| Domain | Owns | Must not own |
|---|---|---|
| Application composition | Routing, providers, global styles and composition of active systems | Domain-specific business logic |
| Moodboard/discovery | Client-facing service categories, subcategories and discovery presentation | Retail catalogues, product sales, store storefronts |
| Provider/service | Shared provider identity, capabilities, profiles, portfolio, service prices, coverage, locations and availability | Parent-company staff permissions or client account ownership |
| Requests/bookings | Client service requests, provider offers, client acceptance, booking state and booking-linked communication | Client service payment collection or provider price negotiation |
| Admin | Platform administration, taxonomy, moderation, support, security and audit | Client/provider private data outside authorised scope |
| Shared infrastructure | System-neutral utilities, API adapters, notifications, observability and integration primitives | Domain-specific business rules or private subsystem imports |
| Provider finance — gated | Provider-funded commission ledger, top-ups and settlement only after formal approval | Client service payment processing or unapproved wallet debits |

## Product exclusions

Simatu does not operate a goods marketplace, retail storefront, store directory, product catalogue, supplier network, inventory system, shopping cart, goods checkout, marketplace goods orders or retail fulfilment workflow. Commissioned service work such as tailoring, alterations, repairs and making-to-order remains a service; ready-made goods sales are excluded.

## Identity boundaries

Client, independent service-provider and platform-administrator identities are distinct. A provider is not a corporate employee or platform administrator by default. Guest enquiry details are purpose-limited to the requested service interaction.

## Dependency direction

- A system may import its own modules.
- A system may import approved system-neutral modules from `src/shared/`.
- A system must not import another system's private modules.
- Application composition, routing and top-level provider wiring belong in the application layer.
- Public assets follow active system ownership and current asset conventions.

## Customer-data boundary

Collect contact details only for an explicitly submitted service enquiry or booking lead. Use them only to respond to and manage that requested interaction, subject to applicable privacy and retention rules. Do not create customer profiling, segmentation, lifetime-value tracking or unrelated marketing analytics.

## Migration policy

Inspect current consumers, source paths, database objects, storage, scheduled jobs and integrations before changing or deleting any shared component. Move cohesive dependency groups, update imports and tests together, and preserve working behaviour. Do not delete a legacy module until its consumers are migrated and verification passes. Historical store/product architecture is not an implementation target.
