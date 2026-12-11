BEGIN;

-- Powder is a distinct public dosage form in the pharmaceutical catalogue.
UPDATE public.product_attribute_definitions
SET validation=jsonb_set(
      COALESCE(validation,'{}'::jsonb),'{options}',
      (SELECT to_jsonb(array_agg(DISTINCT option_value ORDER BY option_value))
       FROM (
         SELECT jsonb_array_elements_text(COALESCE(validation->'options','[]'::jsonb)) AS option_value
         UNION SELECT 'powder'
       ) options),TRUE),
    updated_at=NOW()
WHERE scope='system' AND attribute_key='dosage_form';

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-INVOICE-XP100102',
     'Anusol Ointment is a topical ointment supplied in a 25 g pack. The package insert lists bismuth subgallate, bismuth oxide and zinc oxide as its active ingredients. Review the patient information leaflet for approved use, application directions, contraindications and warnings before use.'),
    ('SIM-PHARM-INVOICE-XP100103',
     'Anusol Suppositories are rectal suppositories supplied in a 12-count pack. The patient information leaflet lists bismuth subgallate, bismuth oxide and zinc oxide as active ingredients. Review the leaflet for approved use, directions, contraindications and warnings before use.'),
    ('SIM-PHARM-20261209-013',
     'Clicks Alkaline Powder is a nutritional powder supplied in a carton of 10 sachets, each containing 7.5 g. The package insert lists mineral salts and plant-derived ingredients. Read the full patient information leaflet before use, particularly the precautions for existing health conditions and medicines.'),
    ('SIM-PHARM-20261209-012',
     'Clicks Glucose Powder is glucose monohydrate powder supplied in a 100 g pack. The product is marketed for medicinal use. Keep out of reach of children and use only as directed by a medical practitioner or pharmacist.'),
    ('SIM-PHARM-20261209-014',
     'Clicks Malt Extract with Cod Liver Oil is a butterscotch-flavoured malt extract supplied in a 500 g resealable pack. Clicks product information identifies cod-liver oil in the formula and lists vitamins A and D. Follow the product label and use only as directed by a medical practitioner or pharmacist.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications, suitability and health claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-INVOICE-XP100102','25 g'),
    ('SIM-PHARM-INVOICE-XP100103','12 suppositories'),
    ('SIM-PHARM-20261209-013','10 sachets'),
    ('SIM-PHARM-20261209-012','100 g'),
    ('SIM-PHARM-20261209-014','500 g'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-04','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-05','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-03','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-10','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-08','1 pack'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-09','1 pack'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-07','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-02','750 ml'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-06','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-01','1 unit')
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
    ('SIM-PHARM-INVOICE-XP100102','25 g'),
    ('SIM-PHARM-INVOICE-XP100103','12 suppositories'),
    ('SIM-PHARM-20261209-013','10 sachets'),
    ('SIM-PHARM-20261209-012','100 g'),
    ('SIM-PHARM-20261209-014','500 g'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-04','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-05','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-03','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-10','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-08','1 pack'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-09','1 pack'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-07','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-02','750 ml'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-06','1 unit'),
    ('SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-01','1 unit')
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
    ('SIM-PHARM-INVOICE-XP100102','dosage_form','"ointment"'::jsonb),
    ('SIM-PHARM-INVOICE-XP100103','dosage_form','"suppository"'::jsonb),
    ('SIM-PHARM-20261209-013','dosage_form','"powder"'::jsonb),
    ('SIM-PHARM-20261209-012','dosage_form','"powder"'::jsonb),
    ('SIM-PHARM-20261209-014','dosage_form','"liquid"'::jsonb),
    ('SIM-PHARM-INVOICE-XP100102','active_ingredients','["Bismuth subgallate","Bismuth oxide","Zinc oxide"]'::jsonb),
    ('SIM-PHARM-INVOICE-XP100102','strength','"Per 1 g: bismuth subgallate 22.50 mg; bismuth oxide 8.75 mg; zinc oxide 107.50 mg."'::jsonb),
    ('SIM-PHARM-INVOICE-XP100102','medicine_schedule','"schedule_0"'::jsonb),
    ('SIM-PHARM-INVOICE-XP100102','prescription_required','false'::jsonb),
    ('SIM-PHARM-INVOICE-XP100102','route_of_administration','"topical"'::jsonb),
    ('SIM-PHARM-INVOICE-XP100102','warnings','"Consult a doctor for rectal bleeding or persistent symptoms. Avoid use if hypersensitive to any ingredient. Prolonged or excessive use may cause neurotoxicity; follow the package insert."'::jsonb),
    ('SIM-PHARM-INVOICE-XP100102','directions_for_use','"Clean and dry the affected external area before application. Follow the approved package insert for full directions."'::jsonb),
    ('SIM-PHARM-INVOICE-XP100103','active_ingredients','["Bismuth subgallate","Bismuth oxide","Zinc oxide"]'::jsonb),
    ('SIM-PHARM-INVOICE-XP100103','strength','"Per suppository: bismuth subgallate 59 mg; bismuth oxide 24 mg; zinc oxide 296 mg."'::jsonb),
    ('SIM-PHARM-INVOICE-XP100103','medicine_schedule','"schedule_0"'::jsonb),
    ('SIM-PHARM-INVOICE-XP100103','prescription_required','false'::jsonb),
    ('SIM-PHARM-INVOICE-XP100103','route_of_administration','"rectal"'::jsonb),
    ('SIM-PHARM-20261209-013','active_ingredients','["Calcium citrate","Potassium bicarbonate","Magnesium citrate","Potassium citrate","Calcium phosphoricum","Magnesium phosphoricum","Taraxacum officinale","Acerola"]'::jsonb),
    ('SIM-PHARM-20261209-013','strength','"Each 7.5 g sachet contains the quantities listed in the package insert."'::jsonb),
    ('SIM-PHARM-20261209-013','warnings','"The package insert lists contraindications and medicine interactions. Consult a healthcare professional if you have medical conditions, take other medicines, are pregnant or breastfeeding. Do not exceed the stated dosage."'::jsonb),
    ('SIM-PHARM-20261209-013','directions_for_use','"Adults: dissolve one 7.5 g sachet in a full glass of water and take once or twice daily on an empty stomach, according to the package insert."'::jsonb),
    ('SIM-PHARM-20261209-012','active_ingredients','["Glucose monohydrate"]'::jsonb),
    ('SIM-PHARM-20261209-012','warnings','"Keep out of reach of children. Use only as directed by a medical practitioner or pharmacist."'::jsonb),
    ('SIM-PHARM-20261209-014','active_ingredients','["Cod-liver oil","Malt extract"]'::jsonb),
    ('SIM-PHARM-20261209-014','strength','"Each 10 g contains 0.8 g cod-liver oil."'::jsonb),
    ('SIM-PHARM-20261209-014','warnings','"Keep out of reach of children. Use only as directed by a medical practitioner or pharmacist."'::jsonb),
    ('SIM-PHARM-20261209-014','directions_for_use','"The retailer lists a 5 ml medicine measure, gradually increased as directed by the label. Follow the current pack instructions or advice from a healthcare professional."'::jsonb)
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
