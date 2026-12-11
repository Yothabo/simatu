BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('nasal_delivery','Nasal delivery format','select',NULL::text,'{"options":["metered_spray","drop_spray","surfactant_metered_spray","other"],"audience":"public"}'::jsonb,false,260)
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
SELECT c.id,s.id,d.id,FALSE,FALSE,FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='cold-flu-allergy'
JOIN public.product_attribute_definitions d
  ON d.scope='system' AND d.attribute_key='nasal_delivery'
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description,package_size,nasal_delivery) AS (
  VALUES
    ('SIM-PHARM-20261209-008',
     'Salex Metered Saline Spray is a fine-mist nasal moisturiser for everyday nasal hygiene. The manufacturer describes it as a buffered, isotonic 0.72% saline solution designed to moisturise the nasal passages. It is non-addictive and intended for regular nasal hygiene. This listing is for the 30 ml metered-spray bottle.',
     '30 ml','metered_spray'),
    ('SIM-PHARM-20261209-011',
     'Salex Paediatric Metered Saline Spray is a fine-mist nasal moisturiser designed for babies and children. The manufacturer describes it as a buffered, isotonic 0.72% saline solution for everyday nasal hygiene. Use the age-appropriate directions on the packaging or as advised by a healthcare professional. This listing is for the 30 ml paediatric spray.',
     '30 ml','metered_spray'),
    ('SIM-PHARM-20261209-009',
     'Salex Saline DropSpray is a buffered, isotonic saline solution for everyday nasal hygiene for adults, children and infants. Its bottle can be used upright as a spray or inverted to dispense drops. The manufacturer states that the solution contains 0.72% saline. Follow the age-appropriate directions on the packaging and do not share the bottle.',
     '30 ml','drop_spray'),
    ('SIM-PHARM-20261209-010',
     'Salex SF Metered Spray is a buffered, isotonic 0.72% saline nasal spray with an added surfactant blend. The manufacturer describes it as a fine-mist nasal moisturiser for everyday nasal hygiene. Follow the age-appropriate directions and precautions on the product packaging. This listing is for the 30 ml metered-spray bottle.',
     '30 ml','surfactant_metered_spray'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-11','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size,nasal_delivery) AS (
  VALUES
    ('SIM-PHARM-20261209-008','30 ml','metered_spray'),
    ('SIM-PHARM-20261209-011','30 ml','metered_spray'),
    ('SIM-PHARM-20261209-009','30 ml','drop_spray'),
    ('SIM-PHARM-20261209-010','30 ml','surfactant_metered_spray'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-05','1 unit',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-04','1 unit',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-02','1 unit',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-08','10 packs',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-11','1 unit',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-07','1 pack',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-03','1 unit',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-09','6 packs',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-06','1 unit',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-01','1 kit',NULL::text),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-10','20 covers',NULL::text)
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
    ('SIM-PHARM-20261209-008','30 ml'),
    ('SIM-PHARM-20261209-011','30 ml'),
    ('SIM-PHARM-20261209-009','30 ml'),
    ('SIM-PHARM-20261209-010','30 ml'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-05','1 unit'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-04','1 unit'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-02','1 unit'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-08','10 packs'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-11','1 unit'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-07','1 pack'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-03','1 unit'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-09','6 packs'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-06','1 unit'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-01','1 kit'),
    ('SIM-PHARM-BETA-COLD-FLU-ALLERGY-10','20 covers')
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
    ('SIM-PHARM-20261209-008','dosage_form','"spray"'::jsonb),
    ('SIM-PHARM-20261209-011','dosage_form','"spray"'::jsonb),
    ('SIM-PHARM-20261209-009','dosage_form','"spray"'::jsonb),
    ('SIM-PHARM-20261209-010','dosage_form','"spray"'::jsonb),
    ('SIM-PHARM-20261209-008','nasal_delivery','"metered_spray"'::jsonb),
    ('SIM-PHARM-20261209-011','nasal_delivery','"metered_spray"'::jsonb),
    ('SIM-PHARM-20261209-009','nasal_delivery','"drop_spray"'::jsonb),
    ('SIM-PHARM-20261209-010','nasal_delivery','"surfactant_metered_spray"'::jsonb),
    ('SIM-PHARM-20261209-008','strength','"0.72% buffered isotonic saline"'::jsonb),
    ('SIM-PHARM-20261209-011','strength','"0.72% buffered isotonic saline"'::jsonb),
    ('SIM-PHARM-20261209-009','strength','"0.72% buffered isotonic saline"'::jsonb),
    ('SIM-PHARM-20261209-010','strength','"0.72% buffered isotonic saline with surfactant"'::jsonb),
    ('SIM-PHARM-20261209-008','active_ingredients','["Saline (sodium chloride)"]'::jsonb),
    ('SIM-PHARM-20261209-011','active_ingredients','["Saline (sodium chloride)"]'::jsonb),
    ('SIM-PHARM-20261209-009','active_ingredients','["Saline (sodium chloride)"]'::jsonb),
    ('SIM-PHARM-20261209-010','active_ingredients','["Saline (sodium chloride)"]'::jsonb),
    ('SIM-PHARM-20261209-008','route_of_administration','"nasal"'::jsonb),
    ('SIM-PHARM-20261209-011','route_of_administration','"nasal"'::jsonb),
    ('SIM-PHARM-20261209-009','route_of_administration','"nasal"'::jsonb),
    ('SIM-PHARM-20261209-010','route_of_administration','"nasal"'::jsonb),
    ('SIM-PHARM-20261209-008','intended_use','"Everyday nasal hygiene and nasal moisturising."'::jsonb),
    ('SIM-PHARM-20261209-011','intended_use','"Everyday nasal hygiene and nasal moisturising for babies and children."'::jsonb),
    ('SIM-PHARM-20261209-009','intended_use','"Everyday nasal hygiene for adults, children and infants; bottle can dispense drops or spray."'::jsonb),
    ('SIM-PHARM-20261209-010','intended_use','"Everyday nasal hygiene using buffered saline with a surfactant blend."'::jsonb),
    ('SIM-PHARM-20261209-008','age_suitability','"From 12 years; refer to pack for full age-specific directions."'::jsonb),
    ('SIM-PHARM-20261209-011','age_suitability','"Babies and children; follow the age-specific directions on the pack."'::jsonb),
    ('SIM-PHARM-20261209-009','age_suitability','"Adults, children and infants; follow age-specific directions."'::jsonb),
    ('SIM-PHARM-20261209-010','age_suitability','"From 12 years; refer to pack for full age-specific directions."'::jsonb),
    ('SIM-PHARM-20261209-008','warnings','"Non-sterile. Not for sterile use or immunocompromised patients. Do not share the bottle."'::jsonb),
    ('SIM-PHARM-20261209-011','warnings','"Non-sterile. Not for sterile use or immunocompromised patients. Do not share the bottle."'::jsonb),
    ('SIM-PHARM-20261209-009','warnings','"Do not share the bottle; use by more than one person may spread infection. Non-sterile."'::jsonb),
    ('SIM-PHARM-20261209-010','warnings','"Non-sterile. Not for sterile use or immunocompromised patients. Do not share the bottle."'::jsonb)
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
