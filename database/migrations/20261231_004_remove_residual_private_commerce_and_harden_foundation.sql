-- SIM-066 follow-up: remove private-schema commerce remnants and clean up
-- database lint findings introduced by the retired store/product architecture.
BEGIN;

DROP TABLE IF EXISTS
  private.marketplace_checkout_idempotency,
  private.marketplace_discovery_event_rate_limits,
  private.marketplace_intelligence_outbox;

-- Keep one canonical single-platform-Super-Admin uniqueness constraint.
DROP INDEX IF EXISTS public.admins_single_platform_super_admin_idx;

-- Avoid per-row auth.uid() evaluation in the remaining administrator read policy.
DROP POLICY IF EXISTS "Admins can read own row" ON public.admins;
CREATE POLICY "Admins can read own row"
  ON public.admins
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

-- Index the optional media references used by the taxonomy foreign keys.
CREATE INDEX IF NOT EXISTS moodboard_categories_image_media_idx
  ON public.moodboard_categories (image_media_id)
  WHERE image_media_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS moodboard_subcategories_image_media_idx
  ON public.moodboard_subcategories (image_media_id)
  WHERE image_media_id IS NOT NULL;

COMMIT;
