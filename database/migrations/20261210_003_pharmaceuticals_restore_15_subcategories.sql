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

COMMIT;
