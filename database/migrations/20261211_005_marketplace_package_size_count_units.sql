BEGIN;

-- Pharmaceutical pack sizes are count-based as well as volume/weight-based.
-- Keep these values on the purchasable variant while strength remains on the
-- parent product (e.g. one 500 mg product with 20-tablet and 50-tablet packs).
-- Group by unit before aggregation so re-running this migration never adds
-- duplicate entries to the JSON validation list.
UPDATE public.product_attribute_definitions
SET validation = jsonb_set(
      COALESCE(validation, '{}'::jsonb),
      '{allowUnits}',
      (
        SELECT jsonb_agg(unit ORDER BY first_ordinal)
        FROM (
          SELECT unit, MIN(ordinal) AS first_ordinal
          FROM (
            SELECT existing.unit, existing.ordinal
            FROM jsonb_array_elements_text(
              COALESCE(validation->'allowUnits', '[]'::jsonb)
            ) WITH ORDINALITY AS existing(unit, ordinal)
            UNION ALL
            SELECT added.unit, 100 + added.ordinal
            FROM unnest(ARRAY[
              'tablets',
              'capsules',
              'sachets',
              'pieces',
              'packs',
              'doses'
            ]::text[]) WITH ORDINALITY AS added(unit, ordinal)
          ) all_units
          GROUP BY unit
        ) unique_units
      ),
      TRUE
    ),
    updated_at = NOW()
WHERE attribute_key = 'package_size'
  AND scope = 'system'
  AND data_type = 'measurement'
  AND is_active IS TRUE;

COMMIT;
