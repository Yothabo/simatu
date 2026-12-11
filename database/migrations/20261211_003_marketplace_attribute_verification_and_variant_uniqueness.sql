BEGIN;

-- Immutable audit trail for attributes that must be independently verified
-- before they can be shown to customers. A changed value no longer matches the
-- latest verified snapshot and is automatically withheld until re-verified.
CREATE TABLE IF NOT EXISTS public.marketplace_attribute_verification_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_product_id UUID NOT NULL
    REFERENCES public.marketplace_products(id) ON DELETE RESTRICT,
  marketplace_variant_id UUID,
  definition_id UUID NOT NULL
    REFERENCES public.product_attribute_definitions(id) ON DELETE RESTRICT,
  owner_scope TEXT NOT NULL CHECK (owner_scope IN ('product', 'variant')),
  value_snapshot JSONB NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('verified', 'rejected')),
  -- Retain the actor ID as an immutable audit snapshot, even if the auth user is later removed.
  verifier_id UUID,
  verifier_email TEXT,
  evidence_reference TEXT NOT NULL CHECK (length(trim(evidence_reference)) BETWEEN 3 AND 2048),
  notes TEXT CHECK (notes IS NULL OR length(notes) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT marketplace_attribute_verification_owner_valid CHECK (
    (owner_scope = 'product' AND marketplace_variant_id IS NULL)
    OR (owner_scope = 'variant' AND marketplace_variant_id IS NOT NULL)
  ),
  CONSTRAINT marketplace_attribute_verification_variant_product_fkey
    FOREIGN KEY (marketplace_variant_id, marketplace_product_id)
    REFERENCES public.marketplace_product_variants(id, marketplace_product_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS marketplace_attribute_verification_product_latest_idx
  ON public.marketplace_attribute_verification_events
    (marketplace_product_id, definition_id, created_at DESC);
CREATE INDEX IF NOT EXISTS marketplace_attribute_verification_variant_latest_idx
  ON public.marketplace_attribute_verification_events
    (marketplace_variant_id, definition_id, created_at DESC)
  WHERE marketplace_variant_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.prevent_marketplace_variant_option_duplicates()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.marketplace_product_id::text, 0));

  IF NEW.is_active IS TRUE AND EXISTS (
    SELECT 1
    FROM public.marketplace_product_variants existing
    WHERE existing.marketplace_product_id = NEW.marketplace_product_id
      AND existing.is_active IS TRUE
      AND existing.options = NEW.options
      AND existing.id IS DISTINCT FROM NEW.id
  ) THEN
    RAISE EXCEPTION 'An active variant with this option combination already exists.'
      USING ERRCODE = '23505';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_variant_option_combination_unique
  ON public.marketplace_product_variants;
CREATE TRIGGER marketplace_variant_option_combination_unique
  BEFORE INSERT OR UPDATE OF marketplace_product_id, options, is_active
  ON public.marketplace_product_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_marketplace_variant_option_duplicates();


CREATE OR REPLACE FUNCTION public.reject_marketplace_attribute_verification_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION 'Marketplace attribute verification events are append-only.'
    USING ERRCODE = '23514';
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_attribute_verification_events_append_only
  ON public.marketplace_attribute_verification_events;
CREATE TRIGGER marketplace_attribute_verification_events_append_only
  BEFORE UPDATE OR DELETE ON public.marketplace_attribute_verification_events
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_marketplace_attribute_verification_mutation();

REVOKE ALL ON FUNCTION public.reject_marketplace_attribute_verification_mutation() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.marketplace_attribute_verification_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_attribute_verification_events FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_marketplace_variant_option_duplicates() FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.marketplace_attribute_verification_events IS
  'Append-only decisions and evidence for regulated or otherwise verified-only marketplace attribute values.';
COMMENT ON FUNCTION public.prevent_marketplace_variant_option_duplicates() IS
  'Serializes variant writes per parent product and prevents duplicate active option combinations independently of SKU.';

COMMIT;
