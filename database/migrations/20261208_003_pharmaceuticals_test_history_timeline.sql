BEGIN;

-- Align the already-created fixture timeline to three historical test orders
-- per month, dated on the 2nd, 5th and 8th (Jan-Dec 2026).
UPDATE public.marketplace_orders
SET created_at=to_date(substr(order_number,9,6),'YYMMDD')::timestamptz+INTERVAL '11 hours',
    updated_at=to_date(substr(order_number,9,6),'YYMMDD')::timestamptz+INTERVAL '11 hours'
WHERE test_batch_id='pharmaceuticals-history-2026-v1'
  AND is_test_data IS TRUE
  AND order_number LIKE 'TEST-PH-%';

UPDATE public.marketplace_order_items oi
SET created_at=o.created_at
FROM public.marketplace_orders o
WHERE oi.order_id=o.id
  AND o.test_batch_id='pharmaceuticals-history-2026-v1'
  AND o.is_test_data IS TRUE;

UPDATE public.marketplace_test_refunds r
SET simulated_at=o.created_at+INTERVAL '2 days'
FROM public.marketplace_orders o
WHERE r.order_id=o.id
  AND r.test_batch_id='pharmaceuticals-history-2026-v1';

COMMIT;
