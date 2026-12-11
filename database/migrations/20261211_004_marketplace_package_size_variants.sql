BEGIN;

-- Package size changes the purchasable SKU/stock unit, not the identity of the
-- parent medicine. Keep strength (e.g. 500 mg) on the parent product while
-- storing pack sizes (e.g. 20 tablets / 50 tablets) on its variants.
UPDATE public.marketplace_attribute_rules r
SET is_variant_defining = TRUE,
    updated_at = NOW()
FROM public.product_attribute_definitions d
JOIN public.marketplace_categories c
  ON c.slug = 'pharmaceuticals'
WHERE r.definition_id = d.id
  AND r.marketplace_category_id = c.id
  AND r.marketplace_subcategory_id IS NULL
  AND d.attribute_key = 'package_size'
  AND d.scope = 'system'
  AND d.is_active IS TRUE
  AND r.is_active IS TRUE
  AND r.is_variant_defining IS DISTINCT FROM TRUE;

COMMIT;
