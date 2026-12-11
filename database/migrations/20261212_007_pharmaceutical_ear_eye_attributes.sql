BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('preservative_status','Preservative status','select',NULL::text,'{"options":["preservative_free","contains_preservative","not_specified"],"audience":"public"}'::jsonb,false,290),
    ('contact_lens_guidance','Contact lens guidance','text',NULL,'{"maxLength":500,"audience":"public"}'::jsonb,false,300)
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
  ON s.marketplace_category_id=c.id AND s.slug='ear-eye-care'
JOIN public.product_attribute_definitions d
  ON d.scope='system'
 AND d.attribute_key IN ('preservative_status','contact_lens_guidance','dosage_form')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-025',
     'Artelac Moisture Eye Drops are a 10 ml lubricating eye solution containing 0.32% hypromellose. The manufacturer describes the drops for moistening the ocular surface when eyes feel dry, burning or tired, and for rewetting hard contact lenses. The multidose formula contains cetrimide preservative. Follow the product insert for use and storage after opening.'),
    ('SIM-PHARM-20261209-023',
     'Clicks Eye Drops are a 10 ml lubricating ophthalmic solution containing 0.5% carmellose sodium. Clicks describes the drops for symptoms of ocular dryness and irritation. The formula contains cetrimide preservative. Use only in the eyes, follow the package insert and consult a healthcare professional if symptoms persist.'),
    ('SIM-PHARM-INVOICE-XP101522',
     'Waxsol NF Ear Drops are a 10 ml ear-drop solution containing 0.5% docusate sodium. The product information describes the medicine as an aid in softening and removing ear wax. For aural use only. Read the patient information leaflet and consult a healthcare professional if you have ear pain, inflammation or concerns about the ear canal.'),
    ('SIM-PHARM-20261209-024',
     'Xailin Fresh Eye Drops are preservative-free lubricating eye drops containing 0.5% carmellose sodium. The pack contains 30 single-dose units of 0.4 ml each. Product information states that the drops are suitable for use with contact lenses. For external ophthalmic use only; read the instructions for use before opening a unit.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; lens compatibility, materials and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; ear-care suitability and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-10','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, compatibility and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; cleaning suitability and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-11','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; lens compatibility and cleaning claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; protective ratings and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; warming instructions and product suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; screen-comfort claims and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; fit, material and noise-reduction claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-025','10 ml'),
    ('SIM-PHARM-20261209-023','10 ml'),
    ('SIM-PHARM-INVOICE-XP101522','10 ml'),
    ('SIM-PHARM-20261209-024','30 units'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-05','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-09','1 pack'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-10','1 pack'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-01','1 pack'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-11','60 ml'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-02','3 pieces'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-06','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-03','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-08','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-07','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-04','6 pieces')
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
    ('SIM-PHARM-20261209-025','10 ml'),
    ('SIM-PHARM-20261209-023','10 ml'),
    ('SIM-PHARM-INVOICE-XP101522','10 ml'),
    ('SIM-PHARM-20261209-024','30 units'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-05','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-09','1 pack'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-10','1 pack'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-01','1 pack'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-11','60 ml'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-02','3 pieces'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-06','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-03','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-08','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-07','1 unit'),
    ('SIM-PHARM-BETA-EAR-EYE-CARE-04','6 pieces')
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
    ('SIM-PHARM-20261209-025','dosage_form','"drops"'::jsonb),
    ('SIM-PHARM-20261209-023','dosage_form','"drops"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101522','dosage_form','"drops"'::jsonb),
    ('SIM-PHARM-20261209-024','dosage_form','"drops"'::jsonb),
    ('SIM-PHARM-20261209-025','preservative_status','"contains_preservative"'::jsonb),
    ('SIM-PHARM-20261209-023','preservative_status','"contains_preservative"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101522','preservative_status','"contains_preservative"'::jsonb),
    ('SIM-PHARM-20261209-024','preservative_status','"preservative_free"'::jsonb),
    ('SIM-PHARM-20261209-025','contact_lens_guidance','"Suitable for hard contact lenses."'::jsonb),
    ('SIM-PHARM-20261209-024','contact_lens_guidance','"Product information states compatibility with contact lenses."'::jsonb),
    ('SIM-PHARM-20261209-025','strength','"0.32% hypromellose"'::jsonb),
    ('SIM-PHARM-20261209-023','strength','"0.5% carmellose sodium"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101522','strength','"0.5% docusate sodium"'::jsonb),
    ('SIM-PHARM-20261209-024','strength','"0.5% carmellose sodium"'::jsonb),
    ('SIM-PHARM-20261209-025','active_ingredients','["Hypromellose"]'::jsonb),
    ('SIM-PHARM-20261209-023','active_ingredients','["Carmellose sodium"]'::jsonb),
    ('SIM-PHARM-INVOICE-XP101522','active_ingredients','["Docusate sodium"]'::jsonb),
    ('SIM-PHARM-20261209-024','active_ingredients','["Carmellose sodium"]'::jsonb),
    ('SIM-PHARM-20261209-025','route_of_administration','"ophthalmic"'::jsonb),
    ('SIM-PHARM-20261209-023','route_of_administration','"ophthalmic"'::jsonb),
    ('SIM-PHARM-INVOICE-XP101522','route_of_administration','"otic"'::jsonb),
    ('SIM-PHARM-20261209-024','route_of_administration','"ophthalmic"'::jsonb),
    ('SIM-PHARM-20261209-025','intended_use','"Moistening the ocular surface for dry-eye sensation, burning or tired eyes."'::jsonb),
    ('SIM-PHARM-20261209-023','intended_use','"Lubricating eye drops for symptoms of ocular dryness."'::jsonb),
    ('SIM-PHARM-INVOICE-XP101522','intended_use','"Aid in softening and removing ear wax."'::jsonb),
    ('SIM-PHARM-20261209-024','intended_use','"Lubricating eye drops for dry, tired or irritated eyes."'::jsonb),
    ('SIM-PHARM-20261209-025','age_suitability','"2 years and older; consult a doctor before use in children."'::jsonb),
    ('SIM-PHARM-20261209-024','age_suitability','"Refer to the package information for age suitability."'::jsonb),
    ('SIM-PHARM-INVOICE-XP101522','warnings','"Do not use with an injured or inflamed ear canal or if the eardrum may be perforated. Stop if pain occurs and seek medical advice."'::jsonb),
    ('SIM-PHARM-20261209-023','warnings','"Use within 4 weeks after opening. Do not use after expiry. If symptoms persist, consult a doctor."'::jsonb),
    ('SIM-PHARM-20261209-025','warnings','"Remove contact lenses before use. Avoid touching the dropper tip to any surface. Discard 6 weeks after opening."'::jsonb)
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
