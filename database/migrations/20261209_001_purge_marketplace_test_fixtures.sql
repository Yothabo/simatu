-- Remove synthetic marketplace fixtures from the live catalogue and commerce history.
-- Legacy store-owned products and their uploaded Storage objects are intentionally untouched.
-- The inventory movement ledger is append-only; only movements linked to explicitly
-- flagged test products are purged, with its guard trigger disabled inside this transaction.
BEGIN;

CREATE TEMP TABLE _simatu_test_product_ids ON COMMIT DROP AS
SELECT id FROM public.marketplace_products WHERE is_test_data IS TRUE;

CREATE TEMP TABLE _simatu_test_order_ids ON COMMIT DROP AS
SELECT id FROM public.marketplace_orders WHERE is_test_data IS TRUE;

-- A real order must never be silently altered because it references a test product.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.marketplace_order_items oi
    JOIN _simatu_test_product_ids tp ON tp.id = oi.marketplace_product_id
    LEFT JOIN _simatu_test_order_ids to_test ON to_test.id = oi.order_id
    WHERE to_test.id IS NULL
  ) THEN
    RAISE EXCEPTION 'A non-test marketplace order references a test product; investigate before fixture cleanup.';
  END IF;
END
$$;

DELETE FROM public.marketplace_inventory_reservations
WHERE order_id IN (SELECT id FROM _simatu_test_order_ids)
   OR marketplace_product_id IN (SELECT id FROM _simatu_test_product_ids);

DELETE FROM public.customer_transaction_claims
WHERE marketplace_order_id IN (SELECT id FROM _simatu_test_order_ids);

DELETE FROM public.marketplace_payment_verifications
WHERE order_id IN (SELECT id FROM _simatu_test_order_ids);

DELETE FROM public.marketplace_refund_verifications
WHERE order_id IN (SELECT id FROM _simatu_test_order_ids);

DELETE FROM public.marketplace_order_items
WHERE order_id IN (SELECT id FROM _simatu_test_order_ids);

DELETE FROM public.marketplace_test_refunds
WHERE order_id IN (SELECT id FROM _simatu_test_order_ids)
   OR is_test_data IS TRUE;

DELETE FROM public.marketplace_orders
WHERE id IN (SELECT id FROM _simatu_test_order_ids);

DELETE FROM public.marketplace_inventory_balances
WHERE marketplace_product_id IN (SELECT id FROM _simatu_test_product_ids);

ALTER TABLE public.marketplace_inventory_movements
  DISABLE TRIGGER marketplace_inventory_movements_append_only;

DELETE FROM public.marketplace_inventory_movements
WHERE marketplace_product_id IN (SELECT id FROM _simatu_test_product_ids);

ALTER TABLE public.marketplace_inventory_movements
  ENABLE TRIGGER marketplace_inventory_movements_append_only;

DELETE FROM public.marketplace_discovery_events
WHERE product_id IN (SELECT id FROM _simatu_test_product_ids);

DELETE FROM public.marketplace_discovery_metrics_daily
WHERE product_id IN (SELECT id FROM _simatu_test_product_ids);

DELETE FROM public.marketplace_products
WHERE id IN (SELECT id FROM _simatu_test_product_ids);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.marketplace_products WHERE is_test_data IS TRUE) THEN
    RAISE EXCEPTION 'Test marketplace products remain after fixture cleanup.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.marketplace_orders WHERE is_test_data IS TRUE) THEN
    RAISE EXCEPTION 'Test marketplace orders remain after fixture cleanup.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.marketplace_test_refunds WHERE is_test_data IS TRUE) THEN
    RAISE EXCEPTION 'Simulated marketplace refunds remain after fixture cleanup.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.marketplace_inventory_balances
    WHERE marketplace_product_id IN (SELECT id FROM _simatu_test_product_ids)
  ) THEN
    RAISE EXCEPTION 'Test marketplace inventory balances remain after fixture cleanup.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.marketplace_inventory_movements
    WHERE marketplace_product_id IN (SELECT id FROM _simatu_test_product_ids)
  ) THEN
    RAISE EXCEPTION 'Test marketplace inventory movements remain after fixture cleanup.';
  END IF;
END
$$;

COMMIT;
