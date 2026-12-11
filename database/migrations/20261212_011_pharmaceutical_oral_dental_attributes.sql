BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('oral_care_product_type','Oral-care product type','select',NULL::text,'{"options":["mouthwash","oral_gel","toothpaste","toothbrush","floss","interdental_brush","denture_care","other"],"audience":"public"}'::jsonb,false,460),
    ('mouthwash_flavour','Mouthwash flavour','text',NULL,'{"maxLength":120,"audience":"public"}'::jsonb,false,470),
    ('fluoride_concentration','Fluoride concentration','text',NULL,'{"maxLength":240,"audience":"public"}'::jsonb,false,480),
    ('alcohol_free','Alcohol-free formula','boolean',NULL,'{"audience":"public"}'::jsonb,false,490),
    ('oral_application','Oral application format','select',NULL,'{"options":["rinse","topical_gel","brush_on","other"],"audience":"public"}'::jsonb,false,500),
    ('floss_length','Dental floss length','text',NULL,'{"maxLength":120,"audience":"public"}'::jsonb,false,510)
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
       d.attribute_key='oral_care_product_type',
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='oral-dental-care'
JOIN public.product_attribute_definitions d
  ON d.scope='system'
 AND d.attribute_key IN ('oral_care_product_type','mouthwash_flavour','fluoride_concentration',
                         'alcohol_free','oral_application','floss_length','dosage_form')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-022',
     'Listerine Cool Mint Milder Taste is a 1 litre zero-alcohol mouthwash with a milder mint flavour. Kenvue describes a formula containing essential oils and sodium fluoride, designed for use after brushing as part of a daily oral-care routine. Follow the age-specific directions on the product label; do not swallow.'),
    ('SIM-PHARM-20261209-020',
     'Listerine Kids Smart Rinse Mild Mint is a 250 ml fluoride mouthwash for children aged 6 years and older. The manufacturer describes a mild mint, zero-alcohol formula containing cetylpyridinium chloride and sodium fluoride. Use after brushing, supervise children during rinsing and ensure the mouthwash is spat out rather than swallowed.'),
    ('SIM-PHARM-20261209-021',
     'Listerine Smart Rinse Mild Berry is a 500 ml fluoride mouthwash for children aged 6 years and older. The manufacturer describes a mild berry, zero-alcohol formula containing cetylpyridinium chloride and sodium fluoride. Use after brushing, supervise children during rinsing and ensure the mouthwash is spat out rather than swallowed.'),
    ('SIM-PHARM-INVOICE-145693',
     'Teejel is a sugar-free oral gel supplied in a 10 g tube and containing 87.1 mg/g choline salicylate. The SAHPRA-approved patient information leaflet explains the approved uses, application directions, contraindications and important precautions. Read the leaflet carefully before use and ask a pharmacist if you need advice.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-11','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, hygiene suitability and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; compatibility and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; fluoride concentration, ingredients and dental claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; brush sizes, bristle materials and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; age suitability and bristle specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, flavour and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and hygiene suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; bristle material and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and product suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; kit contents and product suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; water-flosser performance and included accessories have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-022','1 l'),
    ('SIM-PHARM-20261209-020','250 ml'),
    ('SIM-PHARM-20261209-021','500 ml'),
    ('SIM-PHARM-INVOICE-145693','10 g'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-11','1 unit'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-07','2 pieces'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-02','100 ml'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-04','1 pack'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-08','2 pieces'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-03','1 pack'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-09','1 unit'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-01','1 unit'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-05','1 unit'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-06','1 pack'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-10','1 pack')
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
    ('SIM-PHARM-20261209-022','1 l'),
    ('SIM-PHARM-20261209-020','250 ml'),
    ('SIM-PHARM-20261209-021','500 ml'),
    ('SIM-PHARM-INVOICE-145693','10 g'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-11','1 unit'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-07','2 pieces'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-02','100 ml'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-04','1 pack'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-08','2 pieces'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-03','1 pack'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-09','1 unit'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-01','1 unit'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-05','1 unit'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-06','1 pack'),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-10','1 pack')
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
    ('SIM-PHARM-20261209-022','dosage_form','"liquid"'::jsonb),
    ('SIM-PHARM-20261209-020','dosage_form','"liquid"'::jsonb),
    ('SIM-PHARM-20261209-021','dosage_form','"liquid"'::jsonb),
    ('SIM-PHARM-INVOICE-145693','dosage_form','"gel"'::jsonb),
    ('SIM-PHARM-20261209-022','oral_care_product_type','"mouthwash"'::jsonb),
    ('SIM-PHARM-20261209-020','oral_care_product_type','"mouthwash"'::jsonb),
    ('SIM-PHARM-20261209-021','oral_care_product_type','"mouthwash"'::jsonb),
    ('SIM-PHARM-INVOICE-145693','oral_care_product_type','"oral_gel"'::jsonb),
    ('SIM-PHARM-20261209-022','mouthwash_flavour','"Cool Mint Milder Taste"'::jsonb),
    ('SIM-PHARM-20261209-020','mouthwash_flavour','"Mild Mint"'::jsonb),
    ('SIM-PHARM-20261209-021','mouthwash_flavour','"Mild Berry"'::jsonb),
    ('SIM-PHARM-20261209-022','fluoride_concentration','"0.050% w/v sodium fluoride (220 ppm fluoride)"'::jsonb),
    ('SIM-PHARM-20261209-020','fluoride_concentration','"0.022% w/v sodium fluoride (100 ppm fluoride)"'::jsonb),
    ('SIM-PHARM-20261209-021','fluoride_concentration','"0.022% w/v sodium fluoride (100 ppm fluoride)"'::jsonb),
    ('SIM-PHARM-20261209-022','alcohol_free','true'::jsonb),
    ('SIM-PHARM-20261209-020','alcohol_free','true'::jsonb),
    ('SIM-PHARM-20261209-021','alcohol_free','true'::jsonb),
    ('SIM-PHARM-20261209-022','oral_application','"rinse"'::jsonb),
    ('SIM-PHARM-BETA-ORAL-DENTAL-CARE-03','floss_length','"50 m"'::jsonb),
    ('SIM-PHARM-20261209-020','oral_application','"rinse"'::jsonb),
    ('SIM-PHARM-20261209-021','oral_application','"rinse"'::jsonb),
    ('SIM-PHARM-INVOICE-145693','oral_application','"topical_gel"'::jsonb),
    ('SIM-PHARM-20261209-022','active_ingredients','["Eucalyptol","Thymol","Methylsalicylate","Menthol","Sodium fluoride"]'::jsonb),
    ('SIM-PHARM-20261209-020','active_ingredients','["Cetylpyridinium chloride","Sodium fluoride"]'::jsonb),
    ('SIM-PHARM-20261209-021','active_ingredients','["Cetylpyridinium chloride","Sodium fluoride"]'::jsonb),
    ('SIM-PHARM-INVOICE-145693','active_ingredients','["Choline salicylate"]'::jsonb),
    ('SIM-PHARM-INVOICE-145693','product_type','"medicine"'::jsonb),
    ('SIM-PHARM-20261209-022','directions_for_use','"Use twice daily after brushing. Adults: 20 ml; children aged 6–12: 10 ml. Rinse for 30 seconds and spit out."'::jsonb),
    ('SIM-PHARM-20261209-020','directions_for_use','"Use twice daily after brushing. Measure 10 ml, rinse for 60 seconds and spit out. Supervise children during use."'::jsonb),
    ('SIM-PHARM-20261209-021','directions_for_use','"Use twice daily after brushing. Measure 10 ml, rinse for 60 seconds and spit out. Supervise children during use."'::jsonb),
    ('SIM-PHARM-20261209-020','warnings','"Not suitable for children under 6 years. Do not swallow. Keep out of reach of children."'::jsonb),
    ('SIM-PHARM-20261209-021','warnings','"Not suitable for children under 6 years. Do not swallow. Keep out of reach of children."'::jsonb),
    ('SIM-PHARM-INVOICE-145693','directions_for_use','"Apply a small amount to the affected oral or nasal mucosa using a clean finger. Follow the approved leaflet for application size and frequency."'::jsonb),
    ('SIM-PHARM-INVOICE-145693','warnings','"Contains 38.2% m/m ethanol. Do not use in the third trimester of pregnancy. Salicylate precautions apply; read the approved patient information leaflet."'::jsonb),
    ('SIM-PHARM-INVOICE-145693','strength','"87.1 mg choline salicylate per 1 g gel"'::jsonb),
    ('SIM-PHARM-INVOICE-145693','medicine_schedule','"schedule_0"'::jsonb),
    ('SIM-PHARM-INVOICE-145693','prescription_required','false'::jsonb),
    ('SIM-PHARM-INVOICE-145693','route_of_administration','"topical"'::jsonb),
    ('SIM-PHARM-INVOICE-145693','directions_for_use','"Apply to the affected oral or nasal mucosa using a clean finger. Follow the approved patient information leaflet for amount and frequency."'::jsonb),
    ('SIM-PHARM-INVOICE-145693','warnings','"Contains 38.2% m/m ethanol. Do not use in the third trimester of pregnancy. Salicylate precautions apply; read the approved patient information leaflet before use."'::jsonb),
    ('SIM-PHARM-INVOICE-145693','patient_leaflet_url','"https://pi-pil-repository.sahpra.org.za/wp-content/uploads/2025/03/Teejel-PIL-Clean-12-March-2025.pdf"'::jsonb),
    ('SIM-PHARM-20261209-020','age_suitability','"Children aged 6 years and older; supervise rinsing and ensure the product is spat out."'::jsonb),
    ('SIM-PHARM-20261209-021','age_suitability','"Children aged 6 years and older; supervise rinsing and ensure the product is spat out."'::jsonb),
    ('SIM-PHARM-20261209-022','age_suitability','"Adults and children aged 6 years and older; use age-specific doses on the label."'::jsonb)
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
