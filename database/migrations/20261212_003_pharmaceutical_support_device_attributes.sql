BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('support_area','Support area','select',NULL::text,'{"options":["ankle","knee","wrist","finger","neck","shoulder","general","other"],"audience":"public"}'::jsonb,false,200),
    ('support_size','Support size','select',NULL,'{"options":["small","medium","large","one_size","not_applicable"],"audience":"public"}'::jsonb,false,210),
    ('material','Material','text',NULL,'{"maxLength":240,"audience":"public"}'::jsonb,false,220),
    ('fit_measurements','Fit measurements','text',NULL,'{"maxLength":1000,"audience":"public","verifiedOnly":true}'::jsonb,false,230),
    ('care_instructions','Care instructions','text',NULL,'{"maxLength":1000,"audience":"public","verifiedOnly":true}'::jsonb,false,240),
    ('device_indications','Product indications','text',NULL,'{"maxLength":1500,"audience":"public","verifiedOnly":true}'::jsonb,false,250)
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
       d.attribute_key IN ('support_area','support_size'),
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='pain-fever-relief'
JOIN public.product_attribute_definitions d
  ON d.scope='system'
 AND d.attribute_key IN ('support_area','support_size','material','fit_measurements','care_instructions','device_indications')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-004',
     'Clicks Neoprene Ankle Support has a contoured sleeve design intended to provide a comfortable fit while allowing mobility. Clicks lists it for mild grade 1 ankle sprains and to help control swelling and oedema. This is the Large size; the stated ankle circumference range is 36–39 cm. Pull the sleeve over the foot. Wash in lukewarm soapy water; do not machine wash or tumble dry.'),
    ('SIM-PHARM-20261209-005',
     'Clicks Neoprene Ankle Support has a contoured sleeve design intended to provide a comfortable fit while allowing mobility. Clicks lists it for mild grade 1 ankle sprains and to help control swelling and oedema. This is the Medium size; the stated ankle circumference range is 33–36 cm. Pull the sleeve over the foot. Wash in lukewarm soapy water; do not machine wash or tumble dry.'),
    ('SIM-PHARM-20261209-007',
     'Clicks Neoprene Knee Support features extra padding and a bent-knee design for support and comfort. Clicks lists it for mild grade 1 knee sprains and to help control swelling and oedema. This is the Large size. Pull the sleeve over the knee and position the pad over the kneecap. Wash in lukewarm soapy water; do not machine wash or tumble dry.'),
    ('SIM-PHARM-20261209-006',
     'Clicks Neoprene Knee Support features extra padding and a bent-knee design for support and comfort. Clicks lists it for mild grade 1 knee sprains and to help control swelling and oedema. This is the Small size. Pull the sleeve over the knee and position the pad over the kneecap. Wash in lukewarm soapy water; do not machine wash or tumble dry.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-11','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-PAIN-FEVER-RELIEF-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sizing, product claims and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM014-QA-EXAMPLE500','SIM-014 synthetic QA fixture only. This is not a real medicine and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH support_values(sku,support_area,support_size,material) AS (
  VALUES
    ('SIM-PHARM-20261209-004','ankle','large','Neoprene (polychloroprene)'),
    ('SIM-PHARM-20261209-005','ankle','medium','Neoprene (polychloroprene)'),
    ('SIM-PHARM-20261209-007','knee','large','Neoprene (polychloroprene)'),
    ('SIM-PHARM-20261209-006','knee','small','Neoprene (polychloroprene)')
), attribute_values AS (
  SELECT sku,'support_area'::text AS attribute_key,to_jsonb(support_area) AS value FROM support_values
  UNION ALL SELECT sku,'support_size',to_jsonb(support_size) FROM support_values
  UNION ALL SELECT sku,'material',to_jsonb(material) FROM support_values
)
INSERT INTO public.marketplace_product_attribute_values
  (marketplace_product_id,definition_id,value)
SELECT p.id,d.id,a.value
FROM attribute_values a
JOIN public.marketplace_products p ON p.sku=a.sku AND p.is_test_data IS TRUE
JOIN public.product_attribute_definitions d ON d.scope='system' AND d.attribute_key=a.attribute_key
ON CONFLICT (marketplace_product_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

WITH attribute_values(sku,attribute_key,value) AS (
  VALUES
    ('SIM-PHARM-20261209-004','fit_measurements','"Ankle circumference: 36–39 cm (Large)."'::jsonb),
    ('SIM-PHARM-20261209-005','fit_measurements','"Ankle circumference: 33–36 cm (Medium)."'::jsonb),
    ('SIM-PHARM-20261209-007','fit_measurements','"Large: 47–48 cm above knee, 42–43 cm at kneecap, 38–39 cm below knee."'::jsonb),
    ('SIM-PHARM-20261209-006','fit_measurements','"Small: 39–40 cm above knee, 34–35 cm at kneecap, 30–31 cm below knee."'::jsonb),
    ('SIM-PHARM-20261209-004','care_instructions','"Pull sleeve over foot. Wash in lukewarm soapy water; rinse well. Do not machine wash or tumble dry."'::jsonb),
    ('SIM-PHARM-20261209-005','care_instructions','"Pull sleeve over foot. Wash in lukewarm soapy water; rinse well. Do not machine wash or tumble dry."'::jsonb),
    ('SIM-PHARM-20261209-007','care_instructions','"Pull sleeve over knee and position pad over kneecap. Wash in lukewarm soapy water; rinse well. Do not machine wash or tumble dry."'::jsonb),
    ('SIM-PHARM-20261209-006','care_instructions','"Pull sleeve over knee and position pad over kneecap. Wash in lukewarm soapy water; rinse well. Do not machine wash or tumble dry."'::jsonb),
    ('SIM-PHARM-20261209-004','device_indications','"Clicks lists this support for mild grade 1 ankle sprains and to help control swelling and oedema."'::jsonb),
    ('SIM-PHARM-20261209-005','device_indications','"Clicks lists this support for mild grade 1 ankle sprains and to help control swelling and oedema."'::jsonb),
    ('SIM-PHARM-20261209-007','device_indications','"Clicks lists this support for mild grade 1 knee sprains and to help control swelling and oedema."'::jsonb),
    ('SIM-PHARM-20261209-006','device_indications','"Clicks lists this support for mild grade 1 knee sprains and to help control swelling and oedema."'::jsonb)
)
INSERT INTO public.marketplace_product_attribute_values
  (marketplace_product_id,definition_id,value)
SELECT p.id,d.id,a.value
FROM attribute_values a
JOIN public.marketplace_products p ON p.sku=a.sku AND p.is_test_data IS TRUE
JOIN public.product_attribute_definitions d ON d.scope='system' AND d.attribute_key=a.attribute_key
ON CONFLICT (marketplace_product_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

COMMIT;
