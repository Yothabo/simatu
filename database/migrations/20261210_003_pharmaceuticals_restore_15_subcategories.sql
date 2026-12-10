BEGIN;

-- Restore the previously accepted 15-part Pharmaceuticals taxonomy in place.
-- Existing subcategory IDs remain stable so product, attribute-rule and event
-- foreign keys continue to reference the same rows.
WITH category AS (
  SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals'
), target(name,slug,legacy_slug,description,sort_order) AS (
  VALUES
    ('Skin Care & Dermatology','skin-care-dermatology','skin-care-dermatology','Skincare, dermatology and topical care products.',1),
    ('Pain & Fever Relief','pain-fever-relief','pain-fever-relief','Pain, fever and physical comfort care products.',2),
    ('Cough, Cold & Flu','cough-cold-flu','cold-flu-allergy','Cough, cold, flu and respiratory care products.',3),
    ('Digestive & Gut Health','digestive-gut-health','digestive-gut-health','Digestive, bowel and gut health products.',4),
    ('Vitamins, Minerals & Supplements','vitamins-minerals-supplements','vitamins-supplements','Vitamins, minerals and supplement products; regulatory status remains individually reviewed.',5),
    ('Oral & Dental Care','oral-dental-care','oral-dental-care','Oral hygiene and dental care products.',6),
    ('Ear & Eye Care','ear-eye-care','ear-eye-care','Ear, eye and vision care products.',7),
    ('Hair & Scalp Treatments','hair-scalp-treatments','hair-scalp-treatments','Hair and scalp care products.',8),
    ('First Aid & Wound Care','first-aid-wound-care','first-aid-wound-care','First aid, dressings and wound care supplies.',9),
    ('Patches, Pads & Protective Care','patches-pads-protective-care',NULL,'Patches, pads, protective dressings and barrier care supplies.',10),
    ('Women''s Health & Feminine Care','womens-health-feminine-care','womens-reproductive-health','Women''s health, menstrual and feminine care products.',11),
    ('Baby & Children''s Health','baby-childrens-health','baby-childrens-health','Health and care products for babies and children.',12),
    ('Smoking Cessation','smoking-cessation','smoking-cessation','Smoking cessation support products; nicotine products remain separately restricted.',13),
    ('Medical Devices & Monitoring','medical-devices-monitoring','medical-devices-diagnostics','Medical devices, diagnostics and monitoring supplies.',14),
    ('Prescription & Chronic Medication','prescription-chronic-medication',NULL,'Prescription and chronic medication listings subject to product-specific regulatory review and dispensing controls.',15)
)
UPDATE public.marketplace_subcategories s
SET name=t.name,
    slug=t.slug,
    description=t.description,
    sort_order=t.sort_order,
    is_active=TRUE,
    publication_status='published',
    published_at=COALESCE(s.published_at,NOW()),
    updated_at=NOW()
FROM category c, target t
WHERE s.marketplace_category_id=c.id
  AND (s.slug=t.legacy_slug OR s.slug=t.slug)
  AND t.legacy_slug IS NOT NULL;

INSERT INTO public.marketplace_subcategories
  (marketplace_category_id,name,slug,description,sort_order,is_active,publication_status,published_at)
SELECT c.id,t.name,t.slug,t.description,t.sort_order,TRUE,'published',NOW()
FROM public.marketplace_categories c
CROSS JOIN (VALUES
  ('Patches, Pads & Protective Care','patches-pads-protective-care','Patches, pads, protective dressings and barrier care supplies.',10),
  ('Prescription & Chronic Medication','prescription-chronic-medication','Prescription and chronic medication listings subject to product-specific regulatory review and dispensing controls.',15)
) AS t(name,slug,description,sort_order)
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_category_id,slug) DO UPDATE SET
  name=EXCLUDED.name,
  description=EXCLUDED.description,
  sort_order=EXCLUDED.sort_order,
  is_active=TRUE,
  publication_status='published',
  published_at=COALESCE(public.marketplace_subcategories.published_at,NOW()),
  updated_at=NOW();


-- Add the applicable reusable system attributes to the two restored subcategories.
WITH category AS (
  SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals'
), rules(subcategory_slug,attribute_key,is_required,is_filterable,show_on_card,show_in_detail,sort_order) AS (
  VALUES
    ('patches-pads-protective-care','brand',FALSE,TRUE,TRUE,TRUE,10),
    ('patches-pads-protective-care','product_identity',TRUE,FALSE,FALSE,TRUE,20),
    ('patches-pads-protective-care','package_size',FALSE,TRUE,TRUE,TRUE,30),
    ('patches-pads-protective-care','regulatory_classification',TRUE,TRUE,FALSE,TRUE,40),
    ('patches-pads-protective-care','medicine_schedule',TRUE,TRUE,FALSE,TRUE,50),
    ('patches-pads-protective-care','prescription_required',TRUE,TRUE,FALSE,TRUE,60),
    ('patches-pads-protective-care','sale_eligibility',TRUE,FALSE,FALSE,TRUE,70),
    ('patches-pads-protective-care','device_classification',FALSE,FALSE,FALSE,TRUE,80),
    ('prescription-chronic-medication','brand',FALSE,TRUE,TRUE,TRUE,10),
    ('prescription-chronic-medication','product_identity',TRUE,FALSE,FALSE,TRUE,20),
    ('prescription-chronic-medication','package_size',FALSE,TRUE,TRUE,TRUE,30),
    ('prescription-chronic-medication','dosage_form',FALSE,TRUE,TRUE,TRUE,40),
    ('prescription-chronic-medication','strength',FALSE,TRUE,TRUE,TRUE,50),
    ('prescription-chronic-medication','active_ingredients',FALSE,TRUE,FALSE,TRUE,60),
    ('prescription-chronic-medication','regulatory_classification',TRUE,TRUE,FALSE,TRUE,70),
    ('prescription-chronic-medication','medicine_schedule',TRUE,TRUE,FALSE,TRUE,80),
    ('prescription-chronic-medication','prescription_required',TRUE,TRUE,FALSE,TRUE,90),
    ('prescription-chronic-medication','sale_eligibility',TRUE,FALSE,FALSE,TRUE,100),
    ('prescription-chronic-medication','regulatory_registration',FALSE,FALSE,FALSE,TRUE,110)
)
INSERT INTO public.marketplace_attribute_rules
  (marketplace_category_id,marketplace_subcategory_id,definition_id,is_required,is_filterable,show_on_card,show_in_detail,sort_order)
SELECT c.id,s.id,d.id,r.is_required,r.is_filterable,r.show_on_card,r.show_in_detail,r.sort_order
FROM category c
JOIN public.marketplace_subcategories s ON s.marketplace_category_id=c.id
JOIN rules r ON r.subcategory_slug=s.slug
JOIN public.product_attribute_definitions d ON d.attribute_key=r.attribute_key
  AND d.scope='system' AND d.is_active IS TRUE
ON CONFLICT (marketplace_subcategory_id,definition_id)
  WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
  show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
  sort_order=EXCLUDED.sort_order,is_active=TRUE,updated_at=NOW();

COMMIT;
