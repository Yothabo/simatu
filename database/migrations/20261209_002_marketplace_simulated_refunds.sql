BEGIN;

CREATE TABLE IF NOT EXISTS public.marketplace_refund_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.marketplace_orders(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (provider IN ('simulated', 'stripe')),
  provider_reference TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency = 'ZAR'),
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed')),
  is_test_data BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT marketplace_refund_attempts_provider_reference_unique
    UNIQUE (provider, provider_reference)
);

CREATE INDEX IF NOT EXISTS marketplace_refund_attempts_order_idx
  ON public.marketplace_refund_attempts(order_id, created_at DESC);

ALTER TABLE public.marketplace_refund_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_refund_attempts
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS marketplace_refund_attempt_immutable
  ON public.marketplace_refund_attempts;

CREATE TRIGGER marketplace_refund_attempt_immutable
  BEFORE UPDATE OR DELETE ON public.marketplace_refund_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_marketplace_payment_verification_mutation();

CREATE OR REPLACE FUNCTION public.require_marketplace_refund_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
  actor_admin_id UUID;
  refund_attempt_id UUID;
  verification_exists BOOLEAN := FALSE;
BEGIN
  IF NEW.payment_status = 'refunded'
     AND OLD.payment_status IS DISTINCT FROM NEW.payment_status THEN
    actor_admin_id := NULLIF(current_setting('app.actor_id', true), '')::UUID;

    SELECT EXISTS (
      SELECT 1
      FROM public.marketplace_refund_verifications v
      JOIN public.admins a ON a.id = v.verified_by_admin_id
      WHERE v.order_id = NEW.id
        AND v.verified_amount = NEW.subtotal
        AND v.currency = 'ZAR'
        AND v.verified_by_admin_id = actor_admin_id
        AND a.role = 'super_admin'
        AND a.is_active IS TRUE
    ) INTO verification_exists;

    IF NOT verification_exists THEN
      refund_attempt_id := NULLIF(
        current_setting('app.refund_attempt_id', true), ''
      )::UUID;

      SELECT EXISTS (
        SELECT 1
        FROM public.marketplace_refund_attempts ra
        WHERE ra.id = refund_attempt_id
          AND ra.order_id = NEW.id
          AND ra.provider = 'simulated'
          AND ra.status = 'succeeded'
          AND ra.amount = NEW.subtotal
          AND ra.currency = 'ZAR'
          AND ra.is_test_data IS TRUE
          AND NEW.is_test_data IS TRUE
      ) INTO verification_exists;
    END IF;

    IF NOT verification_exists THEN
      RAISE EXCEPTION 'A verified administrator refund or an authorized simulated test refund is required before marking an order refunded.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.require_marketplace_refund_verification()
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.marketplace_refund_attempts IS
  'Append-only refund provider attempts. Simulated refunds are allowed only for explicitly marked test orders with a successful simulated attempt; the application enforces the Beta-only provider gate and rejects simulated payments in Vercel Production. Stripe refunds require verified provider events.';

COMMIT;
