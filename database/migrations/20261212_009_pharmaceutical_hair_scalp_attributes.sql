BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('hair_product_type','Hair-care product type','select',NULL::text,'{"options":["shampoo","conditioner","two_in_one","hair_oil","serum","mask","accessory","other"],"audience":"public"}'::jsonb,false,360),
    ('hair_care_focus','Hair-care focus','select',NULL,'{"options":["anti_dandruff","hair_loss","moisture","conditioning","scalp_care","general_hair_care","other"],"audience":"public"}'::jsonb,false,370)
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
       d.attribute_key='hair_care_focus',
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='hair-scalp-treatments'
JOIN public.product_attribute_definitions d
  ON d.scope='system' AND d.attribute_key IN ('hair_product_type','hair_care_focus','dosage_form')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-028',
     'MPL Black Castor Oil is a 100 ml hair and scalp oil containing castor seed oil. The product formula also lists lavender oil and climbazole. Clicks directs users to massage the oil into the hair and scalp morning and night. For external use only; the retailer advises that it is not suitable for pregnant women.'),
    ('SIM-PHARM-20261209-027',
     'Organics Ginseng and Almond Oil Anti Hair Loss Shampoo is a 1 litre daily-use shampoo. Product information highlights ginseng root extract and sweet almond oil and describes the formula as nourishing hair from root to tip. The 1 litre bottle is listed as providing more than 150 washes when using the recommended 5–7 ml per wash.'),
    ('SIM-PHARM-20261209-026',
     'Organics Green Tea Anti-Dandruff 2-in-1 Shampoo and Conditioner is a 1 litre hair-care formula combining cleansing and conditioning in one step. Product information highlights green tea extract and describes the formula as helping hydrate and revive hair. The bottle is listed as providing more than 150 washes when using the recommended 5–7 ml per wash.'),
    ('SIM-PHARM-INVOICE-XP101260',
     'Selsun 2.5% Yellow Shampoo is a medicated scalp and skin suspension containing 2.5 g selenium sulphide per 100 ml. The South African patient information leaflet provides specific instructions for use and important precautions. Read the approved leaflet and packaging carefully before use; avoid contact with eyes and mucous membranes.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, hair-type suitability and performance claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-11','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, age suitability and performance claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, hair-type suitability and performance claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, scalp suitability and performance claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, hair-type suitability and performance claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; fabric composition and performance claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, hair-type suitability and performance claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; fabric composition and fit information have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and product suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and product suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and product suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-028','100 ml'),
    ('SIM-PHARM-20261209-027','1 l'),
    ('SIM-PHARM-20261209-026','1 l'),
    ('SIM-PHARM-INVOICE-XP101260','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-05','250 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-11','200 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-01','400 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-04','100 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-07','50 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-08','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-02','400 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-10','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-09','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-03','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-06','1 unit')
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
    ('SIM-PHARM-20261209-028','100 ml'),
    ('SIM-PHARM-20261209-027','1 l'),
    ('SIM-PHARM-20261209-026','1 l'),
    ('SIM-PHARM-INVOICE-XP101260','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-05','250 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-11','200 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-01','400 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-04','100 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-07','50 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-08','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-02','400 ml'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-10','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-09','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-03','1 unit'),
    ('SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-06','1 unit')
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
    ('SIM-PHARM-20261209-028','dosage_form','"oil"'::jsonb),
    ('SIM-PHARM-20261209-027','dosage_form','"shampoo"'::jsonb),
    ('SIM-PHARM-20261209-026','dosage_form','"shampoo"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','dosage_form','"shampoo"'::jsonb),
    ('SIM-PHARM-20261209-028','hair_product_type','"hair_oil"'::jsonb),
    ('SIM-PHARM-20261209-027','hair_product_type','"shampoo"'::jsonb),
    ('SIM-PHARM-20261209-026','hair_product_type','"two_in_one"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','hair_product_type','"shampoo"'::jsonb),
    ('SIM-PHARM-20261209-028','hair_care_focus','"scalp_care"'::jsonb),
    ('SIM-PHARM-20261209-027','hair_care_focus','"hair_loss"'::jsonb),
    ('SIM-PHARM-20261209-026','hair_care_focus','"anti_dandruff"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','hair_care_focus','"anti_dandruff"'::jsonb),
    ('SIM-PHARM-20261209-028','active_ingredients','["Castor seed oil","Lavender oil","Climbazole"]'::jsonb),
    ('SIM-PHARM-20261209-027','active_ingredients','["Ginseng root extract","Sweet almond oil"]'::jsonb),
    ('SIM-PHARM-20261209-026','active_ingredients','["Green tea extract"]'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','active_ingredients','["Selenium sulphide"]'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','strength','"2.5 g selenium sulphide per 100 ml suspension"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','regulatory_registration','"G2268"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','route_of_administration','"topical"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','intended_use','"Medicated shampoo; refer to the approved patient leaflet for indications and application instructions."'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','directions_for_use','"Follow the approved patient information leaflet for the condition being treated. Shake the bottle before use."'::jsonb),
    ('SIM-PHARM-INVOICE-XP101260','warnings','"Avoid contact with eyes and mucous membranes. Follow the approved patient information leaflet and do not use more frequently than directed."'::jsonb),
    ('SIM-PHARM-20261209-028','directions_for_use','"Massage into hair and scalp morning and night, as directed on the product label."'::jsonb),
    ('SIM-PHARM-20261209-028','warnings','"For external use only. Keep out of reach of children. Not suitable for pregnant women."'::jsonb)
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
