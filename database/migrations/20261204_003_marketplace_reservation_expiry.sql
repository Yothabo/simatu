BEGIN;

ALTER TABLE public.marketplace_orders
  ADD COLUMN IF NOT EXISTS reservation_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

ALTER TABLE public.marketplace_inventory_reservations
  DROP CONSTRAINT IF EXISTS marketplace_inventory_reservations_status_check;

ALTER TABLE public.marketplace_inventory_reservations
  ADD CONSTRAINT marketplace_inventory_reservations_status_check
  CHECK (status IN ('reserved','committed','released','expired'));

-- Give existing, fully-reserved unpaid orders the same 30-minute hold
-- measured from their original checkout time. Orders without a complete
-- reservation set are deliberately left untouched for manual reconciliation.
UPDATE public.marketplace_orders o
SET reservation_expires_at = o.created_at + INTERVAL '30 minutes'
WHERE o.reservation_expires_at IS NULL
  AND o.payment_status IN ('unpaid','pending','refunded')
  AND o.status NOT IN ('cancelled','delivered','shipped')
  AND EXISTS (
    SELECT 1
    FROM public.marketplace_inventory_reservations r
    WHERE r.order_id = o.id AND r.status = 'reserved'
  )
  AND (
    SELECT COUNT(*)
    FROM public.marketplace_order_items oi
    WHERE oi.order_id = o.id
  ) = (
    SELECT COUNT(*)
    FROM public.marketplace_inventory_reservations r
    WHERE r.order_id = o.id AND r.status = 'reserved'
  );

CREATE INDEX IF NOT EXISTS marketplace_orders_reservation_expiry_idx
  ON public.marketplace_orders(reservation_expires_at, id)
  WHERE reservation_expires_at IS NOT NULL
    AND payment_status IN ('unpaid','pending','refunded')
    AND status NOT IN ('cancelled','delivered','shipped');

CREATE OR REPLACE FUNCTION public.expire_marketplace_inventory_reservations(
  p_limit INTEGER DEFAULT 100,
  p_order_id UUID DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
  order_row RECORD;
  reservation_row RECORD;
  expected_item_count INTEGER;
  reserved_item_count INTEGER;
  balance_id UUID;
  expired_count INTEGER := 0;
BEGIN
  FOR order_row IN
    SELECT o.id
    FROM public.marketplace_orders o
    WHERE o.payment_status IN ('unpaid','pending','refunded')
      AND o.status NOT IN ('cancelled','delivered','shipped')
      AND o.reservation_expires_at IS NOT NULL
      AND o.reservation_expires_at <= now()
      AND (p_order_id IS NULL OR o.id = p_order_id)
    ORDER BY o.reservation_expires_at, o.id
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 100), 500))
    FOR UPDATE OF o SKIP LOCKED
  LOOP
    BEGIN
    SELECT COUNT(*)::INTEGER
      INTO expected_item_count
    FROM public.marketplace_order_items
    WHERE order_id = order_row.id;

    SELECT COUNT(*)::INTEGER
      INTO reserved_item_count
    FROM public.marketplace_inventory_reservations
    WHERE order_id = order_row.id
      AND status = 'reserved';

    IF expected_item_count = 0 OR expected_item_count <> reserved_item_count THEN
      RAISE EXCEPTION
        'Cannot expire marketplace order %: expected % reserved lines, found %.',
        order_row.id, expected_item_count, reserved_item_count
        USING ERRCODE = '23514';
    END IF;

    FOR reservation_row IN
      SELECT id, marketplace_product_id, marketplace_variant_id, quantity
      FROM public.marketplace_inventory_reservations
      WHERE order_id = order_row.id
        AND status = 'reserved'
      ORDER BY marketplace_product_id, marketplace_variant_id NULLS FIRST
      FOR UPDATE
    LOOP
      balance_id := NULL;

      UPDATE public.marketplace_inventory_balances
      SET reserved_quantity = reserved_quantity - reservation_row.quantity,
          updated_at = now()
      WHERE marketplace_product_id = reservation_row.marketplace_product_id
        AND marketplace_variant_id IS NOT DISTINCT FROM reservation_row.marketplace_variant_id
        AND reserved_quantity >= reservation_row.quantity
      RETURNING id INTO balance_id;

      IF balance_id IS NULL THEN
        RAISE EXCEPTION
          'Cannot expire marketplace reservation %: inventory balance is missing or inconsistent.',
          reservation_row.id
          USING ERRCODE = '23514';
      END IF;

      UPDATE public.marketplace_inventory_reservations
      SET status = 'expired',
          updated_at = now()
      WHERE id = reservation_row.id
        AND status = 'reserved';

      INSERT INTO public.marketplace_inventory_movements
        (marketplace_product_id, marketplace_variant_id, movement_type,
         quantity_delta, reserved_delta, source_type, source_id, reason)
      VALUES
        (reservation_row.marketplace_product_id, reservation_row.marketplace_variant_id,
         'reservation_release', 0, -reservation_row.quantity, 'order', order_row.id,
         'Checkout reservation expired after 30 minutes');
    END LOOP;

    UPDATE public.marketplace_orders
    SET status = 'cancelled',
        cancellation_reason = 'reservation_expired',
        updated_at = now()
    WHERE id = order_row.id
      AND payment_status IN ('unpaid','pending','refunded');

    expired_count := expired_count + 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING
        'Skipped expired marketplace order % due to reservation integrity error (%): %',
        order_row.id, SQLSTATE, SQLERRM;
    END;
  END LOOP;

  RETURN expired_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.expire_marketplace_inventory_reservations(INTEGER, UUID)
  FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.expire_marketplace_inventory_reservations(INTEGER, UUID) IS
  'Atomically expires unpaid marketplace orders and releases each reserved stock line with an append-only inventory movement.';

COMMIT;
