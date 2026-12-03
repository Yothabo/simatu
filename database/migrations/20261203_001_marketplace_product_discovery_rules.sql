BEGIN;

ALTER TABLE public.marketplace_products
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_recommended BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS marketplace_products_featured_idx
  ON public.marketplace_products(marketplace_subcategory_id, created_at DESC)
  WHERE is_active IS TRUE AND marketplace_visible IS TRUE AND is_featured IS TRUE;

CREATE INDEX IF NOT EXISTS marketplace_products_recommended_idx
  ON public.marketplace_products(marketplace_subcategory_id, sort_order, created_at DESC)
  WHERE is_active IS TRUE AND marketplace_visible IS TRUE AND is_recommended IS TRUE;

COMMENT ON COLUMN public.marketplace_products.is_featured IS
  'Explicit editorial promotion flag for the marketplace Featured discovery section.';
COMMENT ON COLUMN public.marketplace_products.is_recommended IS
  'Explicit editorial selection flag for the marketplace Recommended discovery section.';

COMMIT;
