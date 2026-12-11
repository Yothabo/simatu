BEGIN;

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('wound_product_type','First-aid product type','select',NULL::text,'{"options":["plaster","dressing","bandage_accessory","gloves","tape","first_aid_kit","cold_pack","scissors","other"],"audience":"public"}'::jsonb,false,310),
    ('pack_count','Items per pack','number',NULL,'{"minimum":1,"maximum":1000,"audience":"public"}'::jsonb,false,320),
    ('dimensions','Product dimensions','text',NULL,'{"maxLength":240,"audience":"public"}'::jsonb,false,330),
    ('sterility_status','Sterility status','select',NULL,'{"options":["sterile","non_sterile","sterile_unless_wrapper_opened","not_specified"],"audience":"public","verifiedOnly":true}'::jsonb,false,340),
    ('single_use','Single-use product','boolean',NULL,'{"audience":"public","verifiedOnly":true}'::jsonb,false,350)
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
       d.attribute_key='wound_product_type',
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='first-aid-wound-care'
JOIN public.product_attribute_definitions d
  ON d.scope='system'
 AND d.attribute_key IN ('wound_product_type','pack_count','dimensions','material','sterility_status','single_use','care_instructions')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

WITH product_content(sku,public_description) AS (
  VALUES
    ('SIM-PHARM-20261209-032',
     'Clicks First Aid Bandage Clips are small fastening accessories supplied in a 5-piece pack. They are designed to help secure a bandage in place. Check that the clip is firmly attached and does not press against or irritate the skin.'),
    ('SIM-PHARM-20261209-030',
     'Clicks First Aid Dressing No. 2 is a 50 mm x 76 mm pressure dressing supplied as a single pack. Clicks describes it as a wound dressing intended to help minimise bleeding. For serious wounds or uncontrolled bleeding, seek urgent medical care.'),
    ('SIM-PHARM-20261209-029',
     'Clicks Kids Ocean Plasters are individually wrapped adhesive plasters supplied in a 20-piece pack. Each plaster has an absorbent, non-stick pad designed for gentle removal, with an adhesive backing to help it stay in place. Clean and dry the area before application; change the dressing when wet or as needed.'),
    ('SIM-PHARM-20261209-033',
     'Clicks Powder-Free Nitrile Examination Gloves are disposable, non-sterile gloves supplied in a 20-piece pack in Large size. The nitrile material is powder-free and designed for wet or dry applications. Check for tears or punctures before use. Single use only; do not wash or reuse.'),
    ('SIM-PHARM-20261209-031',
     'Clicks Sheer Plasters are skin-toned adhesive plasters supplied in a 20-piece pack. Each plaster has an absorbent, non-stick pad and a silver wound pad. Clean and dry the area before application, position the pad over the wound and change the plaster when wet or as needed.'),
    ('SIM-PHARM-20261209-034',
     'Clicks Waterproof Film Dressings are thin, transparent and breathable polyurethane dressings supplied in a 3-piece pack. Each dressing measures 60 mm x 70 mm and has a non-stick pad. Clicks describes this as a secondary dressing to be used with a primary wound dressing. Apply to clean, dry surrounding skin and follow the package directions.'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-03','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; materials, sterility and wound-care claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-07','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; product specifications and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-01','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; kit contents, sterility and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-04','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; material, compression and sizing claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-09','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; contents, sterility and suitability have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-08','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; cooling instructions and product specifications have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-05','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; material and skin-compatibility claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-06','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; glove material, sterility and protective claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-02','Sample catalogue item for SIM-014 interface testing. This is synthetic demonstration data; contents and sterility claims have not been verified. It is not a real product listing and is not for real-world sale or fulfilment.')
)
UPDATE public.marketplace_products p
SET public_description=x.public_description,updated_at=NOW()
FROM product_content x
WHERE p.sku=x.sku AND p.is_test_data IS TRUE;

WITH product_content(sku,package_size) AS (
  VALUES
    ('SIM-PHARM-20261209-032','5 pieces'),
    ('SIM-PHARM-20261209-030','1 pack'),
    ('SIM-PHARM-20261209-029','20 pieces'),
    ('SIM-PHARM-20261209-033','20 pieces'),
    ('SIM-PHARM-20261209-031','20 pieces'),
    ('SIM-PHARM-20261209-034','3 pieces'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-03','30 pieces'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-07','1 unit'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-01','1 pack'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-04','1 unit'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-09','1 pack'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-08','1 unit'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-05','1 roll'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-06','10 pieces'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-02','10 pieces')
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
    ('SIM-PHARM-20261209-032','5 pieces'),
    ('SIM-PHARM-20261209-030','1 pack'),
    ('SIM-PHARM-20261209-029','20 pieces'),
    ('SIM-PHARM-20261209-033','20 pieces'),
    ('SIM-PHARM-20261209-031','20 pieces'),
    ('SIM-PHARM-20261209-034','3 pieces'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-03','30 pieces'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-07','1 unit'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-01','1 pack'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-04','1 unit'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-09','1 pack'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-08','1 unit'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-05','1 roll'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-06','10 pieces'),
    ('SIM-PHARM-BETA-FIRST-AID-WOUND-CARE-02','10 pieces')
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
    ('SIM-PHARM-20261209-032','wound_product_type','"bandage_accessory"'::jsonb),
    ('SIM-PHARM-20261209-030','wound_product_type','"dressing"'::jsonb),
    ('SIM-PHARM-20261209-029','wound_product_type','"plaster"'::jsonb),
    ('SIM-PHARM-20261209-033','wound_product_type','"gloves"'::jsonb),
    ('SIM-PHARM-20261209-031','wound_product_type','"plaster"'::jsonb),
    ('SIM-PHARM-20261209-034','wound_product_type','"dressing"'::jsonb),
    ('SIM-PHARM-20261209-032','pack_count','5'::jsonb),
    ('SIM-PHARM-20261209-029','pack_count','20'::jsonb),
    ('SIM-PHARM-20261209-033','pack_count','20'::jsonb),
    ('SIM-PHARM-20261209-031','pack_count','20'::jsonb),
    ('SIM-PHARM-20261209-034','pack_count','3'::jsonb),
    ('SIM-PHARM-20261209-030','dimensions','"50 mm x 76 mm"'::jsonb),
    ('SIM-PHARM-20261209-029','dimensions','"7.6 cm x 1.9 cm"'::jsonb),
    ('SIM-PHARM-20261209-034','dimensions','"60 mm x 70 mm"'::jsonb),
    ('SIM-PHARM-20261209-033','material','"Nitrile compound"'::jsonb),
    ('SIM-PHARM-20261209-034','material','"Polyurethane film with non-stick pad"'::jsonb),
    ('SIM-PHARM-20261209-033','sterility_status','"non_sterile"'::jsonb),
    ('SIM-PHARM-20261209-033','single_use','true'::jsonb),
    ('SIM-PHARM-20261209-029','sterility_status','"sterile_unless_wrapper_opened"'::jsonb),
    ('SIM-PHARM-20261209-029','single_use','true'::jsonb),
    ('SIM-PHARM-20261209-031','sterility_status','"sterile_unless_wrapper_opened"'::jsonb),
    ('SIM-PHARM-20261209-031','single_use','true'::jsonb),
    ('SIM-PHARM-20261209-034','care_instructions','"Use as a secondary dressing with a primary wound dressing. Apply to clean, dry surrounding skin and follow the package instructions."'::jsonb),
    ('SIM-PHARM-20261209-033','care_instructions','"Single use only. Do not wash or reuse. Inspect for tears or punctures before use."'::jsonb)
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
