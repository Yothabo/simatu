BEGIN;

-- Extend the governed skincare vocabulary without replacing existing choices.
UPDATE public.product_attribute_definitions AS d
SET validation=jsonb_set(
      COALESCE(d.validation,'{}'::jsonb),'{options}',
      (SELECT to_jsonb(array_agg(DISTINCT option_value ORDER BY option_value))
       FROM (
         SELECT jsonb_array_elements_text(COALESCE(d.validation->'options','[]'::jsonb)) AS option_value
         UNION SELECT 'oil'
       ) options),TRUE),
    updated_at=NOW()
WHERE d.scope='system' AND d.attribute_key IN ('dosage_form','skin_formulation');

UPDATE public.product_attribute_definitions AS d
SET validation=jsonb_set(
      COALESCE(d.validation,'{}'::jsonb),'{options}',
      (SELECT to_jsonb(array_agg(DISTINCT option_value ORDER BY option_value))
       FROM (
         SELECT jsonb_array_elements_text(COALESCE(d.validation->'options','[]'::jsonb)) AS option_value
         UNION SELECT 'scars'
         UNION SELECT 'stretch_marks'
         UNION SELECT 'dehydration'
       ) options),TRUE),
    updated_at=NOW()
WHERE d.scope='system' AND d.attribute_key='skin_concerns';

WITH product_content(sku,public_description,package_size,dosage_form,skin_formulation,spf) AS (
  VALUES
    ('SIM-PHARM-INVOICE-FR54',
     'Bio-Oil Skincare Oil is a specialist skincare oil formulated to help improve the appearance of skin marks, uneven skin tone and dehydrated skin. The manufacturer also describes its use in maternity skincare and for the appearance of ageing skin. This listing is for the 25 ml pack.',
     '25 ml','oil','oil',NULL::numeric),
    ('SIM-PHARM-INVOICE-BI030B',
     'Bio-Oil Skincare Oil is a specialist skincare oil formulated to help improve the appearance of skin marks, uneven skin tone and dehydrated skin. The manufacturer also describes its use in maternity skincare and for the appearance of ageing skin. This listing is for the 60 ml pack.',
     '60 ml','oil','oil',NULL::numeric),
    ('SIM-PHARM-20261209-001',
     'Epi-max Baby & Junior SPF 50 Sunscreen Lotion is a water-resistant, broad-spectrum sunscreen for young and sensitive skin. It is described as providing UVA and UVB protection and is formulated with vitamin E, allantoin, aloe vera and bisabolol. The formula is fragrance- and colourant-free. Apply generously before sun exposure and reapply regularly. Avoid contact with eyes; for external use only.',
     '200 ml','lotion','sunscreen',50),
    ('SIM-PHARM-20261209-003',
     'Himalaya Baby Cream is a moisturising cream for delicate baby skin. The manufacturer highlights olive oil, country mallow and licorice in its formula and describes the cream as helping protect, condition and retain the skin’s natural moisture. Apply after bathing to delicate areas such as the face, knees and elbows, avoiding the eye area. This listing is for the 100 ml pack.',
     '100 ml','cream','cream',NULL::numeric),
    ('SIM-PHARM-20261209-002',
     'Himalaya Nourishing Baby Oil is a daily body oil formulated to help delicate baby skin retain moisture. The manufacturer describes a formula featuring winter cherry and olive oil and recommends storing the product in a cool, dry place away from direct sunlight. This listing is for the 200 ml pack.',
     '200 ml','oil','oil',NULL::numeric),
    ('SIM-PHARM-INVOICE-OXY02',
     'OXY Pro 10% Niacinamide Serum is a facial serum supplied in a 15 ml pack. Product information describes it as supporting skin texture and the skin barrier while helping maintain moisture. Apply a few drops to clean, dry skin and massage until absorbed. Store below 25°C, away from direct sunlight. For external use only; avoid contact with eyes and discontinue use if irritation or rash occurs.',
     '15 ml','serum','serum',NULL::numeric),
    ('SIM-PHARM-INVOICE-9465200',
     'OXY 5 Lotion is a topical benzoyl peroxide lotion supplied in a 25 g tube. The approved patient information leaflet contains the active-ingredient details, staged application directions and important precautions. Read the leaflet and packaging carefully before use; ask a pharmacist or healthcare professional if you are unsure.',
     '25 g','lotion','lotion',NULL::numeric),
    ('SIM-PHARM-INVOICE-1000002',
     'OXY Pro 10% Vitamin C Serum is a facial serum supplied in a 15 ml pack. Check the product packaging for the complete ingredient list, directions for use and warnings before applying.',
     '15 ml','serum','serum',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-06',
     'Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, product claims, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.',
     '200 ml','cream','cream',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-02',
     'Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, product claims, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.',
     '400 ml','lotion','lotion',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-01',
     'Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, product claims, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.',
     '150 ml','other','cleanser',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-04',
     'Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, product claims, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.',
     '50 ml','cream','cream',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-05',
     'Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, product claims, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.',
     '200 ml','other','cleanser',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-03',
     'Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ingredients, product claims, suitability and regulatory status have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.',
     '500 ml','other','other',NULL::numeric)
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-INVOICE-FR54','25 ml'),
    ('SIM-PHARM-INVOICE-BI030B','60 ml'),
    ('SIM-PHARM-20261209-001','200 ml'),
    ('SIM-PHARM-20261209-003','100 ml'),
    ('SIM-PHARM-20261209-002','200 ml'),
    ('SIM-PHARM-INVOICE-OXY02','15 ml'),
    ('SIM-PHARM-INVOICE-9465200','25 g'),
    ('SIM-PHARM-INVOICE-1000002','15 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-06','200 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-02','400 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-01','150 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-04','50 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-05','200 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-03','500 ml')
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
    ('SIM-PHARM-INVOICE-FR54','25 ml'),
    ('SIM-PHARM-INVOICE-BI030B','60 ml'),
    ('SIM-PHARM-20261209-001','200 ml'),
    ('SIM-PHARM-20261209-003','100 ml'),
    ('SIM-PHARM-20261209-002','200 ml'),
    ('SIM-PHARM-INVOICE-OXY02','15 ml'),
    ('SIM-PHARM-INVOICE-9465200','25 g'),
    ('SIM-PHARM-INVOICE-1000002','15 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-06','200 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-02','400 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-01','150 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-04','50 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-05','200 ml'),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-03','500 ml')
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

WITH product_content(sku,dosage_form,skin_formulation,spf) AS (
  VALUES
    ('SIM-PHARM-INVOICE-FR54','oil','oil',NULL::numeric),
    ('SIM-PHARM-INVOICE-BI030B','oil','oil',NULL::numeric),
    ('SIM-PHARM-20261209-001','lotion','sunscreen',50),
    ('SIM-PHARM-20261209-003','cream','cream',NULL::numeric),
    ('SIM-PHARM-20261209-002','oil','oil',NULL::numeric),
    ('SIM-PHARM-INVOICE-OXY02','serum','serum',NULL::numeric),
    ('SIM-PHARM-INVOICE-9465200','lotion','lotion',NULL::numeric),
    ('SIM-PHARM-INVOICE-1000002','serum','serum',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-06','cream','cream',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-02','lotion','lotion',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-01','other','cleanser',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-04','cream','cream',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-05','other','cleanser',NULL::numeric),
    ('SIM-PHARM-BETA-SKIN-CARE-DERMATOLOGY-03','other','other',NULL::numeric)
), attribute_values AS (
  SELECT sku,'dosage_form'::text AS attribute_key,to_jsonb(dosage_form) AS value FROM product_content
  UNION ALL SELECT sku,'skin_formulation',to_jsonb(skin_formulation) FROM product_content
  UNION ALL SELECT sku,'sun_protection_factor',to_jsonb(spf) FROM product_content WHERE spf IS NOT NULL
)
INSERT INTO public.marketplace_product_attribute_values
  (marketplace_product_id,definition_id,value)
SELECT p.id,d.id,a.value
FROM attribute_values a
JOIN public.marketplace_products p ON p.sku=a.sku AND p.is_test_data IS TRUE
JOIN public.product_attribute_definitions d ON d.scope='system' AND d.attribute_key=a.attribute_key
ON CONFLICT (marketplace_product_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

-- Store evidence-pending ingredients, intended use, directions and warnings
-- for administrators. The API keeps verifiedOnly values out of public output.
WITH attribute_values(sku,attribute_key,value) AS (
  VALUES
    ('SIM-PHARM-INVOICE-FR54','intended_use','"Helps improve the appearance of skin marks, uneven skin tone and dehydrated skin."'::jsonb),
    ('SIM-PHARM-INVOICE-BI030B','intended_use','"Helps improve the appearance of skin marks, uneven skin tone and dehydrated skin."'::jsonb),
    ('SIM-PHARM-20261209-001','active_ingredients','["Vitamin E","Allantoin","Aloe Vera","Bisabolol"]'::jsonb),
    ('SIM-PHARM-20261209-001','warnings','"For external use only. Avoid contact with eyes. Keep out of reach of children."'::jsonb),
    ('SIM-PHARM-20261209-001','directions_for_use','"Apply generously before sun exposure and reapply regularly."'::jsonb),
    ('SIM-PHARM-20261209-003','active_ingredients','["Olive Oil","Country Mallow","Licorice"]'::jsonb),
    ('SIM-PHARM-20261209-003','directions_for_use','"After bathing, apply to delicate areas such as the face, knees and elbows. Avoid the eye area."'::jsonb),
    ('SIM-PHARM-20261209-002','active_ingredients','["Winter Cherry","Olive Oil"]'::jsonb),
    ('SIM-PHARM-INVOICE-OXY02','active_ingredients','["Niacinamide"]'::jsonb),
    ('SIM-PHARM-INVOICE-OXY02','concentration','"10% niacinamide"'::jsonb),
    ('SIM-PHARM-INVOICE-9465200','active_ingredients','["Benzoyl peroxide"]'::jsonb),
    ('SIM-PHARM-INVOICE-9465200','strength','"5 g/100 g (5% m/m) benzoyl peroxide"'::jsonb),
    ('SIM-PHARM-INVOICE-9465200','medicine_schedule','"schedule_0"'::jsonb),
    ('SIM-PHARM-INVOICE-9465200','prescription_required','false'::jsonb),
    ('SIM-PHARM-INVOICE-9465200','regulatory_registration','"N/13.12/104"'::jsonb),
    ('SIM-PHARM-INVOICE-9465200','intended_use','"Treatment of moderate acne vulgaris (pimples and blackheads), according to the approved patient information leaflet."'::jsonb),
    ('SIM-PHARM-INVOICE-9465200','directions_for_use','"Follow the staged application instructions in the approved patient information leaflet. Do not exceed the directions supplied with the medicine."'::jsonb),
    ('SIM-PHARM-INVOICE-9465200','warnings','"For external use only. Avoid contact with eyes, lips and mouth. Benzoyl peroxide may bleach clothing and hair. Follow the patient information leaflet and seek advice if irritation is severe."'::jsonb),
    ('SIM-PHARM-INVOICE-1000002','active_ingredients','["Vitamin C"]'::jsonb),
    ('SIM-PHARM-INVOICE-1000002','concentration','"10% vitamin C"'::jsonb)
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
