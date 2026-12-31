-- SIM-066: destructive retirement of the legacy commerce and service marketplace.
-- Run only after 20261231_001 has created and seeded the standalone Moodboard schema.
-- This migration preserves the single active platform Super Admin and its security/audit tables.

BEGIN;

DO $$$
DECLARE
  super_admin_count integer;
BEGIN
  IF to_regclass('public.admins') IS NULL THEN
    RAISE EXCEPTION 'Required public.admins table is missing; refusing platform reset.';
  END IF;
  SELECT count(*) INTO super_admin_count
  FROM public.admins
  WHERE role='super_admin' AND is_active IS TRUE AND store_id IS NULL;
  IF super_admin_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one active global Super Admin; found %.', super_admin_count;
  END IF;
  IF to_regclass('public.moodboard_categories') IS NULL
     OR to_regclass('public.moodboard_subcategories') IS NULL
     OR to_regclass('public.moodboard_content_media') IS NULL THEN
    RAISE EXCEPTION 'Moodboard taxonomy migration 20261231_001 must run first.';
  END IF;
END $$;

CREATE TEMP TABLE sim066_retired_admin_ids ON COMMIT DROP AS
SELECT id FROM public.admins WHERE role <> 'super_admin';

-- Keep only platform security activity. Commerce/order audit is retired with commerce.
DELETE FROM public.admin_activity_log WHERE entity_type <> 'admin';

DO $$
DECLARE
  item record;
BEGIN
  FOR item IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid='public.admin_activity_log'::regclass
      AND contype='c'
      AND pg_get_constraintdef(oid) ILIKE '%entity_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.admin_activity_log DROP CONSTRAINT %I', item.conname);
  END LOOP;
END $$;
ALTER TABLE public.admin_activity_log
  ADD CONSTRAINT admin_activity_log_platform_events_only_check CHECK (entity_type='admin');

-- Remove personal identifiers for retired administrators while retaining non-identifying
-- event evidence and event timestamps. Events targeting retired identities are generalized.
UPDATE public.admin_activity_log
SET actor_email = NULL,
    description = 'Administrator security event retained; actor identity retired.',
    metadata = '{}'::jsonb
WHERE actor_email IS DISTINCT FROM (
    SELECT email FROM public.admins WHERE role='super_admin' AND is_active IS TRUE LIMIT 1
  );

UPDATE public.admin_activity_log
SET description = 'Administrator security event retained; target identity retired.',
    metadata = '{}'::jsonb
WHERE entity_id IN (SELECT id FROM sim066_retired_admin_ids);

-- Drop every public application table except the platform Super Admin security core
-- and the newly created Moodboard taxonomy/media allowlist. CASCADE removes all inbound
-- foreign keys, RLS policies and table triggers belonging to retired product/service tables.
DO $$$
DECLARE
  item record;
BEGIN
  FOR item IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname='public'
      AND tablename NOT IN (
        'admins',
        'admin_sessions',
        'admin_activity_log',
        'moodboard_categories',
        'moodboard_subcategories',
        'moodboard_content_media'
      )
    ORDER BY tablename
  LOOP
    EXECUTE format('DROP TABLE IF EXISTS public.%I CASCADE', item.tablename);
  END LOOP;
END $$;

-- Hard-delete obsolete Store Admin application sessions and identities. The active
-- Super Admin and its Auth identity are excluded by the role predicate and preflight.
DELETE FROM public.admin_sessions
WHERE admin_id IN (SELECT id FROM sim066_retired_admin_ids);

DELETE FROM public.admins
WHERE id IN (SELECT id FROM sim066_retired_admin_ids);

DELETE FROM auth.users
WHERE id IN (SELECT id FROM sim066_retired_admin_ids);

-- Remove every remaining non-Super-Admin Auth identity, including any orphaned
-- customer/provider identities not represented by an application account row.
DELETE FROM auth.users
WHERE id <> (
  SELECT id FROM public.admins
  WHERE role='super_admin' AND is_active IS TRUE
  LIMIT 1
);

-- The platform Super Admin is global; store tenancy is no longer part of this foundation.
ALTER TABLE public.admins DROP COLUMN IF EXISTS store_id;
ALTER TABLE public.admins ALTER COLUMN role SET DEFAULT 'super_admin';

DO $$$
DECLARE
  item record;
BEGIN
  FOR item IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid='public.admins'::regclass
      AND contype='c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.admins DROP CONSTRAINT %I', item.conname);
  END LOOP;
END $$;
ALTER TABLE public.admins
  ADD CONSTRAINT admins_platform_role_only_check CHECK (role='super_admin');
CREATE UNIQUE INDEX IF NOT EXISTS admins_single_platform_super_admin_idx
  ON public.admins ((role)) WHERE role='super_admin';

-- Remove the old RLS auto-enable event trigger and every legacy public application
-- function after their owning tables have been retired.
DO $$$
DECLARE
  item record;
BEGIN
  FOR item IN
    SELECT e.evtname
    FROM pg_event_trigger e
    JOIN pg_proc p ON p.oid=e.evtfoid
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public'
  LOOP
    EXECUTE format('DROP EVENT TRIGGER IF EXISTS %I', item.evtname);
  END LOOP;

  FOR item IN
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args, p.prokind
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public'
      AND p.prokind IN ('f','p')
  LOOP
    IF item.prokind = 'p' THEN
      IF item.args = '' THEN
        EXECUTE format('DROP PROCEDURE IF EXISTS public.%I() CASCADE', item.proname);
      ELSE
        EXECUTE format('DROP PROCEDURE IF EXISTS public.%I(%s) CASCADE', item.proname, item.args);
      END IF;
    ELSIF item.args = '' THEN
      EXECUTE format('DROP FUNCTION IF EXISTS public.%I() CASCADE', item.proname);
    ELSE
      EXECUTE format('DROP FUNCTION IF EXISTS public.%I(%s) CASCADE', item.proname, item.args);
    END IF;
  END LOOP;

  FOR item IN
    SELECT t.typname
    FROM pg_type t
    JOIN pg_namespace n ON n.oid=t.typnamespace
    WHERE n.nspname='public' AND t.typtype IN ('e','d')
  LOOP
    EXECUTE format('DROP TYPE IF EXISTS public.%I CASCADE', item.typname);
  END LOOP;

  FOR item IN
    SELECT sequence_name
    FROM information_schema.sequences
    WHERE sequence_schema='public'
  LOOP
    EXECUTE format('DROP SEQUENCE IF EXISTS public.%I CASCADE', item.sequence_name);
  END LOOP;
END $$;

-- Remove legacy product-storage policies before deleting the bucket and its objects.
DROP POLICY IF EXISTS "Active platform administrators may delete marketplace product m" ON storage.objects;
DROP POLICY IF EXISTS "Active platform administrators may update marketplace product m" ON storage.objects;
DROP POLICY IF EXISTS "Active platform administrators may upload marketplace product m" ON storage.objects;
DROP POLICY IF EXISTS "Public read access" ON storage.objects;

-- The legacy product bucket contains only product media; marketplace-media has no
-- referenced taxonomy objects in the audited project. Moodboard media has its own bucket.
DELETE FROM storage.objects WHERE bucket_id IN ('products', 'marketplace-media');
DELETE FROM storage.buckets WHERE id IN ('products', 'marketplace-media');

DO $$$
DECLARE
  remaining text[];
  super_admin_count integer;
BEGIN
  SELECT array_agg(tablename ORDER BY tablename) INTO remaining
  FROM pg_tables
  WHERE schemaname='public'
    AND tablename NOT IN (
      'admins',
      'admin_sessions',
      'admin_activity_log',
      'moodboard_categories',
      'moodboard_subcategories',
      'moodboard_content_media'
    );
  IF remaining IS NOT NULL THEN
    RAISE EXCEPTION 'Retired public tables remain: %', remaining;
  END IF;

  SELECT count(*) INTO super_admin_count
  FROM public.admins
  WHERE role='super_admin' AND is_active IS TRUE;
  IF super_admin_count <> 1 THEN
    RAISE EXCEPTION 'Super Admin preservation assertion failed; found % active platform administrators.', super_admin_count;
  END IF;

  IF (SELECT count(*) FROM public.moodboard_categories) <> 18 THEN
    RAISE EXCEPTION 'Moodboard category seed assertion failed.';
  END IF;
  IF (SELECT count(*) FROM public.moodboard_subcategories) <> 173 THEN
    RAISE EXCEPTION 'Moodboard subcategory seed assertion failed.';
  END IF;
END $$;

COMMIT;
