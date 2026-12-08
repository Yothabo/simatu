BEGIN;

-- This privileged helper only updates the legacy products table. Keep
-- service_role access for controlled backend maintenance, but remove direct
-- browser execution.
ALTER FUNCTION public.increment_order_count(uuid[])
  SET search_path = pg_catalog, public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.increment_order_count(uuid[])
  FROM PUBLIC, anon, authenticated;

-- Preserve the explicitly intended trusted backend maintenance permission.
GRANT EXECUTE ON FUNCTION public.increment_order_count(uuid[]) TO service_role;

-- Application migrations run as postgres. New public-schema functions
-- must require explicit EXECUTE grants instead of inheriting browser access.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- Event-trigger function: PostgreSQL invokes it through its registered event
-- trigger. It must not be directly executable by browser roles.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable()
  FROM PUBLIC, anon, authenticated;

COMMIT;
