-- Read-only inventory for the Simatu Supabase/PostgreSQL security audit.
-- Run with psql using SUPABASE_DB_URL. This script does not modify schema or data.
BEGIN READ ONLY;

\echo '=== DATABASE / ROLE CAPABILITIES ==='
SELECT current_database() AS database_name,
       current_user AS connected_role,
       current_setting('server_version') AS postgres_version;
SELECT rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb,
       rolcanlogin, rolreplication, rolbypassrls
FROM pg_roles
WHERE rolname IN ('anon', 'authenticated', 'service_role', 'authenticator',
                  'postgres', 'supabase_admin')
ORDER BY rolname;

\echo '=== PRIVILEGED ROLE MEMBERSHIPS ==='
SELECT member_role.rolname AS member_role,
       granted_role.rolname AS granted_role,
       m.admin_option
FROM pg_auth_members m
JOIN pg_roles member_role ON member_role.oid = m.member
JOIN pg_roles granted_role ON granted_role.oid = m.roleid
WHERE member_role.rolname IN ('postgres', 'supabase_admin')
   OR granted_role.rolname IN ('postgres', 'supabase_admin')
ORDER BY member_role.rolname, granted_role.rolname;

\echo '=== PUBLIC SCHEMA PRIVILEGES ==='
SELECT role_name,
       has_schema_privilege(role_name, 'public', 'USAGE') AS schema_usage,
       has_schema_privilege(role_name, 'public', 'CREATE') AS schema_create
FROM (VALUES ('anon'), ('authenticated'), ('service_role')) AS roles(role_name)
ORDER BY role_name;

\echo '=== PUBLIC TABLE RLS AND EFFECTIVE PRIVILEGES ==='
SELECT n.nspname AS schema_name,
       c.relname AS table_name,
       c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS force_rls,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon_select,
       has_table_privilege('anon', c.oid, 'INSERT') AS anon_insert,
       has_table_privilege('anon', c.oid, 'UPDATE') AS anon_update,
       has_table_privilege('anon', c.oid, 'DELETE') AS anon_delete,
       has_table_privilege('authenticated', c.oid, 'SELECT') AS authenticated_select,
       has_table_privilege('authenticated', c.oid, 'INSERT') AS authenticated_insert,
       has_table_privilege('authenticated', c.oid, 'UPDATE') AS authenticated_update,
       has_table_privilege('authenticated', c.oid, 'DELETE') AS authenticated_delete,
       has_table_privilege('service_role', c.oid, 'SELECT') AS service_select,
       has_table_privilege('service_role', c.oid, 'INSERT') AS service_insert,
       has_table_privilege('service_role', c.oid, 'UPDATE') AS service_update,
       has_table_privilege('service_role', c.oid, 'DELETE') AS service_delete
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

\echo '=== PUBLIC TABLE POLICIES ==='
SELECT schemaname, tablename, policyname, permissive, roles,
       cmd, qual, with_check
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;

\echo '=== PUBLIC SEQUENCE PRIVILEGES ==='
SELECT n.nspname AS schema_name,
       c.relname AS sequence_name,
       has_sequence_privilege('anon', c.oid, 'USAGE') AS anon_usage,
       has_sequence_privilege('anon', c.oid, 'SELECT') AS anon_select,
       has_sequence_privilege('authenticated', c.oid, 'USAGE') AS authenticated_usage,
       has_sequence_privilege('authenticated', c.oid, 'SELECT') AS authenticated_select,
       has_sequence_privilege('service_role', c.oid, 'USAGE') AS service_usage,
       has_sequence_privilege('service_role', c.oid, 'SELECT') AS service_select
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'S'
ORDER BY c.relname;

\echo '=== SECURITY DEFINER FUNCTIONS ==='
SELECT n.nspname AS schema_name,
       p.proname AS function_name,
       pg_get_function_identity_arguments(p.oid) AS arguments,
       p.proowner::regrole AS function_owner,
       p.proconfig AS function_settings,
       pg_get_functiondef(p.oid) AS function_definition,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname IN ('public', 'storage')
  AND p.prosecdef IS TRUE
ORDER BY n.nspname, p.proname;

\echo '=== FUNCTION DEFAULT EXECUTE PRIVILEGES ==='
SELECT COALESCE(n.nspname, 'GLOBAL') AS schema_name,
       COALESCE(r.rolname, 'PUBLIC') AS grantee,
       d.defaclobjtype AS object_type,
       d.defaclacl AS default_acl
FROM pg_default_acl d
LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
LEFT JOIN pg_roles r ON r.oid = ANY (
  SELECT x.grantee FROM aclexplode(d.defaclacl) AS x
)
WHERE d.defaclobjtype = 'f'
ORDER BY schema_name, grantee;

\echo '=== STORAGE BUCKET CONFIGURATION ==='
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY id;

\echo '=== STORAGE OBJECT RLS AND PRIVILEGES ==='
SELECT c.relname AS table_name,
       c.relowner::regrole AS table_owner,
       c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS force_rls,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon_select,
       has_table_privilege('anon', c.oid, 'INSERT') AS anon_insert,
       has_table_privilege('anon', c.oid, 'UPDATE') AS anon_update,
       has_table_privilege('anon', c.oid, 'DELETE') AS anon_delete,
       has_table_privilege('authenticated', c.oid, 'SELECT') AS authenticated_select,
       has_table_privilege('authenticated', c.oid, 'INSERT') AS authenticated_insert,
       has_table_privilege('authenticated', c.oid, 'UPDATE') AS authenticated_update,
       has_table_privilege('authenticated', c.oid, 'DELETE') AS authenticated_delete,
       has_table_privilege('service_role', c.oid, 'SELECT') AS service_select,
       has_table_privilege('service_role', c.oid, 'INSERT') AS service_insert,
       has_table_privilege('service_role', c.oid, 'UPDATE') AS service_update,
       has_table_privilege('service_role', c.oid, 'DELETE') AS service_delete
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'storage' AND c.relname = 'objects';

\echo '=== MIGRATION LEDGER TABLES ==='
SELECT schemaname, tablename
FROM pg_tables
WHERE tablename ILIKE '%migration%'
ORDER BY schemaname, tablename;

\echo '=== INSTALLED EXTENSIONS ==='
SELECT e.extname, e.extversion, n.nspname AS schema_name
FROM pg_extension e
JOIN pg_namespace n ON n.oid = e.extnamespace
ORDER BY e.extname;

\echo '=== MIGRATION LEDGER DISCOVERY ==='
SELECT to_regclass('supabase_migrations.schema_migrations') AS supabase_migration_ledger,
       to_regclass('public.schema_migrations') AS public_migration_ledger,
       to_regclass('supabase_migrations.migrations') AS alternate_supabase_migration_ledger;


\echo '=== SECURITY POSTURE ASSERTIONS ==='
WITH checks(check_name, passed, detail) AS (
  SELECT
    'legacy_products_browser_access_revoked',
    NOT has_table_privilege('anon', 'public.products', 'SELECT')
      AND NOT has_table_privilege('authenticated', 'public.products', 'SELECT')
      AND NOT has_table_privilege('anon', 'public.products', 'INSERT')
      AND NOT has_table_privilege('authenticated', 'public.products', 'INSERT')
      AND NOT has_table_privilege('anon', 'public.products', 'UPDATE')
      AND NOT has_table_privilege('authenticated', 'public.products', 'UPDATE')
      AND NOT has_table_privilege('anon', 'public.products', 'DELETE')
      AND NOT has_table_privilege('authenticated', 'public.products', 'DELETE'),
    'Legacy products must be accessed through the allowlisted server API.'
  UNION ALL
  SELECT
    'legacy_orders_browser_access_revoked',
    NOT has_table_privilege('anon', 'public.orders', 'SELECT')
      AND NOT has_table_privilege('authenticated', 'public.orders', 'SELECT')
      AND NOT has_table_privilege('anon', 'public.orders', 'INSERT')
      AND NOT has_table_privilege('authenticated', 'public.orders', 'INSERT')
      AND NOT has_table_privilege('anon', 'public.orders', 'UPDATE')
      AND NOT has_table_privilege('authenticated', 'public.orders', 'UPDATE')
      AND NOT has_table_privilege('anon', 'public.orders', 'DELETE')
      AND NOT has_table_privilege('authenticated', 'public.orders', 'DELETE')
      AND NOT has_table_privilege('anon', 'public.order_items', 'SELECT')
      AND NOT has_table_privilege('authenticated', 'public.order_items', 'SELECT'),
    'Legacy orders and order items must not be directly accessible to browser roles.'
  UNION ALL
  SELECT
    'admins_browser_privileges_minimized',
    NOT has_table_privilege('anon', 'public.admins', 'SELECT')
      AND has_table_privilege('authenticated', 'public.admins', 'SELECT')
      AND NOT has_table_privilege('authenticated', 'public.admins', 'INSERT')
      AND NOT has_table_privilege('authenticated', 'public.admins', 'UPDATE')
      AND NOT has_table_privilege('authenticated', 'public.admins', 'DELETE'),
    'Authenticated users may read only their own admin row through RLS; anonymous and browser writes are denied.'
  UNION ALL
  SELECT
    'legacy_products_public_read_policy_removed',
    NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'products'
        AND policyname = 'Public read access'
    ),
    'The unrestricted legacy products public-read policy must be absent.'
  UNION ALL
  SELECT
    'security_definer_browser_execution_revoked',
    NOT has_function_privilege('anon', 'public.increment_order_count(uuid[])', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'public.increment_order_count(uuid[])', 'EXECUTE')
      AND has_function_privilege('service_role', 'public.increment_order_count(uuid[])', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.rls_auto_enable()', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'public.rls_auto_enable()', 'EXECUTE'),
    'Browser roles must not execute privileged helpers; trusted service-role access is explicit.'
  UNION ALL
  SELECT
    'future_public_function_execute_is_not_granted_to_browser_roles',
    NOT EXISTS (
      SELECT 1
      FROM pg_default_acl d
      CROSS JOIN LATERAL aclexplode(d.defaclacl) acl
      WHERE d.defaclrole = 'postgres'::regrole
        AND d.defaclnamespace = 'public'::regnamespace
        AND d.defaclobjtype = 'f'
        AND acl.privilege_type = 'EXECUTE'
        AND acl.grantee IN (0, 'anon'::regrole, 'authenticated'::regrole)
    ),
    'New public-schema functions created by postgres require explicit browser-role EXECUTE grants.'
  UNION ALL
  SELECT
    'all_public_tables_have_rls_enabled',
    NOT EXISTS (
      SELECT 1
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind IN ('r', 'p')
        AND c.relrowsecurity IS NOT TRUE
    ),
    'Every public table and partitioned table must have RLS enabled.'
  UNION ALL
  SELECT
    'product_media_bucket_has_upload_size_limit',
    EXISTS (
      SELECT 1 FROM storage.buckets
      WHERE id = 'products'
        AND file_size_limit IS NOT NULL
        AND file_size_limit <= 5242880
        AND allowed_mime_types = ARRAY['image/webp']::text[]
    ),
    'The legacy product bucket must cap uploads at 5 MiB and accept only the WebP format emitted by the admin uploader.'
  UNION ALL
  SELECT
    'marketplace_reservation_expiry_is_private',
    to_regprocedure('public.expire_marketplace_inventory_reservations(integer,uuid)') IS NOT NULL
      AND NOT has_function_privilege(
        'anon',
        to_regprocedure('public.expire_marketplace_inventory_reservations(integer,uuid)'),
        'EXECUTE'
      )
      AND NOT has_function_privilege(
        'authenticated',
        to_regprocedure('public.expire_marketplace_inventory_reservations(integer,uuid)'),
        'EXECUTE'
      )
      AND EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'marketplace_orders'
          AND column_name = 'reservation_expires_at'
      )
      AND to_regclass('public.marketplace_inventory_reservations') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = to_regclass('public.marketplace_inventory_reservations')
          AND conname = 'marketplace_inventory_reservations_status_check'
          AND pg_get_constraintdef(oid) ILIKE '%expired%'
      ),
    'Unpaid checkout reservations must have expiry metadata, an expiry processor, and no browser-role execution grant.'
  UNION ALL
  SELECT
    'marketplace_guest_checkout_phone_throttle_index_exists',
    to_regclass('public.marketplace_orders') IS NOT NULL
      AND to_regclass('public.marketplace_orders_customer_phone_created_idx') IS NOT NULL,
    'Guest checkout must index normalized customer phone and creation time for transaction-locked hourly limits.'
  UNION ALL
  SELECT
    'legacy_orders_are_archived_not_deleted',
    to_regclass('public.orders') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'orders'
          AND column_name = 'archived_at'
      )
      AND EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'orders'
          AND column_name = 'archived_by_admin_id'
      )
      AND EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'orders'
          AND column_name = 'archive_reason'
      )
      AND EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = to_regclass('public.orders')
          AND tgname = 'orders_archive_activity'
          AND tgenabled <> 'D'
      )
      AND to_regprocedure('public.capture_order_archive_activity()') IS NOT NULL
      AND NOT has_function_privilege('anon', to_regprocedure('public.capture_order_archive_activity()'), 'EXECUTE')
      AND NOT has_function_privilege('authenticated', to_regprocedure('public.capture_order_archive_activity()'), 'EXECUTE'),
    'Legacy orders must support retained soft-archive metadata and an enabled archive audit trigger.'
  UNION ALL
  SELECT
    'marketplace_order_state_changes_are_audited',
    to_regclass('public.marketplace_orders') IS NOT NULL
      AND to_regprocedure('public.capture_marketplace_order_state_activity()') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = to_regclass('public.marketplace_orders')
          AND tgname = 'marketplace_order_state_activity'
          AND tgenabled <> 'D'
      )
      AND NOT has_function_privilege('anon', to_regprocedure('public.capture_marketplace_order_state_activity()'), 'EXECUTE')
      AND NOT has_function_privilege('authenticated', to_regprocedure('public.capture_marketplace_order_state_activity()'), 'EXECUTE'),
    'Marketplace order and payment state transitions must be captured by an enabled private audit trigger.'
  UNION ALL
  SELECT
    'marketplace_payment_verification_is_enforced',
    to_regclass('public.marketplace_payment_verifications') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM pg_class
        WHERE oid = to_regclass('public.marketplace_payment_verifications')
          AND relrowsecurity IS TRUE
      )
      AND NOT has_table_privilege('anon', 'public.marketplace_payment_verifications', 'SELECT')
      AND NOT has_table_privilege('authenticated', 'public.marketplace_payment_verifications', 'SELECT')
      AND NOT has_table_privilege('anon', 'public.marketplace_payment_verifications', 'INSERT')
      AND NOT has_table_privilege('authenticated', 'public.marketplace_payment_verifications', 'INSERT')
      AND NOT has_table_privilege('anon', 'public.marketplace_payment_verifications', 'UPDATE')
      AND NOT has_table_privilege('authenticated', 'public.marketplace_payment_verifications', 'UPDATE')
      AND NOT has_table_privilege('anon', 'public.marketplace_payment_verifications', 'DELETE')
      AND NOT has_table_privilege('authenticated', 'public.marketplace_payment_verifications', 'DELETE')
      AND EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = to_regclass('public.marketplace_payment_verifications')
          AND tgname = 'marketplace_payment_verification_immutable'
          AND tgenabled <> 'D'
      )
      AND EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = to_regclass('public.marketplace_orders')
          AND tgname = 'marketplace_payment_verification_required'
          AND tgenabled <> 'D'
      )
      AND to_regclass('public.marketplace_refund_verifications') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM pg_class
        WHERE oid = to_regclass('public.marketplace_refund_verifications')
          AND relrowsecurity IS TRUE
      )
      AND NOT has_table_privilege('anon', 'public.marketplace_refund_verifications', 'SELECT')
      AND NOT has_table_privilege('authenticated', 'public.marketplace_refund_verifications', 'SELECT')
      AND NOT has_table_privilege('anon', 'public.marketplace_refund_verifications', 'INSERT')
      AND NOT has_table_privilege('authenticated', 'public.marketplace_refund_verifications', 'INSERT')
      AND NOT has_table_privilege('anon', 'public.marketplace_refund_verifications', 'UPDATE')
      AND NOT has_table_privilege('authenticated', 'public.marketplace_refund_verifications', 'UPDATE')
      AND NOT has_table_privilege('anon', 'public.marketplace_refund_verifications', 'DELETE')
      AND NOT has_table_privilege('authenticated', 'public.marketplace_refund_verifications', 'DELETE')
      AND EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = to_regclass('public.marketplace_refund_verifications')
          AND tgname = 'marketplace_refund_verification_immutable'
          AND tgenabled <> 'D'
      )
      AND EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = to_regclass('public.marketplace_orders')
          AND tgname = 'marketplace_refund_verification_required'
          AND tgenabled <> 'D'
      )
      AND to_regprocedure('public.require_marketplace_payment_verification()') IS NOT NULL
      AND to_regprocedure('public.require_marketplace_refund_verification()') IS NOT NULL
      AND NOT has_function_privilege('anon', to_regprocedure('public.require_marketplace_payment_verification()'), 'EXECUTE')
      AND NOT has_function_privilege('authenticated', to_regprocedure('public.require_marketplace_payment_verification()'), 'EXECUTE')
      AND NOT has_function_privilege('anon', to_regprocedure('public.require_marketplace_refund_verification()'), 'EXECUTE')
      AND NOT has_function_privilege('authenticated', to_regprocedure('public.require_marketplace_refund_verification()'), 'EXECUTE')
      AND EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = to_regclass('public.marketplace_payment_verifications')
          AND contype = 'u'
          AND pg_get_constraintdef(oid) ILIKE '%order_id%'
      ),
    'Marketplace orders may only become paid after a same-actor, exact-amount verification record; records are append-only and inaccessible to browser roles.'
  UNION ALL
  SELECT
    'marketplace_product_media_is_platform_admin_only',
    (
      SELECT COUNT(*) = 3
         AND bool_and(
           COALESCE(qual, '') || COALESCE(with_check, '')
           ILIKE '%super_admin%'
           AND COALESCE(qual, '') || COALESCE(with_check, '') ILIKE '%is_active%'
         )
      FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname IN (
          'Active platform administrators may upload marketplace product media',
          'Active platform administrators may update marketplace product media',
          'Active platform administrators may delete marketplace product media'
        )
    ),
    'Product media mutations must require an active platform Super Admin.'
)
SELECT check_name, passed, detail
FROM checks
ORDER BY check_name;

-- Keep this assertion executable: a green workflow must not conceal a failed
-- storage-hardening check. The migration that hardens the legacy bucket must
-- be applied before this read-only audit can pass.
DO $audit$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM storage.buckets
    WHERE id = 'products'
      AND file_size_limit = 5242880
      AND allowed_mime_types = ARRAY['image/webp']::text[]
  ) THEN
    RAISE EXCEPTION 'Security assertion failed: the products bucket must enforce a 5 MiB WebP-only upload limit.';
  END IF;
END;
$audit$;

-- Reservation expiry is part of the checkout safety boundary. Keep the audit
-- red until the expiry migration is installed and the processor is private.
DO $expiry$
BEGIN
  IF to_regprocedure('public.expire_marketplace_inventory_reservations(integer,uuid)') IS NULL
     OR has_function_privilege(
       'anon',
       to_regprocedure('public.expire_marketplace_inventory_reservations(integer,uuid)'),
       'EXECUTE'
     )
     OR has_function_privilege(
       'authenticated',
       to_regprocedure('public.expire_marketplace_inventory_reservations(integer,uuid)'),
       'EXECUTE'
     )
     OR NOT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'marketplace_orders'
         AND column_name = 'reservation_expires_at'
     )
     OR to_regclass('public.marketplace_inventory_reservations') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_constraint
       WHERE conrelid = to_regclass('public.marketplace_inventory_reservations')
         AND conname = 'marketplace_inventory_reservations_status_check'
         AND pg_get_constraintdef(oid) ILIKE '%expired%'
     ) THEN
    RAISE EXCEPTION 'Security assertion failed: marketplace reservation expiry is missing or browser-executable.';
  END IF;
END;
$expiry$;

DO $archive$
BEGIN
  IF to_regclass('public.orders') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'orders'
         AND column_name = 'archived_at'
     )
     OR NOT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'orders'
         AND column_name = 'archived_by_admin_id'
     )
     OR NOT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'orders'
         AND column_name = 'archive_reason'
     )
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = to_regclass('public.orders')
         AND tgname = 'orders_archive_activity'
         AND tgenabled <> 'D'
     )
     OR to_regprocedure('public.capture_order_archive_activity()') IS NULL
     OR has_function_privilege('anon', to_regprocedure('public.capture_order_archive_activity()'), 'EXECUTE')
     OR has_function_privilege('authenticated', to_regprocedure('public.capture_order_archive_activity()'), 'EXECUTE') THEN
    RAISE EXCEPTION 'Security assertion failed: legacy order soft-archive and audit controls are missing.';
  END IF;
END;
$archive$;

DO $checkout$
BEGIN
  IF to_regclass('public.marketplace_orders') IS NULL
     OR to_regclass('public.marketplace_orders_customer_phone_created_idx') IS NULL THEN
    RAISE EXCEPTION 'Security assertion failed: guest checkout phone throttling index is missing.';
  END IF;
END;
$checkout$;

DO $marketplace_order_audit$
BEGIN
  IF to_regclass('public.marketplace_orders') IS NULL
     OR to_regprocedure('public.capture_marketplace_order_state_activity()') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = to_regclass('public.marketplace_orders')
         AND tgname = 'marketplace_order_state_activity'
         AND tgenabled <> 'D'
     )
     OR has_function_privilege('anon', to_regprocedure('public.capture_marketplace_order_state_activity()'), 'EXECUTE')
     OR has_function_privilege('authenticated', to_regprocedure('public.capture_marketplace_order_state_activity()'), 'EXECUTE') THEN
    RAISE EXCEPTION 'Security assertion failed: marketplace order state audit trigger is missing or browser-executable.';
  END IF;
END;
$marketplace_order_audit$;


DO $payment_verification$
BEGIN
  IF to_regclass('public.marketplace_payment_verifications') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_class
       WHERE oid = to_regclass('public.marketplace_payment_verifications')
         AND relrowsecurity IS TRUE
     )
     OR has_table_privilege('anon', 'public.marketplace_payment_verifications', 'SELECT')
     OR has_table_privilege('authenticated', 'public.marketplace_payment_verifications', 'SELECT')
     OR has_table_privilege('anon', 'public.marketplace_payment_verifications', 'INSERT')
     OR has_table_privilege('authenticated', 'public.marketplace_payment_verifications', 'INSERT')
     OR has_table_privilege('anon', 'public.marketplace_payment_verifications', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.marketplace_payment_verifications', 'UPDATE')
     OR has_table_privilege('anon', 'public.marketplace_payment_verifications', 'DELETE')
     OR has_table_privilege('authenticated', 'public.marketplace_payment_verifications', 'DELETE')
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = to_regclass('public.marketplace_payment_verifications')
         AND tgname = 'marketplace_payment_verification_immutable'
         AND tgenabled <> 'D'
     )
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = to_regclass('public.marketplace_orders')
         AND tgname = 'marketplace_payment_verification_required'
         AND tgenabled <> 'D'
     )
     OR to_regclass('public.marketplace_refund_verifications') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_class
       WHERE oid = to_regclass('public.marketplace_refund_verifications')
         AND relrowsecurity IS TRUE
     )
     OR has_table_privilege('anon', 'public.marketplace_refund_verifications', 'SELECT')
     OR has_table_privilege('authenticated', 'public.marketplace_refund_verifications', 'SELECT')
     OR has_table_privilege('anon', 'public.marketplace_refund_verifications', 'INSERT')
     OR has_table_privilege('authenticated', 'public.marketplace_refund_verifications', 'INSERT')
     OR has_table_privilege('anon', 'public.marketplace_refund_verifications', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.marketplace_refund_verifications', 'UPDATE')
     OR has_table_privilege('anon', 'public.marketplace_refund_verifications', 'DELETE')
     OR has_table_privilege('authenticated', 'public.marketplace_refund_verifications', 'DELETE')
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = to_regclass('public.marketplace_refund_verifications')
         AND tgname = 'marketplace_refund_verification_immutable'
         AND tgenabled <> 'D'
     )
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgrelid = to_regclass('public.marketplace_orders')
         AND tgname = 'marketplace_refund_verification_required'
         AND tgenabled <> 'D'
     )
     OR to_regprocedure('public.require_marketplace_payment_verification()') IS NULL
     OR to_regprocedure('public.require_marketplace_refund_verification()') IS NULL
     OR has_function_privilege('anon', to_regprocedure('public.require_marketplace_payment_verification()'), 'EXECUTE')
     OR has_function_privilege('authenticated', to_regprocedure('public.require_marketplace_payment_verification()'), 'EXECUTE')
     OR has_function_privilege('anon', to_regprocedure('public.require_marketplace_refund_verification()'), 'EXECUTE')
     OR has_function_privilege('authenticated', to_regprocedure('public.require_marketplace_refund_verification()'), 'EXECUTE') THEN
    RAISE EXCEPTION 'Security assertion failed: marketplace payment verification is missing, mutable, or browser-accessible.';
  END IF;
END;
$payment_verification$;

ROLLBACK;
