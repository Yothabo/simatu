# Dependency rules

1. `src/app/` composes active systems; it must not become a home for system business logic.
2. Active systems are defined by the current source tree and canonical product baseline. Do not assume retired `src/systems/storefront/`, store-specific or retail-commerce systems remain active.
3. No system may import another system's private files.
4. `src/shared/` is reserved for system-neutral infrastructure; it must not import from `src/systems/`.
5. Service-provider discovery, booking and provider administration belong to their current owning systems. Shared contracts must remain domain-neutral and must not recreate retail commerce.
6. Admin design tokens and components remain Admin-owned.
7. Design systems are shared only through explicit ownership and public entrypoints.
8. Do not introduce new files in legacy root-level `components/`, `hooks/`, `styles/`, `design-system/`, or `utils/` locations.
9. Verify every named path against the current repository before treating this document as an exact folder inventory.

The architecture checker enforces cross-system isolation for files inside active system roots. Legacy ownership violations are tracked and migrated in bounded batches rather than hidden behind blanket exemptions.

**Supersession:** Storefront core, Yotaabo/Poshies retail stores, shared storefront foundations and commerce orchestration described in previous versions are historical and out of active Simatu scope. The canonical product boundary is `docs/product/PRODUCT_AND_SCOPE_BASELINE.md`.
