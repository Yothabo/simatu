-- SIM-066: public Moodboard taxonomy is read-only through the Data API.
-- All writes and media metadata access remain behind the Super Admin server API.
BEGIN;

REVOKE ALL ON TABLE
  public.moodboard_categories,
  public.moodboard_subcategories,
  public.moodboard_content_media
FROM anon, authenticated;

GRANT SELECT ON TABLE
  public.moodboard_categories,
  public.moodboard_subcategories
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.moodboard_categories,
  public.moodboard_subcategories,
  public.moodboard_content_media
TO service_role;

COMMIT;
