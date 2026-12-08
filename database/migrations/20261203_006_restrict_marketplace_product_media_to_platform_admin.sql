BEGIN;

-- Product media now belongs to the central Simatu marketplace. Store admins
-- manage service storefronts and must not mutate marketplace product assets.
DROP POLICY IF EXISTS "Active administrators may upload product media" ON storage.objects;
DROP POLICY IF EXISTS "Active administrators may update product media" ON storage.objects;
DROP POLICY IF EXISTS "Active administrators may delete product media" ON storage.objects;
DROP POLICY IF EXISTS "Active platform administrators may upload marketplace product media" ON storage.objects;
DROP POLICY IF EXISTS "Active platform administrators may update marketplace product media" ON storage.objects;
DROP POLICY IF EXISTS "Active platform administrators may delete marketplace product media" ON storage.objects;

-- The legacy product uploader emits optimized image files. Bound object size
-- even for privileged uploads so a compromised admin session cannot fill the
-- public product bucket with unbounded payloads.
UPDATE storage.buckets
SET file_size_limit = 5242880
WHERE id = 'products'
  AND (file_size_limit IS NULL OR file_size_limit > 5242880);

CREATE POLICY "Active platform administrators may upload marketplace product media"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'products'
    AND EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND a.role = 'super_admin'
    )
  );

CREATE POLICY "Active platform administrators may update marketplace product media"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'products'
    AND EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND a.role = 'super_admin'
    )
  )
  WITH CHECK (
    bucket_id = 'products'
    AND EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND a.role = 'super_admin'
    )
  );

CREATE POLICY "Active platform administrators may delete marketplace product media"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'products'
    AND EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND a.role = 'super_admin'
    )
  );

COMMENT ON POLICY "Active platform administrators may upload marketplace product media"
  ON storage.objects IS
  'Only active Simatu platform administrators may upload central marketplace product media.';

COMMENT ON POLICY "Active platform administrators may update marketplace product media"
  ON storage.objects IS
  'Only active Simatu platform administrators may replace central marketplace product media.';

COMMENT ON POLICY "Active platform administrators may delete marketplace product media"
  ON storage.objects IS
  'Only active Simatu platform administrators may delete central marketplace product media.';

COMMIT;
