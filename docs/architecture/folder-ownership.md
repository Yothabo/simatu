# Folder ownership map

**Status:** Current ownership principles; verify exact paths against the repository before moving files.

The repository's current source tree is authoritative for exact folder names. This document intentionally avoids asserting that retired retail folders remain present.

## Ownership principles

- `src/app/`: application composition, routing, providers and global styles.
- `src/systems/`: isolated product subsystems with clear ownership and public entrypoints.
- Moodboard/discovery: client-facing service category and subcategory discovery.
- Provider/service workflows: provider capability, profile, service, availability and booking responsibilities.
- Admin: platform administration, taxonomy and authorised operational controls.
- `src/shared/`: system-neutral infrastructure only; it must not contain domain-specific business logic or import private subsystem files.
- `src/design-system/`: design-system primitives and documented component state contracts, subject to current source-tree ownership.

Public assets must follow the active system ownership and current asset conventions. Do not introduce assets under retired storefront/store paths.

## Migration and dependency rules

1. Inspect current paths and imports before changing ownership.
2. Preserve working route, component and service contracts.
3. Move code only through a bounded, approved task with tests and dependency checks.
4. Update imports, tests, documentation and public entrypoints together.
5. Do not delete a directory based solely on this document.
6. Do not restore Yotaabo/Poshies retail storefronts, store commerce, inventory or product-selling systems.

The canonical product boundary is `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`. Historical folder layouts are not evidence of current implementation.
