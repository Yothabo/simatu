BEGIN;

-- Simulated refunds belong to completed synthetic purchases, not failed orders.
DELETE FROM public.marketplace_test_refunds
WHERE test_batch_id='pharmaceuticals-history-2026-v1';

WITH eligible AS (
  SELECT o.id,o.subtotal,o.created_at,
         row_number() OVER(ORDER BY o.created_at,o.id) AS rn
  FROM public.marketplace_orders o
  WHERE o.test_batch_id='pharmaceuticals-history-2026-v1'
    AND o.is_test_data IS TRUE
    AND o.status='delivered'
), selected AS (
  SELECT * FROM eligible WHERE rn IN (2,4,6,8,10,12)
)
INSERT INTO public.marketplace_test_refunds
  (order_id,test_batch_id,refund_reference,refund_amount,refund_status,reason,simulated_at)
SELECT id,'pharmaceuticals-history-2026-v1',
       'TEST-REFUND-PH-'||lpad(rn::text,4,'0'),
       GREATEST(0.01,ROUND(subtotal*CASE WHEN rn%2=0 THEN 0.5 ELSE 1 END,2)),
       CASE WHEN rn%3=0 THEN 'simulated_pending'
            WHEN rn%3=1 THEN 'simulated_processed'
            ELSE 'simulated_failed' END,
       'Synthetic refund against a completed development purchase',
       created_at+INTERVAL '2 days'
FROM selected;

COMMIT;
