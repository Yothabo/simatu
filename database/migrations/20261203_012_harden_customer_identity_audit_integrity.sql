BEGIN;

-- A linked identity and its timestamp are one immutable association.
ALTER TABLE public.marketplace_orders
  ADD CONSTRAINT marketplace_orders_customer_link_pair_valid
  CHECK (
    (customer_id IS NULL AND customer_linked_at IS NULL)
    OR (customer_id IS NOT NULL AND customer_linked_at IS NOT NULL)
  );

CREATE OR REPLACE FUNCTION public.guard_marketplace_order_customer_link()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN
  IF OLD.customer_id IS NOT NULL
     AND NEW.customer_id IS DISTINCT FROM OLD.customer_id THEN
    RAISE EXCEPTION 'Marketplace order customer ownership is immutable.'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.customer_linked_at IS NOT NULL
     AND NEW.customer_linked_at IS DISTINCT FROM OLD.customer_linked_at THEN
    RAISE EXCEPTION 'Marketplace order customer-link timestamp is immutable.'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.customer_id IS NULL AND NEW.customer_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.customer_accounts ca
      WHERE ca.id = NEW.customer_id
        AND ca.account_status = 'active'
    ) THEN
      RAISE EXCEPTION 'An active customer account is required.'
        USING ERRCODE = '23503';
    END IF;
    NEW.customer_linked_at := COALESCE(NEW.customer_linked_at, NOW());
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_orders_customer_link_guard
  ON public.marketplace_orders;
CREATE TRIGGER marketplace_orders_customer_link_guard
  BEFORE UPDATE OF customer_id, customer_linked_at
  ON public.marketplace_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_marketplace_order_customer_link();

-- Consent and transaction-claim evidence is append-only at the database layer.
CREATE OR REPLACE FUNCTION public.reject_customer_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION 'Customer audit records are append-only.'
    USING ERRCODE = '23514';
END;
$function$;

CREATE TRIGGER customer_consent_events_append_only
  BEFORE UPDATE OR DELETE ON public.customer_consent_events
  FOR EACH ROW EXECUTE FUNCTION public.reject_customer_audit_mutation();

CREATE TRIGGER customer_transaction_claims_append_only
  BEFORE UPDATE OR DELETE ON public.customer_transaction_claims
  FOR EACH ROW EXECUTE FUNCTION public.reject_customer_audit_mutation();

COMMIT;
