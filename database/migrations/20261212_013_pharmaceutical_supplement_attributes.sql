BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('supplement_type','Supplement type','select',NULL::text,'{"options":["multivitamin","mineral","omega_oil","single_vitamin","protein","other"],"audience":"public"}'::jsonb,false,530),
    ('supplement_form','Supplement format','select',NULL,'{"options":["tablet","chewable_tablet","capsule","softgel","powder","liquid","gummy","lozenge","other"],"audience":"public"}'::jsonb,false,540),
    ('servings_per_pack','Servings or units per pack','number',NULL,'{"minimum":1,"maximum":2000,"audience":"public"}'::jsonb,false,550),
    ('serving_size','Serving size','text',NULL,'{"maxLength":240,"audience":"public","verifiedOnly":true}'::jsonb,false,560),
    ('nutrient_profile','Nutrient and ingredient profile','text',NULL,'{"maxLength":2000,"audience":"public","verifiedOnly":true}'::jsonb,false,570),
    ('allergen_information','Allergen information','text',NULL,'{"maxLength":1000,"audience":"public","verifiedOnly":true}'::jsonb,false,580)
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
       d.attribute_key='supplement_type',
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='vitamins-supplements'
JOIN public.product_attribute_definitions d
  ON d.scope='system'
 AND d.attribute_key IN ('supplement_type','supplement_form','servings_per_pack',
                         'serving_size','nutrient_profile','allergen_information','dosage_form')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-018',
     'Clicks Calcium and Magnesium Chewable Tablets are a 60-tablet mineral supplement with added vitamin D. The fruit-flavoured chewable format provides an alternative to swallowing tablets. The retailer lists calcium, magnesium, vitamin D, zinc, copper, manganese and boron in the formula. Follow the label directions and consult a healthcare practitioner if you have an existing condition or take other medicines.'),
    ('SIM-PHARM-20261209-016',
     'Clicks Flaxseed Oil 1000 mg Softgels are a 300-piece food supplement made from flaxseed oil, a source of omega-3, omega-6 and omega-9 fatty acids. The retailer lists a serving direction of one capsule three times daily with a meal. Store below 25°C in a cool, dry place. The softgel capsule contains gelatin.'),
    ('SIM-PHARM-20261209-015',
     'Clicks Multivitamin with Ginseng Softgels is a 30-piece daily multivitamin and mineral supplement with Panax ginseng. The retailer lists vitamins A, B-complex, C, D3 and E, plus minerals including iron, calcium, magnesium, zinc and selenium. Follow the label directions; the product information highlights specific precautions for vitamin A intake and pregnancy or breastfeeding.'),
    ('SIM-PHARM-20261209-017',
     'Clicks Salmon Oil 1000 mg Softgels are a 300-piece food supplement made from cold-pressed salmon oil and providing omega-3 fatty acids. The retailer lists a serving direction of one to two capsules daily with a meal. Store below 25°C in a cool, dry place. The softgel capsule contains gelatin.'),
    ('SIM-PHARM-20261209-019',
     'Clicks Vitamin C 500 mg Tablets provide 500 mg of vitamin C per tablet in a 100-tablet pack. The retailer lists adult and over-10 dosage directions on the product information. Store below 25°C in a cool, dry place. Large doses may cause gastrointestinal disturbances; consult a healthcare practitioner if pregnant, breastfeeding, taking medication or managing a medical condition.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; nutrient content, health benefits and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; nutrient content and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; nutritional composition and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, allergens and nutritional claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; nutrient content and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; protein composition and allergen information have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and product suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; nutrient content and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients and product claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-018','60 pieces'),
    ('SIM-PHARM-20261209-016','300 pieces'),
    ('SIM-PHARM-20261209-015','30 pieces'),
    ('SIM-PHARM-20261209-017','300 pieces'),
    ('SIM-PHARM-20261209-019','100 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-03','1 pack'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-08','20 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-06','1 unit'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-02','60 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-10','30 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-09','1 kg'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-04','1 unit'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-07','30 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-01','200 g'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-05','20 pieces')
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
    ('SIM-PHARM-20261209-018','60 pieces'),
    ('SIM-PHARM-20261209-016','300 pieces'),
    ('SIM-PHARM-20261209-015','30 pieces'),
    ('SIM-PHARM-20261209-017','300 pieces'),
    ('SIM-PHARM-20261209-019','100 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-03','1 pack'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-08','20 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-06','1 unit'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-02','60 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-10','30 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-09','1 kg'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-04','1 unit'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-07','30 pieces'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-01','200 g'),
    ('SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-05','20 pieces')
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
    ('SIM-PHARM-20261209-018','supplement_type','"mineral"'::jsonb),
    ('SIM-PHARM-20261209-016','supplement_type','"omega_oil"'::jsonb),
    ('SIM-PHARM-20261209-015','supplement_type','"multivitamin"'::jsonb),
    ('SIM-PHARM-20261209-017','supplement_type','"omega_oil"'::jsonb),
    ('SIM-PHARM-20261209-019','supplement_type','"single_vitamin"'::jsonb),
    ('SIM-PHARM-20261209-018','supplement_form','"chewable_tablet"'::jsonb),
    ('SIM-PHARM-20261209-016','supplement_form','"softgel"'::jsonb),
    ('SIM-PHARM-20261209-015','supplement_form','"softgel"'::jsonb),
    ('SIM-PHARM-20261209-017','supplement_form','"softgel"'::jsonb),
    ('SIM-PHARM-20261209-019','supplement_form','"tablet"'::jsonb),
    ('SIM-PHARM-20261209-018','servings_per_pack','60'::jsonb),
    ('SIM-PHARM-20261209-016','servings_per_pack','300'::jsonb),
    ('SIM-PHARM-20261209-015','servings_per_pack','30'::jsonb),
    ('SIM-PHARM-20261209-017','servings_per_pack','300'::jsonb),
    ('SIM-PHARM-20261209-019','servings_per_pack','100'::jsonb),
    ('SIM-PHARM-20261209-018','serving_size','"1–2 chewable tablets daily with a meal, as directed on the label."'::jsonb),
    ('SIM-PHARM-20261209-016','serving_size','"1 softgel, 3 times daily with a meal, as directed on the label."'::jsonb),
    ('SIM-PHARM-20261209-015','serving_size','"1 softgel daily after breakfast, as directed on the label."'::jsonb),
    ('SIM-PHARM-20261209-017','serving_size','"1–2 softgels daily with a meal, as directed on the label."'::jsonb),
    ('SIM-PHARM-20261209-019','serving_size','"1 tablet daily for adults and children over 10, as directed on the label."'::jsonb),
    ('SIM-PHARM-20261209-018','nutrient_profile','"Calcium, magnesium, vitamin D, zinc, copper, manganese and boron."'::jsonb),
    ('SIM-PHARM-20261209-016','nutrient_profile','"1000 mg flaxseed oil softgel; omega-3, omega-6 and omega-9 fatty acids."'::jsonb),
    ('SIM-PHARM-20261209-015','nutrient_profile','"Panax ginseng, vitamins A, B1, B2, B6, B12, C, D3 and E, biotin, nicotinamide, folic acid, iron, calcium, copper, manganese, zinc, selenium, lecithin and magnesium."'::jsonb),
    ('SIM-PHARM-20261209-017','nutrient_profile','"1000 mg cold-pressed salmon oil softgel; omega-3 fatty acids."'::jsonb),
    ('SIM-PHARM-20261209-019','nutrient_profile','"500 mg vitamin C per tablet."'::jsonb),
    ('SIM-PHARM-20261209-016','allergen_information','"Softgel contains gelatin."'::jsonb),
    ('SIM-PHARM-20261209-017','allergen_information','"Softgel contains gelatin."'::jsonb),
    ('SIM-PHARM-20261209-015','allergen_information','"Softgel capsule. Check the current pack for full excipients and allergen information."'::jsonb),
    ('SIM-PHARM-20261209-018','warnings','"Patients with kidney disease, arrhythmic heart disease or sarcoidosis should consult a healthcare practitioner before use. Do not exceed the recommended dosage. Supplements are not a substitute for a balanced diet."'::jsonb),
    ('SIM-PHARM-20261209-016','warnings','"If taking medication or diagnosed with a condition, consult a healthcare practitioner before use. Discontinue if adverse reactions occur. Keep out of reach of children."'::jsonb),
    ('SIM-PHARM-20261209-015','warnings','"Vitamin A content is high. Avoid combining with other vitamin A supplements. Safety in pregnancy and lactation has not been established. Consult a healthcare practitioner before use."'::jsonb),
    ('SIM-PHARM-20261209-017','warnings','"If taking medication or diagnosed with a condition, consult a healthcare practitioner before use. Discontinue if adverse reactions occur. Keep out of reach of children."'::jsonb),
    ('SIM-PHARM-20261209-019','warnings','"Large doses may cause diarrhoea and other gastrointestinal disturbances. Consult a healthcare practitioner if pregnant, breastfeeding, taking medication or managing a medical condition."'::jsonb)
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
