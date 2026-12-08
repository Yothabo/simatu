BEGIN;

-- The original attribute foundation's inline scope CHECK predates the
-- marketplace extension. The later owner CHECK alone does not expand it.
ALTER TABLE public.product_attribute_definitions
  DROP CONSTRAINT IF EXISTS product_attribute_definitions_scope_check;

ALTER TABLE public.product_attribute_definitions
  ADD CONSTRAINT product_attribute_definitions_scope_check
  CHECK (scope IN ('system', 'store', 'product', 'marketplace'));

-- A marketplace attribute value must reference a definition owned by the
-- same marketplace product, not merely any definition with a valid UUID.
ALTER TABLE public.product_attribute_definitions
  ADD CONSTRAINT product_attribute_definitions_marketplace_owner_id_unique
  UNIQUE (marketplace_product_id, id);

-- Replace the old single-column RESTRICT reference with an owner-aware
-- cascading reference. Attribute values are children of their definition.
ALTER TABLE public.marketplace_product_attribute_values
  DROP CONSTRAINT IF EXISTS marketplace_product_attribute_values_definition_id_fkey;

ALTER TABLE public.marketplace_product_attribute_values
  ADD CONSTRAINT marketplace_product_attribute_values_definition_owner_fkey
  FOREIGN KEY (marketplace_product_id, definition_id)
  REFERENCES public.product_attribute_definitions (marketplace_product_id, id)
  ON DELETE CASCADE
  NOT VALID;

ALTER TABLE public.marketplace_product_attribute_values
  VALIDATE CONSTRAINT marketplace_product_attribute_values_definition_owner_fkey;

COMMENT ON CONSTRAINT product_attribute_definitions_scope_check
  ON public.product_attribute_definitions IS
  'Allows marketplace scope only for definitions owned by a marketplace product; ownership is enforced separately.';

COMMIT;
