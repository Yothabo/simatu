BEGIN;

-- Pharmaceuticals is a general-audience destination. Regulated products are
-- controlled individually; hiding the whole category would hide safe products.
INSERT INTO public.marketplace_categories
  (name, slug, description, sort_order, audience_policy, is_active, publication_status, published_at)
SELECT
  'Pharmaceuticals',
  'pharmaceuticals',
  'Pharmacy, healthcare and regulated medical products.',
  COALESCE(MAX(sort_order), 0) + 1,
  'general',
  TRUE,
  'published',
  NOW()
FROM public.marketplace_categories
ON CONFLICT (slug) DO NOTHING;

-- Broad customer-facing pharmacy families. No discovery tile is inserted here:
-- the Moodboard remains an independently managed 64-position layout.
INSERT INTO public.marketplace_subcategories
  (marketplace_category_id, name, slug, description, sort_order, is_active, publication_status, published_at)
SELECT c.id, v.name, v.slug, v.description, v.sort_order, TRUE, 'published', NOW()
FROM public.marketplace_categories c
CROSS JOIN (VALUES
  ('Skin Care & Dermatology', 'skin-care-dermatology', 'Skincare, dermatology and topical care products.', 1),
  ('Pain & Fever Relief', 'pain-fever-relief', 'Products for pain and fever management.', 2),
  ('Cold, Flu & Allergy', 'cold-flu-allergy', 'Cold, flu, respiratory and allergy care products.', 3),
  ('Digestive & Gut Health', 'digestive-gut-health', 'Digestive, bowel and haemorrhoid care products.', 4),
  ('Vitamins & Supplements', 'vitamins-supplements', 'Vitamins, minerals and nutritional supplements.', 5),
  ('Oral & Dental Care', 'oral-dental-care', 'Oral hygiene and dental care products.', 6),
  ('Ear & Eye Care', 'ear-eye-care', 'Ear and eye care products.', 7),
  ('Hair & Scalp Treatments', 'hair-scalp-treatments', 'Medicated hair and scalp care products.', 8),
  ('First Aid & Wound Care', 'first-aid-wound-care', 'First aid, dressings and wound care supplies.', 9),
  ('Women''s & Reproductive Health', 'womens-reproductive-health', 'Women''s health and reproductive care products.', 10),
  ('Baby & Children''s Health', 'baby-childrens-health', 'Health and care products for babies and children.', 11),
  ('Smoking Cessation', 'smoking-cessation', 'Smoking cessation and nicotine replacement products.', 12),
  ('Medical Devices & Diagnostics', 'medical-devices-diagnostics', 'Medical devices, diagnostics and monitoring supplies.', 13)
) AS v(name, slug, description, sort_order)
WHERE c.slug = 'pharmaceuticals'
ON CONFLICT (marketplace_category_id, slug) DO NOTHING;

-- The marketplace API already uses scope='marketplace'. The live database
-- retained an older scope CHECK that omitted it; align that CHECK with the
-- established owner constraint without changing existing rows.
ALTER TABLE public.product_attribute_definitions
  DROP CONSTRAINT IF EXISTS product_attribute_definitions_scope_check;

ALTER TABLE public.product_attribute_definitions
  ADD CONSTRAINT product_attribute_definitions_scope_check
  CHECK (scope IN ('system', 'store', 'product', 'marketplace'));

-- Category/subcategory attribute bindings reference reusable system-level
-- definitions. Product values continue to use marketplace_product_attribute_values.
CREATE TABLE IF NOT EXISTS public.marketplace_attribute_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_category_id UUID NOT NULL
    REFERENCES public.marketplace_categories(id) ON DELETE CASCADE,
  marketplace_subcategory_id UUID,
  definition_id UUID NOT NULL
    REFERENCES public.product_attribute_definitions(id) ON DELETE RESTRICT,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  is_filterable BOOLEAN NOT NULL DEFAULT FALSE,
  show_on_card BOOLEAN NOT NULL DEFAULT FALSE,
  show_in_detail BOOLEAN NOT NULL DEFAULT TRUE,
  is_variant_defining BOOLEAN NOT NULL DEFAULT FALSE,
  validation_override JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(validation_override) = 'object'),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT marketplace_attribute_rules_subcategory_category_fkey
    FOREIGN KEY (marketplace_subcategory_id, marketplace_category_id)
    REFERENCES public.marketplace_subcategories(id, marketplace_category_id)
    ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_attribute_rules_category_definition_unique
  ON public.marketplace_attribute_rules (marketplace_category_id, definition_id)
  WHERE marketplace_subcategory_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_attribute_rules_subcategory_definition_unique
  ON public.marketplace_attribute_rules (marketplace_subcategory_id, definition_id)
  WHERE marketplace_subcategory_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS marketplace_attribute_rules_resolve_idx
  ON public.marketplace_attribute_rules
    (marketplace_category_id, marketplace_subcategory_id, is_active, sort_order);

ALTER TABLE public.marketplace_attribute_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_attribute_rules FROM PUBLIC, anon, authenticated;

-- Shared definitions are global and typed. Subcategory rules refine applicability;
-- they do not weaken product-safety or regulatory controls.
INSERT INTO public.product_attribute_definitions
  (attribute_key, label, data_type, scope, validation, is_required, sort_order, is_active)
VALUES
  ('brand', 'Brand', 'text', 'system', '{"maxLength":120}'::jsonb, FALSE, 10, TRUE),
  ('product_identity', 'Product identity', 'text', 'system', '{"maxLength":200}'::jsonb, TRUE, 20, TRUE),
  ('package_size', 'Package size', 'measurement', 'system', '{"allowUnits":["ml","l","g","kg","mg","mcg","units"]}'::jsonb, FALSE, 30, TRUE),
  ('dosage_form', 'Dosage form', 'select', 'system', '{"options":["tablet","capsule","cream","ointment","gel","lotion","serum","drops","spray","shampoo","suppository","gum","liquid","device","other"]}'::jsonb, FALSE, 40, TRUE),
  ('strength', 'Strength', 'text', 'system', '{"maxLength":120}'::jsonb, FALSE, 50, TRUE),
  ('active_ingredients', 'Active ingredients', 'multi_select', 'system', '{"verifiedOnly":true}'::jsonb, FALSE, 60, TRUE),
  ('regulatory_classification', 'Regulatory classification', 'select', 'system', '{"values":["not_assessed","general_sale","complementary_medicine","scheduled_medicine","medical_device","cosmetic","other"]}'::jsonb, TRUE, 70, TRUE),
  ('medicine_schedule', 'Medicine schedule', 'select', 'system', '{"values":["not_assessed","unscheduled","schedule_0","schedule_1","schedule_2","schedule_3","schedule_4","schedule_5","schedule_6","schedule_7","schedule_8","not_applicable"]}'::jsonb, TRUE, 80, TRUE),
  ('prescription_required', 'Prescription required', 'boolean', 'system', '{}'::jsonb, TRUE, 90, TRUE),
  ('minimum_purchase_age', 'Minimum purchase age', 'number', 'system', '{"minimum":0,"maximum":120,"integer":true}'::jsonb, FALSE, 100, TRUE),
  ('sale_eligibility', 'Sale eligibility', 'select', 'system', '{"values":["not_reviewed","eligible","restricted","prescription_only","not_for_sale"]}'::jsonb, TRUE, 110, TRUE),
  ('regulatory_registration', 'Regulatory registration', 'text', 'system', '{"verifiedOnly":true,"maxLength":120}'::jsonb, FALSE, 120, TRUE),
  ('skin_type', 'Skin type', 'multi_select', 'system', '{"values":["normal","dry","oily","combination","sensitive","not_applicable"]}'::jsonb, FALSE, 130, TRUE),
  ('route_of_administration', 'Route of administration', 'select', 'system', '{"values":["oral","topical","otic","ophthalmic","nasal","inhaled","other","not_applicable"]}'::jsonb, FALSE, 140, TRUE),
  ('device_classification', 'Medical device classification', 'text', 'system', '{"verifiedOnly":true,"maxLength":120}'::jsonb, FALSE, 150, TRUE)
ON CONFLICT (attribute_key) WHERE scope = 'system'
DO UPDATE SET
  label = EXCLUDED.label,
  data_type = EXCLUDED.data_type,
  validation = EXCLUDED.validation,
  sort_order = EXCLUDED.sort_order,
  is_active = TRUE,
  updated_at = NOW();

-- Bind common identity and regulatory fields at category level.
WITH category AS (
  SELECT id FROM public.marketplace_categories WHERE slug = 'pharmaceuticals'
), keys AS (
  SELECT * FROM (VALUES
    ('brand', TRUE, TRUE, 10),
    ('product_identity', TRUE, FALSE, 20),
    ('package_size', FALSE, TRUE, 30),
    ('regulatory_classification', TRUE, TRUE, 40),
    ('medicine_schedule', TRUE, TRUE, 50),
    ('prescription_required', TRUE, TRUE, 60),
    ('minimum_purchase_age', FALSE, TRUE, 70),
    ('sale_eligibility', TRUE, FALSE, 80),
    ('regulatory_registration', FALSE, FALSE, 90)
  ) AS x(attribute_key, required, filterable, sort_order)
)
INSERT INTO public.marketplace_attribute_rules
  (marketplace_category_id, definition_id, is_required, is_filterable, show_on_card, show_in_detail, sort_order)
SELECT c.id, d.id, k.required, k.filterable, (k.attribute_key IN ('brand','package_size')), TRUE, k.sort_order
FROM category c
CROSS JOIN keys k
JOIN public.product_attribute_definitions d
  ON d.attribute_key = k.attribute_key AND d.scope = 'system'
ON CONFLICT DO NOTHING;

-- Add subcategory-specific fields only where they make sense.
WITH category AS (
  SELECT id FROM public.marketplace_categories WHERE slug = 'pharmaceuticals'
), rules AS (
  SELECT * FROM (VALUES
    ('skin-care-dermatology','dosage_form',FALSE,TRUE,10),
    ('skin-care-dermatology','active_ingredients',FALSE,FALSE,20),
    ('skin-care-dermatology','skin_type',FALSE,TRUE,30),
    ('pain-fever-relief','dosage_form',TRUE,TRUE,10),
    ('pain-fever-relief','strength',FALSE,TRUE,20),
    ('cold-flu-allergy','dosage_form',TRUE,TRUE,10),
    ('cold-flu-allergy','strength',FALSE,TRUE,20),
    ('digestive-gut-health','dosage_form',TRUE,TRUE,10),
    ('digestive-gut-health','strength',FALSE,TRUE,20),
    ('vitamins-supplements','dosage_form',TRUE,TRUE,10),
    ('vitamins-supplements','strength',FALSE,TRUE,20),
    ('oral-dental-care','dosage_form',FALSE,TRUE,10),
    ('ear-eye-care','dosage_form',TRUE,TRUE,10),
    ('hair-scalp-treatments','dosage_form',FALSE,TRUE,10),
    ('first-aid-wound-care','dosage_form',FALSE,TRUE,10),
    ('womens-reproductive-health','dosage_form',FALSE,TRUE,10),
    ('baby-childrens-health','dosage_form',FALSE,TRUE,10),
    ('smoking-cessation','dosage_form',TRUE,TRUE,10),
    ('smoking-cessation','strength',FALSE,TRUE,20),
    ('medical-devices-diagnostics','device_classification',TRUE,TRUE,10)
  ) AS x(subcategory_slug, attribute_key, required, filterable, sort_order)
)
INSERT INTO public.marketplace_attribute_rules
  (marketplace_category_id, marketplace_subcategory_id, definition_id, is_required, is_filterable, show_on_card, show_in_detail, sort_order)
SELECT c.id, s.id, d.id, r.required, r.filterable, FALSE, TRUE, r.sort_order
FROM category c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id = c.id
JOIN rules r ON r.subcategory_slug = s.slug
JOIN public.product_attribute_definitions d
  ON d.attribute_key = r.attribute_key AND d.scope = 'system'
ON CONFLICT DO NOTHING;

COMMENT ON TABLE public.marketplace_attribute_rules IS
  'Category and subcategory rules resolving reusable typed marketplace product attributes.';

COMMIT;
