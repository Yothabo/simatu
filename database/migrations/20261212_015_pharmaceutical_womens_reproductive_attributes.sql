BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('reproductive_product_type','Women’s health product type','select',NULL::text,'{"options":["pregnancy_test","intimate_lubricant","maternity_care","menstrual_care","other"],"audience":"public"}'::jsonb,false,590),
    ('test_format','Pregnancy test format','select',NULL,'{"options":["midstream","cassette","dip_strip","not_applicable"],"audience":"public"}'::jsonb,false,600),
    ('hcg_sensitivity','Pregnancy test sensitivity','text',NULL,'{"maxLength":240,"audience":"public"}'::jsonb,false,610),
    ('test_result_time','Test result time','text',NULL,'{"maxLength":120,"audience":"public"}'::jsonb,false,620),
    ('lubricant_flavour','Lubricant flavour','text',NULL,'{"maxLength":120,"audience":"public"}'::jsonb,false,630),
    ('lubricant_compatibility','Lubricant compatibility','text',NULL,'{"maxLength":500,"audience":"public"}'::jsonb,false,640)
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
       d.attribute_key='reproductive_product_type',
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='womens-reproductive-health'
JOIN public.product_attribute_definitions d
  ON d.scope='system'
 AND d.attribute_key IN ('reproductive_product_type','test_format','hcg_sensitivity',
                         'test_result_time','lubricant_flavour','lubricant_compatibility',
                         'single_use','device_type','dosage_form')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-037',
     'Clicks Early Detection Pregnancy Test is a single-use urine test designed to detect human chorionic gonadotropin (hCG). Clicks states that it can be used up to five days before the expected period and gives a result in approximately three minutes when used as directed. An early negative result may need repeating when the period is due. Follow the instructions in the pack carefully.'),
    ('SIM-PHARM-20261209-036',
     'Clicks Home Pregnancy Test is a single-use midstream urine test that detects human chorionic gonadotropin (hCG) at 20 mIU/ml or higher. The product information describes a one-step immunoassay and a result window that should be read after five minutes and before 15 minutes. Follow the instructions in the pack; a single result should not replace clinical assessment.'),
    ('SIM-PHARM-20261209-038',
     'Clicks Intimate Taste Lubricant is a 100 ml cherry-flavoured personal lubricant. The product information describes a smooth, silky formula for intimate use and states that it can be used with condoms and personal devices. It is not a contraceptive and is not a substitute for medical treatment. Discontinue use if irritation or an adverse reaction occurs.'),
    ('SIM-PHARM-20261209-035',
     'Clicks Pregnancy Cassette Test is a single-use urine test designed to detect human chorionic gonadotropin (hCG). The cassette format uses a urine sample and a control indicator. Follow the supplied instructions for sample collection, timing and result interpretation. If the result is unclear or symptoms persist, seek advice from a healthcare professional.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; absorbency, materials and skin-suitability claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-11','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; test sensitivity and diagnostic performance have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; temperature range, materials and use instructions have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; formulation, pH and skin-suitability claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; absorbency, materials and product suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and storage suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; heating range, materials and safe-use instructions have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; material, sizing and safe-use instructions have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; material, absorbency and care instructions have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; fabric composition, absorbency and sizing have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; absorbency, materials and skin-suitability claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-037','1 unit'),
    ('SIM-PHARM-20261209-036','1 unit'),
    ('SIM-PHARM-20261209-038','100 ml'),
    ('SIM-PHARM-20261209-035','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-05','30 pieces'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-11','1 pack'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-10','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-08','200 ml'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-06','10 pieces'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-09','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-03','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-02','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-07','6 pieces'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-04','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-01','10 pieces')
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
    ('SIM-PHARM-20261209-037','1 unit'),
    ('SIM-PHARM-20261209-036','1 unit'),
    ('SIM-PHARM-20261209-038','100 ml'),
    ('SIM-PHARM-20261209-035','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-05','30 pieces'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-11','1 pack'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-10','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-08','200 ml'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-06','10 pieces'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-09','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-03','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-02','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-07','6 pieces'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-04','1 unit'),
    ('SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-01','10 pieces')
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
    ('SIM-PHARM-20261209-037','reproductive_product_type','"pregnancy_test"'::jsonb),
    ('SIM-PHARM-20261209-036','reproductive_product_type','"pregnancy_test"'::jsonb),
    ('SIM-PHARM-20261209-035','reproductive_product_type','"pregnancy_test"'::jsonb),
    ('SIM-PHARM-20261209-038','reproductive_product_type','"intimate_lubricant"'::jsonb),
    ('SIM-PHARM-20261209-037','test_format','"midstream"'::jsonb),
    ('SIM-PHARM-20261209-036','test_format','"midstream"'::jsonb),
    ('SIM-PHARM-20261209-035','test_format','"cassette"'::jsonb),
    ('SIM-PHARM-20261209-037','test_result_time','"Approximately 3 minutes."'::jsonb),
    ('SIM-PHARM-20261209-036','test_result_time','"Read at 5 minutes and before 15 minutes."'::jsonb),
    ('SIM-PHARM-20261209-036','hcg_sensitivity','"20 mIU/ml."'::jsonb),
    ('SIM-PHARM-20261209-038','lubricant_flavour','"Luscious cherry."'::jsonb),
    ('SIM-PHARM-20261209-038','lubricant_compatibility','"Product information states compatibility with condoms and personal devices. Not a contraceptive."'::jsonb),
    ('SIM-PHARM-20261209-037','single_use','true'::jsonb),
    ('SIM-PHARM-20261209-036','single_use','true'::jsonb),
    ('SIM-PHARM-20261209-035','single_use','true'::jsonb),
    ('SIM-PHARM-20261209-037','directions_for_use','"Use the first urine of the day when testing before the expected period. Follow the instructions in the package for sample collection and result timing."'::jsonb),
    ('SIM-PHARM-20261209-036','directions_for_use','"Hold the absorbent tip in the urine stream for the time specified in the leaflet. Read the result after 5 minutes and before 15 minutes."'::jsonb),
    ('SIM-PHARM-20261209-035','directions_for_use','"Use the supplied urine sample and cassette procedure. Follow the package insert for sample volume, timing and result interpretation."'::jsonb),
    ('SIM-PHARM-20261209-038','directions_for_use','"Apply liberally and reapply as needed, following the product label."'::jsonb),
    ('SIM-PHARM-20261209-037','warnings','"An early negative result may need repeating when the period is due. Keep out of reach of children and follow the package insert."'::jsonb),
    ('SIM-PHARM-20261209-036','warnings','"A single test result should not be used as the sole basis for a diagnosis. Follow the package insert and seek clinical advice if the result is unclear."'::jsonb),
    ('SIM-PHARM-20261209-035','warnings','"A single test result should not be used as the sole basis for a diagnosis. Follow the package insert and seek clinical advice if the result is unclear."'::jsonb),
    ('SIM-PHARM-20261209-038','warnings','"Not a contraceptive and not a substitute for medical treatment. Discontinue if an adverse reaction occurs. May impede sperm movement; seek professional advice if concerned."'::jsonb)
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
