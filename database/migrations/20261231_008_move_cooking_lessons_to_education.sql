-- Cooking instruction is an education service, not a food-catering service.
-- Preserve provider-service references while moving the taxonomy entry.

BEGIN;

INSERT INTO public.moodboard_subcategories
  (category_id, slug, name, description, image_url, image_alt_text,
   sort_order, is_active, publication_status)
SELECT
  category.id,
  'cooking-lessons',
  'Cooking Lessons',
  'One-to-one or group instruction in cooking techniques and meal preparation.',
  'https://picsum.photos/seed/simatu-education-skills-cooking-lessons/900/900',
  'Cooking Lessons',
  90,
  true,
  'published'
FROM public.moodboard_categories AS category
WHERE category.slug = 'education-skills'
ON CONFLICT (category_id, slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  image_alt_text = EXCLUDED.image_alt_text,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

UPDATE public.provider_services AS service
SET category_id = education_category.id,
    subcategory_id = cooking.id,
    updated_at = now()
FROM public.moodboard_subcategories AS old_subcategory
JOIN public.moodboard_categories AS old_category
  ON old_category.id = old_subcategory.category_id
JOIN public.moodboard_categories AS education_category
  ON education_category.slug = 'education-skills'
JOIN public.moodboard_subcategories AS cooking
  ON cooking.category_id = education_category.id
 AND cooking.slug = 'cooking-lessons'
WHERE old_category.slug = 'food-catering'
  AND old_subcategory.slug = 'food-preparation-classes'
  AND service.subcategory_id = old_subcategory.id;

DELETE FROM public.moodboard_subcategories AS old_subcategory
USING public.moodboard_categories AS old_category
WHERE old_subcategory.category_id = old_category.id
  AND old_category.slug = 'food-catering'
  AND old_subcategory.slug = 'food-preparation-classes';

UPDATE public.moodboard_subcategories AS subcategory
SET name = changes.name,
    description = changes.description,
    image_alt_text = changes.name,
    updated_at = now()
FROM public.moodboard_categories AS category
JOIN (VALUES
  ('food-catering', 'baking-for-events', 'Event Baking Service',
   'Baking prepared to a client’s brief for events and private functions.'),
  ('food-catering', 'mobile-food-service', 'Mobile Catering',
   'On-site mobile food preparation and catering for events and locations.')
) AS changes(category_slug, subcategory_slug, name, description)
  ON category.slug = changes.category_slug
WHERE subcategory.category_id = category.id
  AND subcategory.slug = changes.subcategory_slug;

COMMIT;
