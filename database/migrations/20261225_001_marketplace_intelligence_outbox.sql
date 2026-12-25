BEGIN;

-- Marketplace transactions write event intent here. A separate publisher
-- relays committed rows to the independent Intelligence database.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA private TO postgres;

CREATE TABLE private.marketplace_intelligence_outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  source text NOT NULL DEFAULT 'simatu-marketplace'
    CHECK (source = 'simatu-marketplace'),
  event_type text NOT NULL CHECK (event_type IN (
    'order.created',
    'order.paid',
    'order.cancelled',
    'inventory.availability_changed'
  )),
  schema_version smallint NOT NULL DEFAULT 1 CHECK (schema_version = 1),
  occurred_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  correlation_id uuid NOT NULL,
  session_key uuid,
  payload jsonb NOT NULL CHECK (pg_catalog.jsonb_typeof(payload) = 'object'),
  delivery_status text NOT NULL DEFAULT 'pending'
    CHECK (delivery_status IN ('pending', 'processing', 'published', 'retry', 'dead_lettered')),
  attempt_count smallint NOT NULL DEFAULT 0 CHECK (attempt_count BETWEEN 0 AND 8),
  next_attempt_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  claim_token uuid,
  locked_until timestamptz,
  published_at timestamptz,
  last_error_code text CHECK (last_error_code IS NULL OR last_error_code ~ '^[A-Z0-9_]{1,64}$'),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT marketplace_intelligence_outbox_event_unique UNIQUE (source, event_id),
  CONSTRAINT marketplace_intelligence_outbox_claim_state CHECK (
    (delivery_status = 'processing' AND claim_token IS NOT NULL AND locked_until IS NOT NULL)
    OR
    (delivery_status <> 'processing' AND claim_token IS NULL AND locked_until IS NULL)
  ),
  CONSTRAINT marketplace_intelligence_outbox_published_state CHECK (
    (delivery_status = 'published' AND published_at IS NOT NULL)
    OR
    (delivery_status <> 'published' AND published_at IS NULL)
  )
);

CREATE INDEX marketplace_intelligence_outbox_pending_idx
  ON private.marketplace_intelligence_outbox (next_attempt_at, created_at)
  WHERE delivery_status IN ('pending', 'retry');

CREATE INDEX marketplace_intelligence_outbox_expired_claim_idx
  ON private.marketplace_intelligence_outbox (locked_until, created_at)
  WHERE delivery_status = 'processing';

ALTER TABLE private.marketplace_intelligence_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.marketplace_intelligence_outbox FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.marketplace_intelligence_outbox
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE private.marketplace_intelligence_outbox TO postgres;
GRANT USAGE, SELECT ON SEQUENCE private.marketplace_intelligence_outbox_id_seq TO postgres;

CREATE OR REPLACE FUNCTION private.enqueue_marketplace_intelligence_order_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.is_test_data IS TRUE OR NEW.test_batch_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO private.marketplace_intelligence_outbox
      (event_type, correlation_id, payload)
    VALUES (
      'order.created',
      NEW.id,
      pg_catalog.jsonb_build_object(
        'order_id', NEW.id,
        'order_status', NEW.status
      )
    );
    RETURN NEW;
  END IF;

  IF NEW.payment_status IS DISTINCT FROM OLD.payment_status
     AND NEW.payment_status = 'paid' THEN
    INSERT INTO private.marketplace_intelligence_outbox
      (event_type, correlation_id, payload)
    VALUES (
      'order.paid',
      NEW.id,
      pg_catalog.jsonb_build_object(
        'order_id', NEW.id,
        'order_status', 'paid'
      )
    );
  ELSIF NEW.status IS DISTINCT FROM OLD.status
        AND NEW.status = 'cancelled' THEN
    INSERT INTO private.marketplace_intelligence_outbox
      (event_type, correlation_id, payload)
    VALUES (
      'order.cancelled',
      NEW.id,
      pg_catalog.jsonb_build_object(
        'order_id', NEW.id,
        'order_status', 'cancelled'
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER marketplace_order_intelligence_outbox
  AFTER INSERT OR UPDATE OF status, payment_status
  ON public.marketplace_orders
  FOR EACH ROW
  EXECUTE FUNCTION private.enqueue_marketplace_intelligence_order_event();

CREATE OR REPLACE FUNCTION private.enqueue_marketplace_intelligence_inventory_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_is_test_data boolean;
  v_test_batch_id text;
  v_new_state text;
  v_old_state text;
BEGIN
  SELECT p.is_test_data, p.test_batch_id
    INTO v_is_test_data, v_test_batch_id
    FROM public.marketplace_products AS p
   WHERE p.id = NEW.marketplace_product_id;

  IF v_is_test_data IS TRUE OR v_test_batch_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  v_new_state := CASE
    WHEN NEW.on_hand_quantity - NEW.reserved_quantity > 0 THEN 'available'
    ELSE 'unavailable'
  END;

  IF TG_OP = 'UPDATE' THEN
    v_old_state := CASE
      WHEN OLD.on_hand_quantity - OLD.reserved_quantity > 0 THEN 'available'
      ELSE 'unavailable'
    END;

    IF v_old_state = v_new_state THEN
      RETURN NEW;
    END IF;
  END IF;

  INSERT INTO private.marketplace_intelligence_outbox
    (event_type, correlation_id, payload)
  VALUES (
    'inventory.availability_changed',
    NEW.marketplace_product_id,
    pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'offering_type', 'product',
      'offering_id', NEW.marketplace_product_id,
      'availability_state', v_new_state,
      'variant_id', NEW.marketplace_variant_id
    ))
  );

  RETURN NEW;
END;
$function$;

CREATE TRIGGER marketplace_inventory_intelligence_outbox
  AFTER INSERT OR UPDATE OF on_hand_quantity, reserved_quantity
  ON public.marketplace_inventory_balances
  FOR EACH ROW
  EXECUTE FUNCTION private.enqueue_marketplace_intelligence_inventory_event();

REVOKE ALL ON FUNCTION private.enqueue_marketplace_intelligence_order_event()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION private.enqueue_marketplace_intelligence_inventory_event()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.enqueue_marketplace_intelligence_order_event() TO postgres;
GRANT EXECUTE ON FUNCTION private.enqueue_marketplace_intelligence_inventory_event() TO postgres;

COMMENT ON TABLE private.marketplace_intelligence_outbox IS
  'Private transactional outbox for non-PII marketplace lifecycle events destined for the independent Simatu Intelligence service.';

COMMENT ON FUNCTION private.enqueue_marketplace_intelligence_order_event() IS
  'Atomically records order creation, payment and cancellation events; synthetic test orders are excluded.';

COMMENT ON FUNCTION private.enqueue_marketplace_intelligence_inventory_event() IS
  'Atomically records product availability state transitions; synthetic test products are excluded.';

COMMIT;
