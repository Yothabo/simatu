BEGIN;

-- Pharmaceutical attribute catalogue. Definitions are reusable system attributes;
-- applicability and customer visibility are governed by category/subcategory rules.
-- Admin-only fields are still available to the authenticated admin editor, but
-- are never marked for customer cards or product detail.

WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('strength','Active ingredient strength','text',NULL::text,'{"maxLength":160,"audience":"public"}'::jsonb,false,10),
    ('manufacturer','Manufacturer','text',NULL,'{"maxLength":180,"audience":"public"}'::jsonb,false,20),
    ('country_of_origin','Country of origin','text',NULL,'{"maxLength":100,"audience":"public"}'::jsonb,false,30),
    ('route_of_administration','Route of administration','select',NULL,'{"options":["oral","topical","ophthalmic","otic","nasal","inhaled","rectal","vaginal","injection","other"],"audience":"public","verifiedOnly":true}'::jsonb,false,40),
    ('intended_use','Intended use','text',NULL,'{"maxLength":1000,"audience":"public","verifiedOnly":true}'::jsonb,false,50),
    ('warnings','Important warnings','text',NULL,'{"maxLength":2000,"audience":"public","verifiedOnly":true}'::jsonb,false,60),
    ('storage_conditions','Storage conditions','text',NULL,'{"maxLength":500,"audience":"public","verifiedOnly":true}'::jsonb,false,70),
    ('patient_leaflet_url','Patient information leaflet URL','text',NULL,'{"maxLength":2048,"audience":"public","verifiedOnly":true}'::jsonb,false,80),
    ('product_type','Product type','select',NULL,'{"options":["medicine","complementary_medicine","health_supplement","medical_device","cosmetic","personal_care","other"],"audience":"public","verifiedOnly":true}'::jsonb,true,90),
    ('skin_concerns','Skin concerns','multi_select',NULL,'{"options":["acne","dryness","oiliness","uneven_tone","hyperpigmentation","sensitivity","aging","dandruff","other"],"audience":"public","verifiedOnly":true}'::jsonb,false,100),
    ('skin_formulation','Skin formulation','select',NULL,'{"options":["serum","cream","gel","lotion","ointment","cleanser","toner","sunscreen","mask","other"],"audience":"public"}'::jsonb,false,110),
    ('concentration','Concentration','text',NULL,'{"maxLength":100,"audience":"public","verifiedOnly":true}'::jsonb,false,120),
    ('sterile','Sterile','boolean',NULL,'{"audience":"public","verifiedOnly":true}'::jsonb,false,130),
    ('age_suitability','Age suitability','text',NULL,'{"maxLength":180,"audience":"public","verifiedOnly":true}'::jsonb,false,140),
    ('supplier_name','Supplier name','text',NULL,'{"maxLength":180,"audience":"admin"}'::jsonb,false,500),
    ('supplier_product_code','Supplier product code','text',NULL,'{"maxLength":120,"audience":"admin"}'::jsonb,false,510),
    ('supplier_invoice_reference','Supplier invoice reference','text',NULL,'{"maxLength":160,"audience":"admin"}'::jsonb,false,520),
    ('supplier_unit_cost','Supplier unit cost','number','ZAR','{"minimum":0,"maximum":1000000,"audience":"admin"}'::jsonb,false,530),
    ('supplier_licence_number','Supplier licence number','text',NULL,'{"maxLength":160,"audience":"admin","verifiedOnly":true}'::jsonb,false,540),
    ('manufacturer_legal_name','Manufacturer legal name','text',NULL,'{"maxLength":200,"audience":"admin","verifiedOnly":true}'::jsonb,false,550),
    ('registration_status','Registration status','select',NULL,'{"options":["pending_verification","verified_registered","not_registered","not_applicable","rejected"],"audience":"admin"}'::jsonb,false,580),
    ('advertising_eligibility','Advertising eligibility','select',NULL,'{"options":["pending_review","permitted_with_conditions","not_permitted","not_applicable"],"audience":"admin"}'::jsonb,false,590),
    ('label_verification','Packaging and label review','select',NULL,'{"options":["pending","verified","rejected","not_applicable"],"audience":"admin"}'::jsonb,false,600),
    ('ingredient_verification','Ingredient verification','select',NULL,'{"options":["pending","verified","rejected","not_applicable"],"audience":"admin"}'::jsonb,false,610),
    ('claims_verification','Claims verification','select',NULL,'{"options":["pending","verified","rejected","not_applicable"],"audience":"admin"}'::jsonb,false,620),
    ('batch_tracking_required','Batch tracking required','boolean',NULL,'{"audience":"admin"}'::jsonb,false,630),
    ('expiry_tracking_required','Expiry tracking required','boolean',NULL,'{"audience":"admin"}'::jsonb,false,640),
    ('minimum_remaining_shelf_life_days','Minimum remaining shelf life (days)','number','days','{"integer":true,"minimum":0,"maximum":3650,"audience":"admin"}'::jsonb,false,650),
    ('storage_compliance','Storage compliance','select',NULL,'{"options":["pending","compliant","non_compliant","not_applicable"],"audience":"admin"}'::jsonb,false,660),
    ('quality_status','Quality review status','select',NULL,'{"options":["pending","approved","rejected","suspended"],"audience":"admin"}'::jsonb,false,670),
    ('compliance_status','Compliance review status','select',NULL,'{"options":["pending","approved","rejected","suspended","not_applicable"],"audience":"admin"}'::jsonb,false,680)
)
INSERT INTO public.product_attribute_definitions
  (attribute_key,label,data_type,scope,unit,validation,is_required,sort_order,is_active)
SELECT attribute_key,label,data_type,'system',unit,validation,is_required,sort_order,TRUE
FROM definitions
ON CONFLICT (attribute_key) WHERE scope='system'
DO UPDATE SET
  label=EXCLUDED.label,
  data_type=EXCLUDED.data_type,
  unit=EXCLUDED.unit,
  validation=EXCLUDED.validation,
  is_active=TRUE,
  updated_at=NOW();

-- Reuse the established pharmaceutical keys. Audience and verification policy
-- are definition metadata consumed by the server-side public projection.
UPDATE public.product_attribute_definitions
SET validation = COALESCE(validation,'{}'::jsonb) || '{"audience":"admin"}'::jsonb,
    updated_at = NOW()
WHERE scope='system' AND attribute_key IN (
  'product_identity','regulatory_classification','sale_eligibility'
);

UPDATE public.product_attribute_definitions
SET validation = COALESCE(validation,'{}'::jsonb) || '{"audience":"public","verifiedOnly":true}'::jsonb,
    updated_at = NOW()
WHERE scope='system' AND attribute_key IN (
  'strength','active_ingredients','medicine_schedule','prescription_required',
  'minimum_purchase_age','regulatory_registration','device_classification'
);

UPDATE public.product_attribute_definitions
SET validation = COALESCE(validation,'{}'::jsonb) || '{"audience":"public"}'::jsonb,
    updated_at = NOW()
WHERE scope='system' AND attribute_key IN (
  'brand','dosage_form','package_size','skin_type'
);

-- Every pharmaceutical subcategory receives the common product identity,
-- regulatory review and admin operations fields. Admin fields remain hidden
-- from customer surfaces via show_on_card/show_in_detail=false.
WITH pharma AS (
  SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals'
),
common_keys(attribute_key,required,filterable,card,detail,variant,sort_order) AS (
  VALUES
    ('brand',true,true,true,true,false,10),
    ('product_identity',false,false,false,false,false,15),
    ('manufacturer',false,true,false,true,false,20),
    ('country_of_origin',false,true,false,true,false,30),
    ('strength',false,true,false,true,false,35),
    ('active_ingredients',false,false,false,true,false,36),
    ('route_of_administration',false,true,false,true,false,40),
    ('intended_use',false,true,false,true,false,50),
    ('warnings',false,false,false,true,false,60),
    ('storage_conditions',false,false,false,true,false,70),
    ('patient_leaflet_url',false,false,false,true,false,80),
    ('product_type',false,true,false,true,false,90),
    ('regulatory_classification',false,false,false,false,false,91),
    ('medicine_schedule',false,true,false,true,false,92),
    ('prescription_required',false,true,false,true,false,93),
    ('minimum_purchase_age',false,true,false,true,false,94),
    ('sale_eligibility',false,false,false,false,false,95),
    ('regulatory_registration',false,false,false,true,false,96),
    ('supplier_name',false,false,false,false,false,500),
    ('supplier_product_code',false,false,false,false,false,510),
    ('supplier_invoice_reference',false,false,false,false,false,520),
    ('supplier_unit_cost',false,false,false,false,false,530),
    ('supplier_licence_number',false,false,false,false,false,540),
    ('product_identity',false,false,false,false,false,495),
    ('manufacturer_legal_name',false,false,false,false,false,550),
    ('registration_status',false,false,false,false,false,580),
    ('advertising_eligibility',false,false,false,false,false,590),
    ('label_verification',false,false,false,false,false,600),
    ('ingredient_verification',false,false,false,false,false,610),
    ('claims_verification',false,false,false,false,false,620),
    ('batch_tracking_required',false,false,false,false,false,630),
    ('expiry_tracking_required',false,false,false,false,false,640),
    ('minimum_remaining_shelf_life_days',false,false,false,false,false,650),
    ('storage_compliance',false,false,false,false,false,660),
    ('quality_status',false,false,false,false,false,670),
    ('compliance_status',false,false,false,false,false,680)
)
INSERT INTO public.marketplace_attribute_rules
  (marketplace_category_id,marketplace_subcategory_id,definition_id,is_required,
   is_filterable,show_on_card,show_in_detail,is_variant_defining,sort_order,is_active)
SELECT p.id,s.id,d.id,k.required,k.filterable,k.card,k.detail,k.variant,k.sort_order,TRUE
FROM pharma p
JOIN public.marketplace_subcategories s ON s.marketplace_category_id=p.id
JOIN common_keys k ON TRUE
JOIN public.product_attribute_definitions d ON d.attribute_key=k.attribute_key AND d.scope='system'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET
  is_required=EXCLUDED.is_required,
  is_filterable=EXCLUDED.is_filterable,
  show_on_card=EXCLUDED.show_on_card,
  show_in_detail=EXCLUDED.show_in_detail,
  is_variant_defining=EXCLUDED.is_variant_defining,
  sort_order=EXCLUDED.sort_order,
  is_active=TRUE,
  updated_at=NOW();

-- Subcategory-specific public discovery attributes.
WITH pharma AS (
  SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals'
),
specific AS (
  SELECT 'skin-care-dermatology'::text AS subcategory_slug,'skin_concerns'::text AS attribute_key,false AS required,true AS filterable,120 AS sort_order
  UNION ALL SELECT 'skin-care-dermatology','skin_formulation',false,true,130
  UNION ALL SELECT 'skin-care-dermatology','concentration',false,true,140
  UNION ALL SELECT 'pain-fever-relief','strength',true,true,120
  UNION ALL SELECT 'cold-flu-allergy','strength',true,true,120
  UNION ALL SELECT 'digestive-gut-health','strength',false,true,120
  UNION ALL SELECT 'vitamins-supplements','strength',false,true,120
  UNION ALL SELECT 'ear-eye-care','sterile',false,true,120
  UNION ALL SELECT 'first-aid-wound-care','sterile',false,true,120
  UNION ALL SELECT 'baby-childrens-health','age_suitability',true,true,120
  UNION ALL SELECT 'smoking-cessation','strength',false,true,120
)
INSERT INTO public.marketplace_attribute_rules
  (marketplace_category_id,marketplace_subcategory_id,definition_id,is_required,
   is_filterable,show_on_card,show_in_detail,is_variant_defining,sort_order,is_active)
SELECT p.id,s.id,d.id,x.required,x.filterable,FALSE,TRUE,FALSE,x.sort_order,TRUE
FROM pharma p
JOIN specific x ON TRUE
JOIN public.marketplace_subcategories s ON s.marketplace_category_id=p.id AND s.slug=x.subcategory_slug
JOIN public.product_attribute_definitions d ON d.attribute_key=x.attribute_key AND d.scope='system'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET
  is_required=EXCLUDED.is_required,
  is_filterable=EXCLUDED.is_filterable,
  show_on_card=EXCLUDED.show_on_card,
  show_in_detail=EXCLUDED.show_in_detail,
  is_variant_defining=EXCLUDED.is_variant_defining,
  sort_order=EXCLUDED.sort_order,
  is_active=TRUE,
  updated_at=NOW();

COMMIT;
