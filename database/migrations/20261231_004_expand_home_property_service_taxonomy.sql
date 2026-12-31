-- Add construction and property trades that were missing from the canonical
-- service discovery taxonomy. This is an additive taxonomy migration only:
-- it does not create provider records, enable provider onboarding, or activate
-- any category for launch.

BEGIN;

INSERT INTO public.moodboard_subcategories
  (category_id, slug, name, description, image_url, image_alt_text, sort_order, is_active, publication_status)
SELECT
  c.id,
  seed.slug,
  seed.name,
  seed.description,
  seed.image_url,
  seed.image_alt_text,
  seed.sort_order,
  true,
  'published'
FROM public.moodboard_categories c
CROSS JOIN (VALUES
  ('bricklaying-and-blockwork', 'Bricklaying And Blockwork', 'Bricklaying, blockwork, masonry walls, boundary walls and structural wall construction.', 'https://picsum.photos/seed/simatu-home-property-bricklaying-and-blockwork/900/900', 'Bricklaying And Blockwork', 110),
  ('internal-wall-construction', 'Internal Wall Construction', 'Construction and alteration of internal masonry walls, room divisions and non-structural partitions.', 'https://picsum.photos/seed/simatu-home-property-internal-wall-construction/900/900', 'Internal Wall Construction', 120),
  ('drywall-and-partitioning', 'Drywall And Partitioning', 'Drywall, gypsum-board, stud-wall and suspended partition installation, alteration and repair.', 'https://picsum.photos/seed/simatu-home-property-drywall-and-partitioning/900/900', 'Drywall And Partitioning', 130),
  ('plastering-and-skimming', 'Plastering And Skimming', 'Interior and exterior plastering, wall rendering, skimming and surface preparation.', 'https://picsum.photos/seed/simatu-home-property-plastering-and-skimming/900/900', 'Plastering And Skimming', 140),
  ('tiling-and-regrouting', 'Tiling And Regrouting', 'Floor, wall, bathroom, shower, kitchen and outdoor tiling, tile replacement and grouting repairs.', 'https://picsum.photos/seed/simatu-home-property-tiling-and-regrouting/900/900', 'Tiling And Regrouting', 150),
  ('screeding-and-floor-levelling', 'Screeding And Floor Levelling', 'Cement screeding, floor preparation, self-levelling compounds and substrate correction.', 'https://picsum.photos/seed/simatu-home-property-screeding-and-floor-levelling/900/900', 'Screeding And Floor Levelling', 160),
  ('flooring-installation-and-repair', 'Flooring Installation And Repair', 'Installation and repair of laminate, vinyl, hardwood, engineered wood, parquet and epoxy flooring.', 'https://picsum.photos/seed/simatu-home-property-flooring-installation-and-repair/900/900', 'Flooring Installation And Repair', 170),
  ('concrete-and-foundations', 'Concrete And Foundations', 'Concrete work, foundations, slabs, formwork, reinforcement and small-scale concrete repairs.', 'https://picsum.photos/seed/simatu-home-property-concrete-and-foundations/900/900', 'Concrete And Foundations', 180),
  ('building-renovations-and-extensions', 'Building Renovations And Extensions', 'Residential and commercial building renovations, alterations, extensions and coordinated building work.', 'https://picsum.photos/seed/simatu-home-property-building-renovations-and-extensions/900/900', 'Building Renovations And Extensions', 190),
  ('demolition-and-rubble-removal', 'Demolition And Rubble Removal', 'Controlled non-hazardous demolition, strip-outs, site clearing and construction rubble removal.', 'https://picsum.photos/seed/simatu-home-property-demolition-and-rubble-removal/900/900', 'Demolition And Rubble Removal', 200),
  ('ceilings-and-insulation', 'Ceilings And Insulation', 'Ceiling installation and repairs, bulkheads, cornices, roof-space insulation and thermal upgrades.', 'https://picsum.photos/seed/simatu-home-property-ceilings-and-insulation/900/900', 'Ceilings And Insulation', 210),
  ('glazing-and-aluminium', 'Glazing And Aluminium', 'Glass replacement, window and door glazing, aluminium frames, shopfronts and related repairs.', 'https://picsum.photos/seed/simatu-home-property-glazing-and-aluminium/900/900', 'Glazing And Aluminium', 220)
) AS seed(slug, name, description, image_url, image_alt_text, sort_order)
WHERE c.slug = 'home-property'
ON CONFLICT (category_id, slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  image_alt_text = EXCLUDED.image_alt_text,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

COMMIT;
