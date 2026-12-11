BEGIN;

-- Convert legacy single-SKU pharmaceutical products into one purchasable
-- variant each. Parent product identity and historical order snapshots remain
-- untouched; existing SKU, price, supplier cost and stock are preserved.
DO $guard$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.marketplace_products p
    JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id
    WHERE c.slug='pharmaceuticals'
      AND NOT EXISTS (
        SELECT 1 FROM public.marketplace_product_variants v
        WHERE v.marketplace_product_id=p.id
      )
      AND EXISTS (
        SELECT 1 FROM public.marketplace_product_variants v
        WHERE UPPER(v.sku)=UPPER(p.sku)
      )
  ) THEN
    RAISE EXCEPTION 'A pharmaceutical parent SKU is already owned by another variant; resolve the collision before backfill.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.marketplace_inventory_balances b
    JOIN public.marketplace_products p ON p.id=b.marketplace_product_id
    JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id
    WHERE c.slug='pharmaceuticals'
      AND b.marketplace_variant_id IS NULL
      AND b.reserved_quantity<>0
  ) THEN
    RAISE EXCEPTION 'Product-level pharmaceutical stock has active reservations; expire or reconcile them before variant backfill.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.marketplace_attribute_verification_events e
    JOIN public.product_attribute_definitions d ON d.id=e.definition_id
    JOIN public.marketplace_categories c ON c.slug='pharmaceuticals'
    JOIN public.marketplace_products p ON p.id=e.marketplace_product_id AND p.marketplace_category_id=c.id
    WHERE d.attribute_key='package_size'
      AND e.owner_scope='product'
  ) THEN
    RAISE EXCEPTION 'Product-level package-size verification history needs an explicit variant mapping before backfill.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.marketplace_inventory_reservations r
    JOIN public.marketplace_products p ON p.id=r.marketplace_product_id
    JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id
    WHERE c.slug='pharmaceuticals'
      AND r.marketplace_variant_id IS NULL
      AND r.status='reserved'
  ) THEN
    RAISE EXCEPTION 'Active product-level reservations must be resolved before variant backfill.';
  END IF;
END;
$guard$;

WITH legacy_products AS (
  SELECT p.id,
         p.sku,
         p.price,
         p.supplier_cost,
         p.is_active,
         package_size.value AS package_size
  FROM public.marketplace_products p
  JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id
  LEFT JOIN public.product_attribute_definitions d
    ON d.attribute_key='package_size' AND d.scope='system'
  LEFT JOIN public.marketplace_product_attribute_values package_size
    ON package_size.marketplace_product_id=p.id
   AND package_size.definition_id=d.id
  WHERE c.slug='pharmaceuticals'
    AND NOT EXISTS (
      SELECT 1 FROM public.marketplace_product_variants existing
      WHERE existing.marketplace_product_id=p.id
    )
)
INSERT INTO public.marketplace_product_variants
  (marketplace_product_id,sku,name,price,supplier_cost,options,is_active,sort_order)
SELECT id,
       sku,
       COALESCE(NULLIF(package_size #>> '{}',''),'Standard'),
       price,
       supplier_cost,
       CASE WHEN package_size IS NULL THEN '{}'::jsonb
            ELSE jsonb_build_object('package_size',package_size #>> '{}')
       END,
       is_active,
       0
FROM legacy_products;

-- Transfer package-size values to the variant that now owns the legacy SKU.
INSERT INTO public.marketplace_variant_attribute_values
  (marketplace_product_id,marketplace_variant_id,definition_id,value)
SELECT p.id,v.id,d.id,pav.value
FROM public.marketplace_products p
JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id
JOIN public.marketplace_product_variants v
  ON v.marketplace_product_id=p.id AND UPPER(v.sku)=UPPER(p.sku)
JOIN public.product_attribute_definitions d
  ON d.attribute_key='package_size' AND d.scope='system'
JOIN public.marketplace_product_attribute_values pav
  ON pav.marketplace_product_id=p.id AND pav.definition_id=d.id
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_variant_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

-- Remove only the source values that were successfully copied to the variant.
DELETE FROM public.marketplace_product_attribute_values pav
USING public.marketplace_products p,
      public.marketplace_categories c,
      public.product_attribute_definitions d,
      public.marketplace_product_variants v
WHERE pav.marketplace_product_id=p.id
  AND p.marketplace_category_id=c.id
  AND c.slug='pharmaceuticals'
  AND pav.definition_id=d.id
  AND d.attribute_key='package_size'
  AND d.scope='system'
  AND v.marketplace_product_id=p.id
  AND UPPER(v.sku)=UPPER(p.sku)
  AND EXISTS (
    SELECT 1
    FROM public.marketplace_variant_attribute_values av
    WHERE av.marketplace_product_id=p.id
      AND av.marketplace_variant_id=v.id
      AND av.definition_id=d.id
      AND av.value=pav.value
  );

-- Re-key current balances to the new variant without changing on-hand or
-- reserved quantities. Historical movements and order-item snapshots are
-- intentionally left on their original product-level references.
UPDATE public.marketplace_inventory_balances b
SET marketplace_variant_id=v.id,
    updated_at=NOW()
FROM public.marketplace_products p
JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id
JOIN public.marketplace_product_variants v
  ON v.marketplace_product_id=p.id AND UPPER(v.sku)=UPPER(p.sku)
WHERE b.marketplace_product_id=p.id
  AND b.marketplace_variant_id IS NULL
  AND c.slug='pharmaceuticals';

DO $verify$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.marketplace_products p
    JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id
    WHERE c.slug='pharmaceuticals'
      AND p.is_active IS TRUE
      AND NOT EXISTS (
        SELECT 1 FROM public.marketplace_product_variants v
        WHERE v.marketplace_product_id=p.id AND v.is_active IS TRUE
      )
  ) THEN
    RAISE EXCEPTION 'An active pharmaceutical product still has no active purchasable variant.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.marketplace_product_attribute_values pav
    JOIN public.product_attribute_definitions d ON d.id=pav.definition_id
    JOIN public.marketplace_products p ON p.id=pav.marketplace_product_id
    JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id
    WHERE c.slug='pharmaceuticals' AND d.attribute_key='package_size'
  ) THEN
    RAISE EXCEPTION 'A pharmaceutical package-size value remains on a parent product.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.marketplace_inventory_balances b
    JOIN public.marketplace_products p ON p.id=b.marketplace_product_id
    JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id
    WHERE c.slug='pharmaceuticals' AND b.marketplace_variant_id IS NULL
  ) THEN
    RAISE EXCEPTION 'A pharmaceutical inventory balance remains at product level.';
  END IF;
END;
$verify$;

COMMENT ON TABLE public.marketplace_variant_attribute_values IS
  'Variant-owned values for governed marketplace attributes marked is_variant_defining by category rules.';

COMMIT;
