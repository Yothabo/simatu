BEGIN;

-- Record every marketplace order/payment state transition at the database
-- boundary so admin API changes and scheduled reservation expiry are covered.
CREATE OR REPLACE FUNCTION public.capture_marketplace_order_state_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
  actor_email TEXT;
  actor_admin_id UUID;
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
        'cancellation_reason', NEW.cancellation_reason
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_order_state_activity
  ON public.marketplace_orders;

CREATE TRIGGER marketplace_order_state_activity
  AFTER UPDATE OF status, payment_status
  ON public.marketplace_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.capture_marketplace_order_state_activity();

REVOKE ALL ON FUNCTION public.capture_marketplace_order_state_activity()
  FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.capture_marketplace_order_state_activity() IS
  'Append an administrator activity record for marketplace order/payment state transitions, including system-driven reservation expiry.';

COMMIT;
