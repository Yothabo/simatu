BEGIN;

-- PostgreSQL requires a unique key matching the referenced composite FK.
-- The primary key on id alone is not sufficient for this cross-product guard.
ALTER TABLE public.marketplace_product_variants
  ADD CONSTRAINT marketplace_product_variants_id_product_unique
  UNIQUE (id, marketplace_product_id);

-- Variant-defining specifications belong to the purchasable variant, not the
-- parent product. Keep the reusable system definition and category rule as the
-- single source of metadata; only the value owner changes.
CREATE TABLE IF NOT EXISTS public.marketplace_variant_attribute_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_product_id UUID NOT NULL,
  marketplace_variant_id UUID NOT NULL,
  definition_id UUID NOT NULL REFERENCES public.product_attribute_definitions(id) ON DELETE RESTRICT,
  value JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT marketplace_variant_attribute_value_unique
    UNIQUE (marketplace_variant_id, definition_id),
  CONSTRAINT marketplace_variant_attribute_value_variant_product_fkey
    FOREIGN KEY (marketplace_variant_id, marketplace_product_id)
    REFERENCES public.marketplace_product_variants(id, marketplace_product_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS marketplace_variant_attribute_values_product_idx
  ON public.marketplace_variant_attribute_values(marketplace_product_id, marketplace_variant_id);

CREATE INDEX IF NOT EXISTS marketplace_variant_attribute_values_definition_idx
  ON public.marketplace_variant_attribute_values(definition_id);

CREATE OR REPLACE FUNCTION public.validate_marketplace_variant_attribute_value()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
  product_category UUID;
  product_subcategory UUID;
BEGIN
  SELECT marketplace_category_id, marketplace_subcategory_id
    INTO product_category, product_subcategory
  FROM public.marketplace_products
  WHERE id = NEW.marketplace_product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Marketplace product does not exist.'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.product_attribute_definitions d
    JOIN public.marketplace_attribute_rules r
      ON r.definition_id = d.id
     AND r.marketplace_category_id = product_category
     AND (r.marketplace_subcategory_id IS NULL OR r.marketplace_subcategory_id = product_subcategory)
     AND r.is_active IS TRUE
     AND r.is_variant_defining IS TRUE
    WHERE d.id = NEW.definition_id
      AND d.scope = 'system'
      AND d.is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Attribute is not an active variant-defining attribute for this product.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_variant_attribute_value_validate
  ON public.marketplace_variant_attribute_values;
CREATE TRIGGER marketplace_variant_attribute_value_validate
  BEFORE INSERT OR UPDATE OF marketplace_product_id, marketplace_variant_id, definition_id
  ON public.marketplace_variant_attribute_values
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_marketplace_variant_attribute_value();

ALTER TABLE public.marketplace_variant_attribute_values ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_variant_attribute_values FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_marketplace_variant_attribute_value() FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.marketplace_variant_attribute_values IS
  'Variant-owned values for governed marketplace attributes marked is_variant_defining by category rules.';

COMMIT;
