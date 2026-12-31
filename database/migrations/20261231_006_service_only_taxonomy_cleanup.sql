-- Keep the canonical Moodboard taxonomy strictly service-oriented.
-- Remove misplaced Culture entries after confirming no content-media references remain.

BEGIN;

UPDATE public.moodboard_categories
SET name = 'Culture',
    description = 'Cultural services, traditional craftsmanship and heritage expertise.',
    updated_at = now()
WHERE slug = 'african-traditional';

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
   'Client-commissioned traditional craft design and making.'),
  ('african-textile-craft', 'Custom African Textile Work',
   'Client-commissioned African textile design, alteration and repair.')
) AS changes(slug, name, description)
  ON true
WHERE subcategory.category_id = category.id
  AND category.slug = 'african-traditional'
  AND subcategory.slug = changes.slug;

COMMIT;
