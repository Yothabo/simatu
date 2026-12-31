-- Read-only security inventory for the Moodboard + platform Super Admin foundation.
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

\echo '=== PUBLIC TABLE RLS AND EFFECTIVE PRIVILEGES ==='
SELECT c.relname AS table_name,
       c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS force_rls,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon_select,
       has_table_privilege('anon', c.oid, 'INSERT') AS anon_insert,
       has_table_privilege('anon', c.oid, 'UPDATE') AS anon_update,
       has_table_privilege('anon', c.oid, 'DELETE') AS anon_delete,
       has_table_privilege('authenticated', c.oid, 'SELECT') AS authenticated_select,
       has_table_privilege('authenticated', c.oid, 'INSERT') AS authenticated_insert,
       has_table_privilege('authenticated', c.oid, 'UPDATE') AS authenticated_update,
       has_table_privilege('authenticated', c.oid, 'DELETE') AS authenticated_delete
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

\echo '=== PUBLIC AND STORAGE POLICIES ==='
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;

\echo '=== STORAGE BUCKETS ==='
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY id;

\echo '=== SECURITY POSTURE ASSERTIONS ==='
WITH checks(check_name, passed, detail) AS (
  SELECT
    'public_table_allowlist',
    (SELECT array_agg(tablename::text ORDER BY tablename::text) FROM pg_tables WHERE schemaname='public')
      = ARRAY['admin_activity_log','admin_sessions','admins','moodboard_categories','moodboard_content_media','moodboard_subcategories']::text[],
    'Only Super Admin security tables and Moodboard taxonomy/media tables remain.'
  UNION ALL
  SELECT
    'all_public_tables_have_rls',
    NOT EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relrowsecurity IS NOT TRUE
    ),
    'Every remaining public table has row-level security enabled.'
  UNION ALL
  SELECT
    'single_active_super_admin',
    (SELECT count(*) FROM public.admins WHERE role='super_admin' AND is_active IS TRUE)=1
      AND NOT EXISTS (SELECT 1 FROM public.admins WHERE role<>'super_admin'),
    'Exactly one active platform Super Admin remains; Store Admin roles are absent.'
  UNION ALL
  SELECT
    'single_super_admin_auth_identity',
    (SELECT count(*) FROM auth.users)=1
      AND EXISTS (SELECT 1 FROM auth.users u JOIN public.admins a ON a.id=u.id WHERE a.role='super_admin' AND a.is_active IS TRUE),
    'The sole Auth identity belongs to the active platform Super Admin.'
  UNION ALL
  SELECT
    'moodboard_taxonomy_counts',
    (SELECT count(*) FROM public.moodboard_categories)=18
      AND (SELECT count(*) FROM public.moodboard_subcategories)=173,
    'The complete canonical Moodboard taxonomy contains 18 categories and 173 subcategories.'
  UNION ALL
  SELECT
    'moodboard_public_read_only',
    has_table_privilege('anon','public.moodboard_categories','SELECT')
      AND has_table_privilege('authenticated','public.moodboard_categories','SELECT')
      AND has_table_privilege('anon','public.moodboard_subcategories','SELECT')
      AND has_table_privilege('authenticated','public.moodboard_subcategories','SELECT')
      AND NOT has_table_privilege('anon','public.moodboard_categories','INSERT')
      AND NOT has_table_privilege('authenticated','public.moodboard_categories','INSERT')
      AND NOT has_table_privilege('anon','public.moodboard_categories','UPDATE')
      AND NOT has_table_privilege('authenticated','public.moodboard_categories','UPDATE')
      AND NOT has_table_privilege('anon','public.moodboard_categories','DELETE')
      AND NOT has_table_privilege('authenticated','public.moodboard_categories','DELETE')
      AND NOT has_table_privilege('anon','public.moodboard_subcategories','INSERT')
      AND NOT has_table_privilege('authenticated','public.moodboard_subcategories','INSERT')
      AND NOT has_table_privilege('anon','public.moodboard_subcategories','UPDATE')
      AND NOT has_table_privilege('authenticated','public.moodboard_subcategories','UPDATE')
      AND NOT has_table_privilege('anon','public.moodboard_subcategories','DELETE')
      AND NOT has_table_privilege('authenticated','public.moodboard_subcategories','DELETE'),
    'Browser roles may read active taxonomy but cannot mutate categories or subcategories.'
  UNION ALL
  SELECT
    'moodboard_media_metadata_private',
    NOT has_table_privilege('anon','public.moodboard_content_media','SELECT')
      AND NOT has_table_privilege('authenticated','public.moodboard_content_media','SELECT')
      AND NOT has_table_privilege('anon','public.moodboard_content_media','INSERT')
      AND NOT has_table_privilege('authenticated','public.moodboard_content_media','INSERT')
      AND NOT has_table_privilege('anon','public.moodboard_content_media','UPDATE')
      AND NOT has_table_privilege('authenticated','public.moodboard_content_media','UPDATE')
      AND NOT has_table_privilege('anon','public.moodboard_content_media','DELETE')
      AND NOT has_table_privilege('authenticated','public.moodboard_content_media','DELETE'),
    'Moodboard media metadata is accessible only through the privileged server API.'
  UNION ALL
  SELECT
    'moodboard_media_bucket_configured',
    EXISTS (
      SELECT 1 FROM storage.buckets
      WHERE id='moodboard-media' AND public IS TRUE
        AND file_size_limit=4194304
        AND allowed_mime_types=ARRAY['image/jpeg','image/jxl']::text[]
    ),
    'Moodboard media uses its dedicated public JPEG/JXL bucket with a 4 MiB limit.'
  UNION ALL
  SELECT
    'admin_activity_log_contains_only_security_events',
    NOT EXISTS (SELECT 1 FROM public.admin_activity_log WHERE entity_type<>'admin')
      AND EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid='public.admin_activity_log'::regclass
          AND conname='admin_activity_log_platform_events_only_check'
      ),
    'Only platform administrator security events remain in the retained audit log.'
  UNION ALL
  SELECT
    'no_legacy_public_application_functions',
    NOT EXISTS (
      SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND p.prokind IN ('f','p')
    ),
    'No legacy public application functions or procedures remain.'
  UNION ALL
  SELECT
    'legacy_storage_buckets_removed',
    NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id IN ('products','marketplace-media')),
    'Pending until the Storage API cleanup script deletes the old product and marketplace-media buckets.'
)
SELECT check_name, passed, detail
FROM checks
ORDER BY check_name;

DO $audit$
BEGIN
  IF (SELECT count(*) FROM public.moodboard_categories) <> 18
     OR (SELECT count(*) FROM public.moodboard_subcategories) <> 173
     OR (SELECT count(*) FROM public.admins WHERE role='super_admin' AND is_active IS TRUE) <> 1
     OR (SELECT count(*) FROM auth.users) <> 1
     OR EXISTS (
       SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
       WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relrowsecurity IS NOT TRUE
     )
     OR EXISTS (
       SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
       WHERE n.nspname='public' AND p.prokind IN ('f','p')
     ) THEN
    RAISE EXCEPTION 'SIM-066 foundation security verification failed.';
  END IF;
END;
$audit$;

ROLLBACK;
