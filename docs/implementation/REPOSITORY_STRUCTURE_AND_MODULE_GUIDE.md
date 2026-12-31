# Repository Structure and Module Guide

**Status:** Current repository guidance; exact paths must be verified against the source tree.  
**Product authority:** `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`

## 1. Purpose
Define ownership and dependency principles for the current Simatu repository without inventing directories or preserving the retired multi-store retail architecture.

## 2. Current product domains
The active product is service-provider-only. Its domains include:
- Moodboard parent categories and service subcategories.
- Shared provider identity and service capabilities.
- Provider profiles, portfolio media, prices, coverage, locations and availability.
- Client service enquiries and requests.
- Provider offers and client acceptance.
- Bookings, booking communications, notifications and support.
- Platform administration, taxonomy, security and audit.
- Provider commission/wallet only after separate formal approval.

Goods/product catalogues, storefronts, retail stores, suppliers, inventory, shopping carts, goods checkout, marketplace goods orders and retail fulfilment are excluded.

## 3. Repository structure principles
- The current checked-in tree is authoritative for actual paths.
- `src/app/` composes application systems and must not become a home for domain business logic.
- `src/systems/` contains isolated systems with explicit ownership and public entrypoints.
- `src/shared/` contains system-neutral infrastructure only.
- Backend API handlers and shared services follow the existing Vercel-compatible runtime architecture.
- Database schema changes are versioned, reviewed and verified; this guide does not authorise migrations.
- Tests, scripts and docs should remain close to the domains they verify or govern.
- Do not add a second backend framework or recreate a multi-store commerce architecture.

## 4. Module boundaries
### Discovery and taxonomy
Owns Moodboard category/subcategory presentation and service discovery contracts.

### Provider and service
Owns provider capability, profile, portfolio, price, coverage, location and availability representations.

### Requests and bookings
Owns service requests, provider offers, client acceptance, booking lifecycle, state transitions and booking-linked communications.

### Platform administration
Owns platform-admin authentication, permissions, taxonomy management, operational oversight and audit controls. Platform administrators are distinct from providers and clients.

### Shared infrastructure
Owns reusable system-neutral utilities, configuration, observability and integration primitives. Shared modules must not absorb service-domain business rules.

### Financial domain — gated
Any provider wallet, commission reservation, top-up, settlement, reversal or reconciliation module requires approved commercial policy and legal/accounting review before implementation.

## 5. Change controls
Before moving, renaming or deleting code:
1. Inspect actual files, imports, route consumers and tests.
2. Identify database, storage, scheduled-job and integration dependencies.
3. Preserve working behaviour and compatibility.
4. Make changes through a bounded approved task.
5. Update public entrypoints, tests and documentation together.
6. Run targeted tests and record results.
7. Never remove working shared infrastructure solely because a retired commerce feature once used it.

## 6. Historical target structures
Earlier examples containing `stores/`, `products/`, `inventory/`, `commerce/`, `storefront/` or a separate NestJS backend are historical proposals, not current directory requirements. Do not create these paths based on old examples. Verify all current module paths directly in the repository.

## 7. Related documents
- `AGENTS.md`
- `docs/architecture/folder-ownership.md`
- `docs/architecture/dependency-rules.md`
- `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`
- `docs/product/SERVICE_BOOKING_LIFECYCLE.md`
- `docs/implementation/LOCAL_DEVELOPMENT_GUIDE.md`
- `docs/implementation/TESTING_STRATEGY.md`
- `docs/implementation/MIGRATION_PLAN.md`
