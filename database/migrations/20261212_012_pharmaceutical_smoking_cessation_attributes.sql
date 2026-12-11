BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('nicotine_flavour','Nicotine gum flavour','text',NULL::text,'{"maxLength":120,"audience":"public"}'::jsonb,false,520)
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
       d.attribute_key='nicotine_flavour',
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='smoking-cessation'
JOIN public.product_attribute_definitions d
  ON d.scope='system' AND d.attribute_key IN ('nicotine_flavour','pack_count','dosage_form')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-043',
     'Nicorette Freshmint 2 mg Nicotine Gum is a 30-piece pack of sugar-free coated chewing gum. Each piece contains nicotine equivalent to 2 mg. The SAHPRA-approved patient leaflet describes Nicorette gum as a temporary aid for adults seeking to stop smoking as part of a behavioural modification programme under professional supervision. Read the package insert and consult a pharmacist before use.'),
    ('SIM-PHARM-20261209-042',
     'Nicorette Icy White 2 mg Nicotine Gum is a 30-piece pack of sugar-free, double-coated gum with a peppermint-style flavour. Each piece contains nicotine equivalent to 2 mg. The SAHPRA-approved patient leaflet describes Nicorette gum as a temporary aid for adults seeking to stop smoking as part of a behavioural modification programme under professional supervision. Read the package insert and consult a pharmacist before use.'),
    ('SIM-PHARM-20261209-044',
     'Nicorette Icy White 4 mg Nicotine Gum is a 30-piece pack of sugar-free, double-coated gum with a peppermint-style flavour. Each piece contains nicotine equivalent to 4 mg. The SAHPRA-approved patient leaflet describes Nicorette gum as a temporary aid for adults seeking to stop smoking as part of a behavioural modification programme under professional supervision. Read the package insert and consult a pharmacist before use.'),
    ('SIM-PHARM-INVOICE-11273301',
     'This supplier record is undergoing product-identity and regulatory verification. The product name, active ingredient, nicotine strength and pack configuration have not yet been confirmed. It is not available for customer purchase until an administrator completes the review.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; health benefits and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; contents and behaviour-change claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; resistance levels and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; timing features and specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; contents and wellbeing claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; journal contents and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; sleep or health benefits have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and stress-relief claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-11','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; planner contents and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,
    marketplace_visible=CASE WHEN p.sku='SIM-PHARM-INVOICE-11273301' THEN FALSE ELSE p.marketplace_visible END,
    updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-043','30 pieces'),
    ('SIM-PHARM-20261209-042','30 pieces'),
    ('SIM-PHARM-20261209-044','30 pieces'),
    ('SIM-PHARM-INVOICE-11273301','1 pack'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-04','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-02','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-10','1 pack'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-07','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-09','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-05','1 pack'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-01','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-06','500 ml'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-08','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-03','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-11','1 unit')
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
    ('SIM-PHARM-20261209-043','30 pieces'),
    ('SIM-PHARM-20261209-042','30 pieces'),
    ('SIM-PHARM-20261209-044','30 pieces'),
    ('SIM-PHARM-INVOICE-11273301','1 pack'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-04','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-02','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-10','1 pack'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-07','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-09','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-05','1 pack'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-01','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-06','500 ml'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-08','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-03','1 unit'),
    ('SIM-PHARM-BETA-SMOKING-CESSATION-11','1 unit')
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
    ('SIM-PHARM-20261209-043','dosage_form','"gum"'::jsonb),
    ('SIM-PHARM-20261209-042','dosage_form','"gum"'::jsonb),
    ('SIM-PHARM-20261209-044','dosage_form','"gum"'::jsonb),
    ('SIM-PHARM-20261209-043','nicotine_flavour','"Freshmint"'::jsonb),
    ('SIM-PHARM-20261209-042','nicotine_flavour','"Icy White (peppermint / winterfresh)"'::jsonb),
    ('SIM-PHARM-20261209-044','nicotine_flavour','"Icy White (peppermint / winterfresh)"'::jsonb),
    ('SIM-PHARM-20261209-043','pack_count','30'::jsonb),
    ('SIM-PHARM-20261209-042','pack_count','30'::jsonb),
    ('SIM-PHARM-20261209-044','pack_count','30'::jsonb),
    ('SIM-PHARM-20261209-043','active_ingredients','["Nicotine"]'::jsonb),
    ('SIM-PHARM-20261209-042','active_ingredients','["Nicotine"]'::jsonb),
    ('SIM-PHARM-20261209-044','active_ingredients','["Nicotine"]'::jsonb),
    ('SIM-PHARM-20261209-043','strength','"2 mg nicotine per piece"'::jsonb),
    ('SIM-PHARM-20261209-042','strength','"2 mg nicotine per piece"'::jsonb),
    ('SIM-PHARM-20261209-044','strength','"4 mg nicotine per piece"'::jsonb),
    ('SIM-PHARM-20261209-043','medicine_schedule','"schedule_0"'::jsonb),
    ('SIM-PHARM-20261209-042','medicine_schedule','"schedule_0"'::jsonb),
    ('SIM-PHARM-20261209-044','medicine_schedule','"schedule_0"'::jsonb),
    ('SIM-PHARM-20261209-043','prescription_required','false'::jsonb),
    ('SIM-PHARM-20261209-042','prescription_required','false'::jsonb),
    ('SIM-PHARM-20261209-044','prescription_required','false'::jsonb),
    ('SIM-PHARM-20261209-043','product_type','"medicine"'::jsonb),
    ('SIM-PHARM-20261209-042','product_type','"medicine"'::jsonb),
    ('SIM-PHARM-20261209-044','product_type','"medicine"'::jsonb),
    ('SIM-PHARM-20261209-043','route_of_administration','"oral"'::jsonb),
    ('SIM-PHARM-20261209-042','route_of_administration','"oral"'::jsonb),
    ('SIM-PHARM-20261209-044','route_of_administration','"oral"'::jsonb),
    ('SIM-PHARM-20261209-043','minimum_purchase_age','18'::jsonb),
    ('SIM-PHARM-20261209-042','minimum_purchase_age','18'::jsonb),
    ('SIM-PHARM-20261209-044','minimum_purchase_age','18'::jsonb),
    ('SIM-PHARM-20261209-043','age_suitability','"Adults only."'::jsonb),
    ('SIM-PHARM-20261209-042','age_suitability','"Adults only."'::jsonb),
    ('SIM-PHARM-20261209-044','age_suitability','"Adults only."'::jsonb),
    ('SIM-PHARM-20261209-043','directions_for_use','"Chew slowly using the chew-and-rest technique described in the patient information leaflet. Do not chew continuously like ordinary gum."'::jsonb),
    ('SIM-PHARM-20261209-042','directions_for_use','"Chew slowly using the chew-and-rest technique described in the patient information leaflet. Do not chew continuously like ordinary gum."'::jsonb),
    ('SIM-PHARM-20261209-044','directions_for_use','"Chew slowly using the chew-and-rest technique described in the patient information leaflet. Do not chew continuously like ordinary gum."'::jsonb),
    ('SIM-PHARM-20261209-043','warnings','"Adults only. Do not exceed 15 pieces in 24 hours. Keep out of reach of children. Follow the approved patient information leaflet and seek professional advice before use."'::jsonb),
    ('SIM-PHARM-20261209-042','warnings','"Adults only. Do not exceed 15 pieces in 24 hours. Keep out of reach of children. Follow the approved patient information leaflet and seek professional advice before use."'::jsonb),
    ('SIM-PHARM-20261209-044','warnings','"Adults only. Do not exceed 15 pieces in 24 hours. Keep out of reach of children. Follow the approved patient information leaflet and seek professional advice before use."'::jsonb),
    ('SIM-PHARM-20261209-043','regulatory_registration','"A40/34/0520"'::jsonb),
    ('SIM-PHARM-20261209-042','regulatory_registration','"A46/34/0164"'::jsonb),
    ('SIM-PHARM-20261209-044','regulatory_registration','"A46/34/0165"'::jsonb),
    ('SIM-PHARM-20261209-043','patient_leaflet_url','"https://pi-pil-repository.sahpra.org.za/wp-content/uploads/2024/03/pil-clean_02-March-2024.pdf"'::jsonb),
    ('SIM-PHARM-20261209-042','patient_leaflet_url','"https://pi-pil-repository.sahpra.org.za/wp-content/uploads/2024/03/pil-clean_02-March-2024.pdf"'::jsonb),
    ('SIM-PHARM-20261209-044','patient_leaflet_url','"https://pi-pil-repository.sahpra.org.za/wp-content/uploads/2024/03/pil-clean_02-March-2024.pdf"'::jsonb)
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
