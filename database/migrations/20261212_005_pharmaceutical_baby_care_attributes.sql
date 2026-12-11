BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('baby_product_type','Baby-care product type','select',NULL::text,'{"options":["diaper_rash_cream","baby_lotion","baby_shampoo","baby_wash","feeding_accessory","grooming_accessory","nasal_care","thermometer","other"],"audience":"public"}'::jsonb,false,270),
    ('baby_care_area','Baby-care area','select',NULL,'{"options":["nappy_area","body_skin","hair_scalp","feeding","nasal","general"],"audience":"public"}'::jsonb,false,280)
)
INSERT INTO public.product_attribute_definitions
  (attribute_key,label,data_type,scope,unit,validation,is_required,sort_order,is_active)
SELECT attribute_key,label,data_type,'system',unit,validation,is_required,sort_order,TRUE
FROM definitions
ON CONFLICT (attribute_key) WHERE scope='system'
DO UPDATE SET label=EXCLUDED.label,data_type=EXCLUDED.data_type,unit=EXCLUDED.unit,
              validation=EXCLUDED.validation,is_active=TRUE,updated_at=NOW();

INSERT INTO public.marketplace_attribute_rules
  (marketplace_category_id,marketplace_subcategory_id,definition_id,is_required,
   is_filterable,show_on_card,show_in_detail,is_variant_defining,sort_order,is_active)
SELECT c.id,s.id,d.id,FALSE,
       d.attribute_key='baby_product_type',
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='baby-childrens-health'
JOIN public.product_attribute_definitions d
  ON d.scope='system'
 AND d.attribute_key IN ('baby_product_type','baby_care_area','dosage_form')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-041',
     'Himalaya Baby Diaper Rash Cream is a nappy-area care cream formulated to soothe delicate skin and help form a protective layer. Himalaya highlights aloe vera, almond oil, olive oil, five-leaved chaste tree and country mallow in the formula. The manufacturer recommends applying it with diaper changes and as needed. This listing is for the 100 ml pack.'),
    ('SIM-PHARM-20261209-040',
     'Himalaya Baby Lotion is a quick-absorbing daily moisturiser for delicate baby skin. The manufacturer describes a formula with country mallow, licorice, tinospora, olive oil and almond oil to help soften and moisturise the skin. Apply liberally to the baby’s body after bathing. This listing is for the 200 ml pack.'),
    ('SIM-PHARM-20261209-039',
     'Himalaya Baby Shampoo is a gentle, tear-free shampoo for cleansing a baby’s hair and scalp. The manufacturer highlights hibiscus and chickpea extracts and describes the formula as free from synthetic colours, parabens, soap, silicones and sulphates. Apply a small amount to wet hair, gently massage and rinse thoroughly. For external use only; avoid contact with eyes and mouth. This listing is for the 200 ml pack.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-12','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-11','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability, safety claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-041','100 ml'),
    ('SIM-PHARM-20261209-040','200 ml'),
    ('SIM-PHARM-20261209-039','200 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-03','100 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-10','1 pack'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-09','250 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-07','1 pack'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-02','200 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-05','1 unit'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-04','80 pieces'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-08','1 pack'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-06','1 unit'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-01','200 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-12','1 unit'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-11','1 unit')
)
UPDATE public.marketplace_product_variants v
SET name=x.package_size,
    options=COALESCE(v.options,'{}'::jsonb) || jsonb_build_object('package_size',x.package_size),
    updated_at=NOW()
FROM public.marketplace_products p
JOIN product_content x ON x.sku=p.sku
WHERE v.marketplace_product_id=p.id AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-041','100 ml'),
    ('SIM-PHARM-20261209-040','200 ml'),
    ('SIM-PHARM-20261209-039','200 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-03','100 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-10','1 pack'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-09','250 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-07','1 pack'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-02','200 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-05','1 unit'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-04','80 pieces'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-08','1 pack'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-06','1 unit'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-01','200 ml'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-12','1 unit'),
    ('SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-11','1 unit')
)
INSERT INTO public.marketplace_variant_attribute_values
  (marketplace_product_id,marketplace_variant_id,definition_id,value)
SELECT p.id,v.id,d.id,to_jsonb(x.package_size)
FROM product_content x
JOIN public.marketplace_products p ON p.sku=x.sku AND p.is_test_data IS TRUE
JOIN public.marketplace_product_variants v ON v.marketplace_product_id=p.id
JOIN public.product_attribute_definitions d ON d.scope='system' AND d.attribute_key='package_size'
ON CONFLICT (marketplace_variant_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

WITH product_values(sku,attribute_key,value) AS (
  VALUES
    ('SIM-PHARM-20261209-041','baby_product_type','"diaper_rash_cream"'::jsonb),
    ('SIM-PHARM-20261209-041','baby_care_area','"nappy_area"'::jsonb),
    ('SIM-PHARM-20261209-041','dosage_form','"cream"'::jsonb),
    ('SIM-PHARM-20261209-040','baby_product_type','"baby_lotion"'::jsonb),
    ('SIM-PHARM-20261209-040','baby_care_area','"body_skin"'::jsonb),
    ('SIM-PHARM-20261209-040','dosage_form','"lotion"'::jsonb),
    ('SIM-PHARM-20261209-039','baby_product_type','"baby_shampoo"'::jsonb),
    ('SIM-PHARM-20261209-039','baby_care_area','"hair_scalp"'::jsonb),
    ('SIM-PHARM-20261209-039','dosage_form','"shampoo"'::jsonb),
    ('SIM-PHARM-20261209-041','active_ingredients','["Aloe Vera","Almond Oil","Olive Oil","Five-leaved Chaste Tree","Country Mallow"]'::jsonb),
    ('SIM-PHARM-20261209-040','active_ingredients','["Country Mallow","Licorice","Tinospora","Olive Oil","Almond Oil"]'::jsonb),
    ('SIM-PHARM-20261209-039','active_ingredients','["Hibiscus","Chickpea"]'::jsonb),
    ('SIM-PHARM-20261209-041','age_suitability','"Babies; use on the nappy area as directed on the product packaging."'::jsonb),
    ('SIM-PHARM-20261209-040','age_suitability','"Babies; refer to the product packaging for age-specific directions."'::jsonb),
    ('SIM-PHARM-20261209-039','age_suitability','"Babies; refer to the product packaging for age-specific directions."'::jsonb),
    ('SIM-PHARM-20261209-041','directions_for_use','"Apply to the nappy area with diaper changes and as needed, following the product packaging."'::jsonb),
    ('SIM-PHARM-20261209-040','directions_for_use','"Apply liberally to baby’s body after bathing."'::jsonb),
    ('SIM-PHARM-20261209-039','directions_for_use','"Apply a small amount to wet hair, gently massage and rinse thoroughly."'::jsonb),
    ('SIM-PHARM-20261209-039','warnings','"For external use only. Avoid contact with eyes and mouth. Discontinue use if irritation occurs."'::jsonb)
)
INSERT INTO public.marketplace_product_attribute_values
  (marketplace_product_id,definition_id,value)
SELECT p.id,d.id,x.value
FROM product_values x
JOIN public.marketplace_products p ON p.sku=x.sku AND p.is_test_data IS TRUE
JOIN public.product_attribute_definitions d ON d.scope='system' AND d.attribute_key=x.attribute_key
ON CONFLICT (marketplace_product_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

COMMIT;
