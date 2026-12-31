-- Bring the live Home & Property taxonomy in line with the canonical
-- service catalogue. These entries are provider-performed building services.

BEGIN;

INSERT INTO public.moodboard_subcategories
  (category_id, slug, name, description, image_url, image_alt_text,
   sort_order, is_active, publication_status)
SELECT
  category.id,
  items.slug,
  items.name,
  items.description,
  'https://picsum.photos/seed/simatu-home-property-' || items.slug || '/900/900',
  items.name,
  items.sort_order,
  true,
  'published'
FROM public.moodboard_categories AS category
CROSS JOIN (VALUES
  ('bricklaying-and-blockwork', 'Bricklaying And Blockwork',
   'Bricklaying, blockwork, masonry walls, boundary walls and structural wall construction.', 110),
  ('internal-wall-construction', 'Internal Wall Construction',
   'Construction and alteration of internal masonry walls, room divisions and non-structural partitions.', 120),
  ('drywall-and-partitioning', 'Drywall And Partitioning',
   'Drywall, gypsum-board, stud-wall and suspended partition installation, alteration and repair.', 130),
  ('plastering-and-skimming', 'Plastering And Skimming',
   'Interior and exterior plastering, wall rendering, skimming and surface preparation.', 140),
  ('tiling-and-regrouting', 'Tiling And Regrouting',
   'Floor, wall, bathroom, shower, kitchen and outdoor tiling, tile replacement and grouting repairs.', 150),
  ('screeding-and-floor-levelling', 'Screeding And Floor Levelling',
   'Cement screeding, floor preparation, self-levelling compounds and substrate correction.', 160),
  ('flooring-installation-and-repair', 'Flooring Installation And Repair',
   'Installation and repair of laminate, vinyl, hardwood, engineered wood, parquet and epoxy flooring.', 170),
  ('concrete-and-foundations', 'Concrete And Foundations',
   'Concrete work, foundations, slabs, formwork, reinforcement and small-scale concrete repairs.', 180),
  ('building-renovations-and-extensions', 'Building Renovations And Extensions',
   'Residential and commercial building renovations, alterations, extensions and coordinated building work.', 190),
  ('demolition-and-rubble-removal', 'Demolition And Rubble Removal',
   'Controlled non-hazardous demolition, strip-outs, site clearing and construction rubble removal.', 200),
  ('ceilings-and-insulation', 'Ceilings And Insulation',
   'Ceiling installation and repairs, bulkheads, cornices, roof-space insulation and thermal upgrades.', 210),
  ('glazing-and-aluminium', 'Glazing And Aluminium',
   'Glass replacement, window and door glazing, aluminium frames, shopfronts and related repairs.', 220)
) AS items(slug, name, description, sort_order)
WHERE category.slug = 'home-property'
ON CONFLICT (category_id, slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  image_alt_text = EXCLUDED.image_alt_text,
  sort_order = EXCLUDED.sort_order,
  is_active = true,
  publication_status = 'published',
  updated_at = now();

COMMIT;
