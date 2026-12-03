BEGIN;

-- This privileged helper only updates the legacy products table. Current
-- application flows use server-side order APIs and do not call it directly.
-- Keep service_role access for controlled backend maintenance, but remove
-- direct browser execution.
ALTER FUNCTION public.increment_order_count(uuid[])
  SET search_path = pg_catalog, public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.increment_order_count(uuid[])
  FROM PUBLIC, anon, authenticated;

-- Event-trigger function: PostgreSQL invokes it through its registered event
-- trigger. It must not be directly executable by browser roles.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable()
  FROM PUBLIC, anon, authenticated;

COMMIT;
