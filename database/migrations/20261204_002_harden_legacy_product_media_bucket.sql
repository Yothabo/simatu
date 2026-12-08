BEGIN;

-- The legacy product form converts every upload to WebP before sending it
-- directly to the public products bucket. Restrict future uploads while
-- leaving existing public image objects and URLs untouched.
UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/webp']::text[]
WHERE id = 'products';

DO $bucket$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM storage.buckets
    WHERE id = 'products'
      AND file_size_limit = 5242880
      AND allowed_mime_types = ARRAY['image/webp']::text[]
  ) THEN
    RAISE EXCEPTION 'The products storage bucket could not be hardened.';
  END IF;
END;
$bucket$;

COMMIT;
