-- Keep the canonical Moodboard taxonomy strictly service-oriented.
-- Reassign any provider services before removing the two misplaced/ambiguous
-- Culture entries so the composite taxonomy foreign key remains valid.

BEGIN;

UPDATE public.moodboard_categories
SET name = 'Culture',
    description = 'Cultural services, traditional craftsmanship and heritage expertise.',
    updated_at = now()
WHERE slug = 'african-traditional';

-- Handyman work belongs under Home & Property.
UPDATE public.provider_services AS service
SET category_id = home_category.id,
    subcategory_id = home_handyman.id,
    updated_at = now()
FROM public.moodboard_subcategories AS old_subcategory
JOIN public.moodboard_categories AS old_category
  ON old_category.id = old_subcategory.category_id
JOIN public.moodboard_categories AS home_category
  ON home_category.slug = 'home-property'
JOIN public.moodboard_subcategories AS home_handyman
  ON home_handyman.category_id = home_category.id
 AND home_handyman.slug = 'handyman-callouts'
WHERE old_category.slug = 'african-traditional'
  AND old_subcategory.slug = 'handyman-services'
  AND service.subcategory_id = old_subcategory.id;

-- The broad "Handiwork" label is replaced by the specific commissioned craft
-- service. Preserve any existing provider-service references during the move.
UPDATE public.provider_services AS service
SET category_id = craft.category_id,
    subcategory_id = craft.id,
    updated_at = now()
FROM public.moodboard_subcategories AS old_subcategory
JOIN public.moodboard_categories AS old_category
  ON old_category.id = old_subcategory.category_id
JOIN public.moodboard_subcategories AS craft
  ON craft.category_id = old_category.id
 AND craft.slug = 'traditional-craft-commissions'
WHERE old_category.slug = 'african-traditional'
  AND old_subcategory.slug = 'handiwork'
  AND service.subcategory_id = old_subcategory.id;

DELETE FROM public.moodboard_subcategories old_subcategory
USING public.moodboard_categories category
WHERE old_subcategory.category_id = category.id
  AND category.slug = 'african-traditional'
  AND old_subcategory.slug IN ('handyman-services', 'handiwork');

UPDATE public.moodboard_subcategories AS subcategory
SET name = changes.name,
    description = changes.description,
    image_alt_text = changes.name,
    updated_at = now()
FROM public.moodboard_categories AS category
JOIN (VALUES
  ('traditional-tailoring', 'Traditional Clothing Tailoring',
   'Client-requested tailoring, fitting and alterations for traditional clothing.'),
  ('traditional-wear-design-and-made-to-measure-manufacturing', 'Cultural Wear Design & Tailoring',
   'Design and made-to-measure tailoring of cultural attire commissioned by clients.'),
  ('beadwork', 'Custom Beadwork',
   'Beadwork designed, repaired or made to a client commission.'),
  ('traditional-craft-commissions', 'Traditional Craft Commissions',
   'Client-commissioned traditional craft design and making; no ready-made goods listings.'),
  ('african-textile-craft', 'Custom African Textile Work',
   'Client-commissioned African textile design, alteration and repair.')
) AS changes(slug, name, description)
  ON true
WHERE subcategory.category_id = category.id
  AND category.slug = 'african-traditional'
  AND subcategory.slug = changes.slug;

COMMIT;
