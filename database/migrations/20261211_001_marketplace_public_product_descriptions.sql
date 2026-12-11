BEGIN;

-- Keep administrator-only supplier and procurement notes in description.
-- Customer-facing copy has an independent, safe publication field.
ALTER TABLE public.marketplace_products
  ADD COLUMN IF NOT EXISTS public_description TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN public.marketplace_products.description IS
  'Administrator-only internal product notes. Never expose through public catalogue APIs.';
COMMENT ON COLUMN public.marketplace_products.public_description IS
  'Curated customer-facing product description returned by public catalogue APIs.';

COMMIT;
