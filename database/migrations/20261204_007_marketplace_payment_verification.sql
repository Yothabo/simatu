BEGIN;

-- Manual verification records are separate from order state. A payment can only
-- be recorded as verified by an authenticated platform administrator after
-- attesting that funds were checked against an authoritative source.
CREATE TABLE IF NOT EXISTS public.marketplace_payment_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE
    REFERENCES public.marketplace_orders(id) ON DELETE RESTRICT,
  payment_method TEXT NOT NULL
    CHECK (payment_method IN ('bank_transfer', 'cash', 'other')),
  transaction_reference TEXT NOT NULL
    CHECK (length(trim(transaction_reference)) BETWEEN 3 AND 120),
  verified_amount NUMERIC(12,2) NOT NULL CHECK (verified_amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency = 'ZAR'),
  verification_note TEXT NOT NULL
    CHECK (length(trim(verification_note)) BETWEEN 10 AND 500),
  verified_by_admin_id UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  verified_by_email TEXT NOT NULL
    CHECK (length(trim(verified_by_email)) BETWEEN 3 AND 254),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.marketplace_refund_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE
    REFERENCES public.marketplace_orders(id) ON DELETE RESTRICT,
  refund_method TEXT NOT NULL
    CHECK (refund_method IN ('bank_transfer', 'cash', 'other')),
  refund_reference TEXT NOT NULL
    CHECK (length(trim(refund_reference)) BETWEEN 3 AND 120),
  verified_amount NUMERIC(12,2) NOT NULL CHECK (verified_amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency = 'ZAR'),
  verification_note TEXT NOT NULL
    CHECK (length(trim(verification_note)) BETWEEN 10 AND 500),
  verified_by_admin_id UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  verified_by_email TEXT NOT NULL
    CHECK (length(trim(verified_by_email)) BETWEEN 3 AND 254),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.marketplace_refund_verifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_refund_verifications
  FROM PUBLIC, anon, authenticated;

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_payment_verifications_reference_idx
  ON public.marketplace_payment_verifications(payment_method, lower(trim(transaction_reference)));

ALTER TABLE public.marketplace_payment_verifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_payment_verifications
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.prevent_marketplace_payment_verification_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  RAISE EXCEPTION 'Marketplace payment verification records are immutable.'
    USING ERRCODE = '42501';
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_payment_verification_immutable
  ON public.marketplace_payment_verifications;

CREATE TRIGGER marketplace_payment_verification_immutable
  BEFORE UPDATE OR DELETE ON public.marketplace_payment_verifications
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_marketplace_payment_verification_mutation();

REVOKE ALL ON FUNCTION public.prevent_marketplace_payment_verification_mutation()
  FROM PUBLIC, anon, authenticated;

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_refund_verifications_reference_idx
  ON public.marketplace_refund_verifications(refund_method, lower(trim(refund_reference)));

DROP TRIGGER IF EXISTS marketplace_refund_verification_immutable
  ON public.marketplace_refund_verifications;

CREATE TRIGGER marketplace_refund_verification_immutable
  BEFORE UPDATE OR DELETE ON public.marketplace_refund_verifications
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_marketplace_payment_verification_mutation();

-- A paid transition is only valid when the same authenticated administrator
-- has created an immutable verification record for the exact order total.
CREATE OR REPLACE FUNCTION public.require_marketplace_payment_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
  actor_admin_id UUID;
  verification_exists BOOLEAN;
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
    )
    INTO verification_exists;

    IF actor_admin_id IS NULL OR NOT verification_exists THEN
      RAISE EXCEPTION 'A matching administrator payment verification is required before marking an order paid.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_payment_verification_required
  ON public.marketplace_orders;

CREATE TRIGGER marketplace_payment_verification_required
  BEFORE UPDATE OF payment_status
  ON public.marketplace_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.require_marketplace_payment_verification();

REVOKE ALL ON FUNCTION public.require_marketplace_payment_verification()
  FROM PUBLIC, anon, authenticated;

-- A refunded transition is only valid when the same authenticated
-- administrator records a full refund verified against an authoritative record.
CREATE OR REPLACE FUNCTION public.require_marketplace_refund_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
  actor_admin_id UUID;
  verification_exists BOOLEAN;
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
    )
    INTO verification_exists;

    IF actor_admin_id IS NULL OR NOT verification_exists THEN
      RAISE EXCEPTION 'A matching administrator refund verification is required before marking an order refunded.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_refund_verification_required
  ON public.marketplace_orders;

CREATE TRIGGER marketplace_refund_verification_required
  BEFORE UPDATE OF payment_status
  ON public.marketplace_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.require_marketplace_refund_verification();

REVOKE ALL ON FUNCTION public.require_marketplace_refund_verification()
  FROM PUBLIC, anon, authenticated;

-- Include the verification record identifier in the existing order-state audit
-- event so the payment attestation and paid transition can be correlated.
CREATE OR REPLACE FUNCTION public.capture_marketplace_order_state_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
  actor_email TEXT;
  actor_admin_id UUID;
  payment_verification_id UUID;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status
     OR OLD.payment_status IS DISTINCT FROM NEW.payment_status THEN
    actor_email := COALESCE(
      NULLIF(current_setting('app.actor_email', true), ''),
      'system'
    );
    actor_admin_id := NULLIF(
      current_setting('app.actor_id', true),
      ''
    )::UUID;
    payment_verification_id := NULLIF(
      current_setting('app.payment_verification_id', true),
      ''
    )::UUID;

    INSERT INTO public.admin_activity_log (
      event_type,
      entity_type,
      entity_id,
      description,
      actor_email,
      metadata
    )
    VALUES (
      'marketplace.order_state_changed',
      'order',
      NEW.id,
      format('Marketplace order %s state changed.', NEW.order_number),
      actor_email,
      jsonb_build_object(
        'source', CASE WHEN actor_admin_id IS NULL THEN 'system' ELSE 'admin_api' END,
        'actor_admin_id', actor_admin_id,
        'order_number', NEW.order_number,
        'previous_status', OLD.status,
        'new_status', NEW.status,
        'previous_payment_status', OLD.payment_status,
        'new_payment_status', NEW.payment_status,
        'payment_verification_id', payment_verification_id,
        'refund_verification_id', NULLIF(current_setting('app.refund_verification_id', true), '')::UUID,
        'cancellation_reason', NEW.cancellation_reason
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.capture_marketplace_order_state_activity()
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.marketplace_payment_verifications IS
  'Append-only manual payment verification attestations for Simatu marketplace orders. Each record captures the verifying administrator, transaction reference, amount and verification method.';

COMMENT ON TABLE public.marketplace_refund_verifications IS
  'Append-only full-refund verification attestations for Simatu marketplace orders, recorded only after the refund is confirmed against an authoritative financial record.';

COMMIT;
