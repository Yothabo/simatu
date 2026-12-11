BEGIN;

-- Structured skincare attributes: publish factual product specifications while
-- keeping directions, warnings and ingredient claims behind evidence review.
WITH definitions(attribute_key,label,data_type,unit,validation,is_required,sort_order) AS (
  VALUES
    ('sun_protection_factor','Sun protection factor (SPF)','number',NULL::text,'{"minimum":0,"maximum":100,"audience":"public"}'::jsonb,false,150),
    ('directions_for_use','Directions for use','text',NULL,'{"maxLength":2000,"audience":"public","verifiedOnly":true}'::jsonb,false,160),
    ('full_ingredients','Full ingredients','text',NULL,'{"maxLength":5000,"audience":"public","verifiedOnly":true}'::jsonb,false,170)
)
INSERT INTO public.product_attribute_definitions
  (attribute_key,label,data_type,scope,unit,validation,is_required,sort_order,is_active)
SELECT attribute_key,label,data_type,'system',unit,validation,is_required,sort_order,TRUE
FROM definitions
ON CONFLICT (attribute_key) WHERE scope='system'
DO UPDATE SET label=EXCLUDED.label,data_type=EXCLUDED.data_type,unit=EXCLUDED.unit,
              validation=EXCLUDED.validation,is_active=TRUE,updated_at=NOW();

INSERT INTO public.marketplace_attribute_rules
  (marketplace_category_id,marketplace_subcategory_id,definition_id,is_required,
   is_filterable,show_on_card,show_in_detail,is_variant_defining,sort_order,is_active)
SELECT c.id,s.id,d.id,FALSE,
       d.attribute_key='sun_protection_factor',
       FALSE,TRUE,FALSE,d.sort_order,TRUE
FROM public.marketplace_categories c
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug='skin-care-dermatology'
JOIN public.product_attribute_definitions d
  ON d.scope='system'
 AND d.attribute_key IN ('sun_protection_factor','directions_for_use','full_ingredients')
WHERE c.slug='pharmaceuticals'
ON CONFLICT (marketplace_subcategory_id,definition_id) WHERE marketplace_subcategory_id IS NOT NULL
DO UPDATE SET is_required=EXCLUDED.is_required,is_filterable=EXCLUDED.is_filterable,
              show_on_card=EXCLUDED.show_on_card,show_in_detail=EXCLUDED.show_in_detail,
              is_variant_defining=EXCLUDED.is_variant_defining,is_active=TRUE,updated_at=NOW();

-- Enrich only the identified test-database OXY record. Supplier invoice notes
-- remain in the private description column and are never copied to customers.
UPDATE public.marketplace_products
SET public_description =
  'OXY Daily Moisturiser SPF 15 is a daily facial moisturiser in a 100 ml pack. OXY says it helps keep skin soft and moisturised and that its formula includes salicylic acid and tea tree oil, which the brand describes as soothing ingredients that assist with pimples and acne. Apply after cleansing and toning by gently massaging over the face and neck until absorbed. For external use only; avoid contact with eyes. Stop use if irritation occurs. Check the product packaging for the complete ingredient list and current warnings.',
    updated_at=NOW()
WHERE sku='SIM-PHARM-INVOICE-443600'
  AND is_test_data IS TRUE
  AND test_batch_id='marketplace-payment-simulation';

-- Populate factual, non-regulatory customer specifications and evidence-pending
-- fields for the admin to review. verifiedOnly fields stay hidden until an
-- authorised administrator records a verification decision with evidence.
WITH product AS (
  SELECT id FROM public.marketplace_products
  WHERE sku='SIM-PHARM-INVOICE-443600'
    AND is_test_data IS TRUE
    AND test_batch_id='marketplace-payment-simulation'
), values_to_save(attribute_key,value) AS (
  VALUES
    ('dosage_form','"lotion"'::jsonb),
    ('skin_formulation','"lotion"'::jsonb),
    ('sun_protection_factor','15'::jsonb),
    ('active_ingredients','["Salicylic Acid","Tea Tree Oil"]'::jsonb),
    ('intended_use','"Daily facial moisturiser; OXY states that it helps keep skin moisturised and assists with pimples and acne."'::jsonb),
    ('skin_concerns','["acne"]'::jsonb),
    ('directions_for_use','"After cleansing and toning, massage gently over the face and neck until absorbed."'::jsonb),
    ('warnings','"For external use only. Avoid contact with eyes. Stop use if irritation occurs."'::jsonb)
)
INSERT INTO public.marketplace_product_attribute_values
  (marketplace_product_id,definition_id,value)
SELECT p.id,d.id,v.value
FROM product p
JOIN values_to_save v ON TRUE
JOIN public.product_attribute_definitions d
  ON d.scope='system' AND d.attribute_key=v.attribute_key
ON CONFLICT (marketplace_product_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

-- The legacy product has a single purchasable SKU. Keep its stable variant ID
-- and price; attach the confirmed 100 ml pack size to that variant.
UPDATE public.marketplace_product_variants v
SET name='100 ml',
    options=COALESCE(v.options,'{}'::jsonb) || '{"package_size":"100 ml"}'::jsonb,
    updated_at=NOW()
FROM public.marketplace_products p
WHERE v.marketplace_product_id=p.id
  AND p.sku='SIM-PHARM-INVOICE-443600'
  AND p.is_test_data IS TRUE
  AND p.test_batch_id='marketplace-payment-simulation';

INSERT INTO public.marketplace_variant_attribute_values
  (marketplace_product_id,marketplace_variant_id,definition_id,value)
SELECT p.id,v.id,d.id,'"100 ml"'::jsonb
FROM public.marketplace_products p
JOIN public.marketplace_product_variants v ON v.marketplace_product_id=p.id
JOIN public.product_attribute_definitions d
  ON d.scope='system' AND d.attribute_key='package_size'
WHERE p.sku='SIM-PHARM-INVOICE-443600'
  AND p.is_test_data IS TRUE
  AND p.test_batch_id='marketplace-payment-simulation'
ON CONFLICT (marketplace_variant_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

COMMIT;
