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

ROLLBACK;
