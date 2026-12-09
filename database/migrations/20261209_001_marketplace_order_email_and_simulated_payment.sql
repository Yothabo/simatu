BEGIN;

ALTER TABLE public.marketplace_orders
  ADD COLUMN IF NOT EXISTS customer_email TEXT,
  ADD COLUMN IF NOT EXISTS confirmation_email_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS confirmation_email_id TEXT,
  ADD COLUMN IF NOT EXISTS confirmation_email_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS confirmation_email_error TEXT;

UPDATE public.marketplace_orders
SET customer_email = 'legacy-order-no-email@invalid.example'
WHERE customer_email IS NULL;

ALTER TABLE public.marketplace_orders
  ALTER COLUMN customer_email SET NOT NULL;

ALTER TABLE public.marketplace_orders
  DROP CONSTRAINT IF EXISTS marketplace_orders_confirmation_email_status_check;

ALTER TABLE public.marketplace_orders
  ADD CONSTRAINT marketplace_orders_confirmation_email_status_check
  CHECK (confirmation_email_status IN ('pending', 'sent', 'failed', 'not_configured'));

ALTER TABLE public.marketplace_orders
  DROP CONSTRAINT IF EXISTS marketplace_orders_customer_email_check;

ALTER TABLE public.marketplace_orders
  ADD CONSTRAINT marketplace_orders_customer_email_check
  CHECK (customer_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$');

CREATE TABLE IF NOT EXISTS public.marketplace_payment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.marketplace_orders(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (provider IN ('simulated', 'stripe')),
  provider_reference TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'ZAR',
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed')),
  is_test_data BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT marketplace_payment_attempts_provider_reference_unique
    UNIQUE (provider, provider_reference)
);

CREATE INDEX IF NOT EXISTS marketplace_payment_attempts_order_idx
  ON public.marketplace_payment_attempts(order_id, created_at DESC);

ALTER TABLE public.marketplace_payment_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_payment_attempts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.require_marketplace_payment_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
  actor_admin_id UUID;
  payment_attempt_id UUID;
  verification_exists BOOLEAN := FALSE;
BEGIN
  IF NEW.payment_status = 'paid'
     AND OLD.payment_status IS DISTINCT FROM NEW.payment_status THEN
    actor_admin_id := NULLIF(current_setting('app.actor_id', true), '')::UUID;

    SELECT EXISTS (
      SELECT 1
      FROM public.marketplace_payment_verifications v
      JOIN public.admins a ON a.id = v.verified_by_admin_id
      WHERE v.order_id = NEW.id
        AND v.verified_amount = NEW.subtotal
        AND v.currency = 'ZAR'
        AND v.verified_by_admin_id = actor_admin_id
        AND a.role = 'super_admin'
        AND a.is_active IS TRUE
    ) INTO verification_exists;

    IF NOT verification_exists THEN
      payment_attempt_id := NULLIF(
        current_setting('app.payment_attempt_id', true), ''
      )::UUID;

      SELECT EXISTS (
        SELECT 1
        FROM public.marketplace_payment_attempts pa
        WHERE pa.id = payment_attempt_id
          AND pa.order_id = NEW.id
          AND pa.provider = 'simulated'
          AND pa.status = 'succeeded'
          AND pa.amount = NEW.subtotal
          AND pa.currency = 'ZAR'
          AND pa.is_test_data IS TRUE
          AND NEW.is_test_data IS TRUE
      ) INTO verification_exists;
    END IF;

    IF NOT verification_exists THEN
      RAISE EXCEPTION 'A verified administrator payment or an authorized test payment attempt is required before marking an order paid.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_payment_attempt_immutable
  ON public.marketplace_payment_attempts;

CREATE TRIGGER marketplace_payment_attempt_immutable
  BEFORE UPDATE OR DELETE ON public.marketplace_payment_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_marketplace_payment_verification_mutation();

REVOKE ALL ON FUNCTION public.require_marketplace_payment_verification()
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.marketplace_payment_attempts IS
  'Append-only provider payment attempts. Simulated attempts are restricted to explicitly enabled non-production checkout and test orders; Stripe attempts will use verified provider events.';

COMMENT ON COLUMN public.marketplace_orders.customer_email IS
  'Customer email used for transactional order confirmation and payment receipt delivery.';

COMMIT;
