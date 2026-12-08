BEGIN;

CREATE INDEX IF NOT EXISTS marketplace_orders_customer_phone_created_idx
  ON public.marketplace_orders(customer_phone, created_at DESC);

COMMENT ON INDEX public.marketplace_orders_customer_phone_created_idx IS
  'Supports transaction-locked guest checkout rate checks by normalized contact number.';

COMMIT;
