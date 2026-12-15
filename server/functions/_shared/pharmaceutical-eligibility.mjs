/**
 * Conservative South African Pharmaceuticals marketplace sale gate.
 *
 * A product is eligible only after an administrator explicitly records an
 * eligible sale decision, confirms it is non-prescription and unscheduled
 * (or Schedule 0), and classifies it as general sale or cosmetic.
 * Nicotine-replacement products remain blocked pending a dedicated legal and
 * dispensing workflow. Missing, malformed or unreviewed attributes fail closed.
 */
export function pharmaceuticalEligibilitySql(productAlias = 'mp') {
  if (!/^[a-z][a-z0-9_]*$/i.test(productAlias)) {
    throw new TypeError('Invalid SQL alias.');
  }
  const attribute = (key, condition) => `EXISTS (
    SELECT 1
    FROM public.marketplace_product_attribute_values pav
    JOIN public.product_attribute_definitions pad ON pad.id = pav.definition_id AND pad.scope = 'system'
    WHERE pav.marketplace_product_id = ${productAlias}.id
      AND pad.attribute_key = '${key}'
      AND ${condition}
  )`;

  return `(
    ${attribute('sale_eligibility', `pav.value = '"eligible"'::jsonb`)}
    AND ${attribute('prescription_required', `pav.value = 'false'::jsonb`)}
    AND (
      ${attribute('medicine_schedule', `pav.value IN ('"unscheduled"'::jsonb, '"schedule_0"'::jsonb)`)}
      OR (
        ${attribute('regulatory_classification', `pav.value = '"cosmetic"'::jsonb`)}
        AND ${attribute('medicine_schedule', `pav.value = '"not_applicable"'::jsonb`)}
      )
    )
    AND ${attribute('regulatory_classification', `pav.value IN ('"general_sale"'::jsonb, '"cosmetic"'::jsonb)`)}
    AND NOT EXISTS (
      SELECT 1 FROM public.marketplace_subcategories pharma_sub
      WHERE pharma_sub.id = ${productAlias}.marketplace_subcategory_id
        AND pharma_sub.slug = 'smoking-cessation'
    )
  )`;
}
