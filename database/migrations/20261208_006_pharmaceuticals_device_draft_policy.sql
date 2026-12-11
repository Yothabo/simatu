BEGIN;

-- Device classification is marked verified-only. Until the dedicated SAHPRA
-- evidence workflow exists, allow admin-only drafts without that attribute;
-- the shared sale-eligibility policy still blocks medical_device publication
-- and checkout.
UPDATE public.marketplace_attribute_rules r
SET is_required = FALSE,
    updated_at = NOW()
FROM public.product_attribute_definitions d,
     public.marketplace_categories c,
     public.marketplace_subcategories s
WHERE r.definition_id = d.id
  AND r.marketplace_category_id = c.id
  AND r.marketplace_subcategory_id = s.id
  AND c.slug = 'pharmaceuticals'
  AND s.slug = 'medical-devices-diagnostics'
  AND d.attribute_key = 'device_classification'
  AND d.scope = 'system';

COMMIT;
