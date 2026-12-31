-- SIM-001: forward-only retirement of deferred provider and retail schema.
-- The 2026-12-31 read-only Supabase catalog audit found exactly the six
-- retained public tables documented in README.md. No legacy commerce or
-- provider workflow tables were present in that audited database.
--
-- This migration is defensive for environments that applied older provider
-- migrations: it removes only explicitly named legacy relations, without
-- CASCADE. A dependency outside this list causes the migration to fail closed.
-- It never deletes rows from auth.users and never drops retained Moodboard or
-- Super Admin tables. Apply only through a separately authorised migration run.

BEGIN;

-- Child relations first. RESTRICT is PostgreSQL's default; no CASCADE is used.
DROP TABLE IF EXISTS public.provider_service_coverage;
DROP TABLE IF EXISTS public.provider_services;
DROP TABLE IF EXISTS public.service_provider_profiles;
DROP TABLE IF EXISTS public.store_provider_profiles;

-- Retire any legacy retail/store schema objects if an older environment has
-- them. These names were absent from the audited project, so these statements
-- are no-ops there. Dependency conflicts intentionally abort the migration.
DROP TABLE IF EXISTS public.order_items;
DROP TABLE IF EXISTS public.orders;
DROP TABLE IF EXISTS public.cart_items;
DROP TABLE IF EXISTS public.carts;
DROP TABLE IF EXISTS public.inventory_items;
DROP TABLE IF EXISTS public.product_variants;
DROP TABLE IF EXISTS public.products;
DROP TABLE IF EXISTS public.storefronts;
DROP TABLE IF EXISTS public.store_admins;
DROP TABLE IF EXISTS public.stores;

DO $retained_foundation$
DECLARE
  required_relation text;
BEGIN
  FOREACH required_relation IN ARRAY ARRAY[
    'public.moodboard_categories',
    'public.moodboard_subcategories',
    'public.moodboard_content_media',
    'public.admins',
    'public.admin_sessions',
    'public.admin_activity_log'
  ]
  LOOP
    IF to_regclass(required_relation) IS NULL THEN
      RAISE EXCEPTION 'Required Simatu foundation relation is missing: %', required_relation;
    END IF;
  END LOOP;
END
$retained_foundation$;

COMMIT;
