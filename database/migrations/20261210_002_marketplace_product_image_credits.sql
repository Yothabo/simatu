BEGIN;

CREATE TABLE IF NOT EXISTS public.marketplace_product_image_credits (
  marketplace_product_id UUID PRIMARY KEY
    REFERENCES public.marketplace_products(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (provider IN ('unsplash')),
  provider_photo_id TEXT NOT NULL UNIQUE,
  photographer_name TEXT NOT NULL,
  photographer_profile_url TEXT NOT NULL,
  photo_page_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT marketplace_product_image_credit_photo_id_valid
    CHECK (length(trim(provider_photo_id)) BETWEEN 1 AND 120),
  CONSTRAINT marketplace_product_image_credit_photographer_valid
    CHECK (length(trim(photographer_name)) BETWEEN 1 AND 200)
);

ALTER TABLE public.marketplace_product_image_credits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_product_image_credits
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.marketplace_product_image_credits IS
  'Attribution records for marketplace product photography, including source photo and photographer links.';

COMMIT;
