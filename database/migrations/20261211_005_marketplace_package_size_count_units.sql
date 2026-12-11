BEGIN;

-- Pharmaceutical pack sizes are count-based as well as volume/weight-based.
-- Keep these values on the purchasable variant while strength remains on the
-- parent product (e.g. one 500 mg product with 20-tablet and 50-tablet packs).
UPDATE public.product_attribute_definitions
SET validation = jsonb_set(
      COALESCE(validation, '{}'::jsonb),
      '{allowUnits}',
      (
        SELECT jsonb_agg(unit ORDER BY ordinal)
        FROM (
          SELECT DISTINCT unit, ordinal
          FROM jsonb_array_elements_text(
            COALESCE(validation->'allowUnits', '[]'::jsonb)
          ) WITH ORDINALITY AS existing(unit, ordinal)
          UNION
          SELECT unit, 100 + ordinal
          FROM unnest(ARRAY[
            'tablets',
            'capsules',
            'sachets',
            'pieces',
            'packs',
            'doses'
          ]::text[]) WITH ORDINALITY AS added(unit, ordinal)
        ) units
      ),
      TRUE
    ),
    updated_at = NOW()
WHERE attribute_key = 'package_size'
  AND scope = 'system'
  AND data_type = 'measurement'
  AND is_active IS TRUE;

COMMIT;
