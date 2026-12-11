BEGIN;

WITH package_values(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-03','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-08','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-05','1 pack'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-11','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-02','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-07','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-04','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-01','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-06','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-09','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-10','1 unit')
)
UPDATE public.marketplace_product_variants v
SET name=x.package_size,
    options=COALESCE(v.options,'{}'::jsonb) || jsonb_build_object('package_size',x.package_size),
    updated_at=NOW()
FROM public.marketplace_products p
JOIN package_values x ON x.sku=p.sku
WHERE v.marketplace_product_id=p.id
  AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')
  AND p.is_test_data IS TRUE;

WITH package_values(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-03','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-08','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-05','1 pack'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-11','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-02','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-07','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-04','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-01','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-06','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-09','1 unit'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-10','1 unit')
)
INSERT INTO public.marketplace_variant_attribute_values
  (marketplace_product_id,marketplace_variant_id,definition_id,value)
SELECT p.id,v.id,d.id,to_jsonb(x.package_size)
FROM package_values x
JOIN public.marketplace_products p ON p.sku=x.sku AND p.is_test_data IS TRUE
JOIN public.marketplace_product_variants v ON v.marketplace_product_id=p.id
JOIN public.product_attribute_definitions d ON d.scope='system' AND d.attribute_key='package_size'
ON CONFLICT (marketplace_variant_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

COMMIT;
