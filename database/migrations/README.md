# Database migration history

This directory contains historical and forward SQL migrations. A migration file's presence does not imply that it is active product scope or should be executed independently.

## Current product boundary

The active Simatu database foundation is limited to:

- `public.moodboard_categories`
- `public.moodboard_subcategories`
- `public.moodboard_content_media`
- `public.admins`
- `public.admin_sessions`
- `public.admin_activity_log`

The Moodboard taxonomy contains 18 categories and 173 subcategories. One global Super Admin identity and its security/session/audit records are retained. Stores, products, storefronts, inventory, customer/provider accounts, services, bookings, reservations, deposits, payments, commissions and related application data are retired.

## Applied reset sequence

The active non-production Simatu project `tudcfupmilawoakmsrum` (`eu-west-1`) has the following final reset migrations applied:

1. `20261231_001_moodboard_taxonomy_and_super_admin_foundation.sql`
2. `20261231_002_retire_legacy_commerce_and_service_schema.sql`
3. `20261231_003_harden_moodboard_data_api_grants.sql`
4. `20261231_004_remove_residual_private_commerce_and_harden_foundation.sql`

The reset sequence is the authoritative schema boundary. Do not re-run individual historical commerce/provider migrations against the live reduced project.

## Historical migration preservation

Historical migrations already recorded in a target project's migration history must remain available for deterministic reconstruction of that project's historical state. Do not delete or rewrite applied migrations merely because their tables were later retired by the forward reset.

The unapplied 2026-12-30 service-provider taxonomy, provider identity/booking lifecycle and provider commission-ledger migrations were removed from the active repository because they were never recorded in the target project's migration history and conflict with the current product boundary.

Any future database work for client/provider identity, communications, service discovery, bookings, reservations or deposits requires a new owner-approved design and a new forward migration sequence. Do not restore retired schemas from historical migration files as application capabilities.
