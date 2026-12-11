# Database migration execution notes

Files in this directory are SQL scripts that have historically been applied manually with the repository's documented `psql` procedure. Their presence does not imply that a script is safe or approved for every environment.

## Deferred: store-owned marketplace product listings

`20261127_006_store_product_listings_foundation.sql` is **deferred and must not be executed**.

- Simatu's current marketplace products are platform-owned.
- Storefronts remain service-provider identities; provider services, availability and bookings remain supported.
- The Netlify Beta database-to-Supabase project mapping and deployment-wide presence/absence of `public.store_product_listings` have not been established.
- Preserve the SQL unchanged until that mapping and all intended database states are verified.
- Do not copy this migration into `supabase/migrations` or create application dependencies on `public.store_product_listings`.
- Do not drop or alter a deployed table, its data, grants, policies, indexes or constraints under this task.

Any future retirement or removal requires a separately reviewed forward migration with dependency checks, non-empty-data safeguards and explicit owner approval. This notice does not authorize execution of the deferred SQL.
