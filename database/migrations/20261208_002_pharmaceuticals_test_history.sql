BEGIN;

-- Isolated, repeatable Pharmaceuticals development fixtures. These rows are
-- never eligible for public discovery or checkout and are not payment evidence.
ALTER TABLE public.marketplace_products
  ADD COLUMN IF NOT EXISTS is_test_data BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS test_batch_id TEXT;
ALTER TABLE public.marketplace_orders
  ADD COLUMN IF NOT EXISTS is_test_data BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS test_batch_id TEXT;

CREATE INDEX IF NOT EXISTS marketplace_products_test_batch_idx
  ON public.marketplace_products(test_batch_id) WHERE is_test_data IS TRUE;
CREATE INDEX IF NOT EXISTS marketplace_orders_test_batch_created_idx
  ON public.marketplace_orders(test_batch_id, created_at DESC) WHERE is_test_data IS TRUE;

CREATE TABLE IF NOT EXISTS public.marketplace_test_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.marketplace_orders(id) ON DELETE CASCADE,
  test_batch_id TEXT NOT NULL,
  refund_reference TEXT NOT NULL UNIQUE,
  refund_amount NUMERIC(12,2) NOT NULL CHECK (refund_amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency = 'ZAR'),
  refund_status TEXT NOT NULL CHECK (refund_status IN ('simulated_pending','simulated_processed','simulated_failed')),
  reason TEXT NOT NULL,
  simulated_at TIMESTAMPTZ NOT NULL,
  is_test_data BOOLEAN NOT NULL DEFAULT TRUE CHECK (is_test_data IS TRUE),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT marketplace_test_refunds_order_batch_unique UNIQUE(order_id, test_batch_id)
);
CREATE INDEX IF NOT EXISTS marketplace_test_refunds_batch_date_idx
  ON public.marketplace_test_refunds(test_batch_id, simulated_at DESC);
ALTER TABLE public.marketplace_test_refunds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_test_refunds FROM PUBLIC, anon, authenticated;

-- Synthetic catalogue values are deliberately labelled and hidden from public
-- catalogue/checkout. No schedule, ingredients, registration or eligibility is
-- inferred from the supplied invoice.
WITH category AS (
  SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals'
), items(name,sku,description,subcategory_slug,price,image_url,sort_order) AS (
  VALUES
  ('OXY Daily Moist SPF15 100ML','TEST-PHARMA-OXY-DAILY-100','Development fixture. Invoice-supported product identity; price and image are synthetic.','skin-care-dermatology',89.00,'https://placehold.co/600x600/png?text=TEST+OXY+Daily',1),
  ('OXY 5 Lotion 25g','TEST-PHARMA-OXY-5-25','Development fixture. Invoice-supported product identity; price and image are synthetic.','skin-care-dermatology',75.00,'https://placehold.co/600x600/png?text=TEST+OXY+Lotion',2),
  ('Bio Oil 60ml','TEST-PHARMA-BIO-OIL-60','Development fixture. Invoice-supported product identity; price and image are synthetic.','skin-care-dermatology',109.00,'https://placehold.co/600x600/png?text=TEST+Bio+Oil+60',3),
  ('Bio Oil 25ml','TEST-PHARMA-BIO-OIL-25','Development fixture. Invoice-supported product identity; price and image are synthetic.','skin-care-dermatology',59.00,'https://placehold.co/600x600/png?text=TEST+Bio+Oil+25',4),
  ('Waxsol NF Drops Ear 10ml','TEST-PHARMA-WAXSOL-10','Development fixture. Invoice-supported product identity; price and image are synthetic.','ear-eye-care',82.00,'https://placehold.co/600x600/png?text=TEST+Waxsol',5),
  ('Nicorette Gum Fruit 30 2mg','TEST-PHARMA-NICORETTE-30','Development fixture. Invoice-supported product identity; price and image are synthetic. Regulatory status not assessed.','smoking-cessation',149.00,'https://placehold.co/600x600/png?text=TEST+Nicorette',6),
  ('Anusol Oint 25g','TEST-PHARMA-ANUSOL-OINT','Development fixture. Invoice-supported product identity; price and image are synthetic.','digestive-gut-health',99.00,'https://placehold.co/600x600/png?text=TEST+Anusol+Oint',7),
  ('Anusol Supps 12','TEST-PHARMA-ANUSOL-SUPP','Development fixture. Invoice-supported product identity; price and image are synthetic.','digestive-gut-health',115.00,'https://placehold.co/600x600/png?text=TEST+Anusol+Supps',8),
  ('Teejel 10G singles','TEST-PHARMA-TEEJEL-10','Development fixture. Invoice-supported product identity; price and image are synthetic.','oral-dental-care',39.00,'https://placehold.co/600x600/png?text=TEST+Teejel',9),
  ('OXY 10% Niacinamide Serum','TEST-PHARMA-OXY-NIACINAMIDE','Development fixture. Invoice-supported product identity; price and image are synthetic.','skin-care-dermatology',129.00,'https://placehold.co/600x600/png?text=TEST+Niacinamide',10),
  ('OXY Pro 10% Vitamin C Serum','TEST-PHARMA-OXY-VITC','Development fixture. Invoice-supported product identity; price and image are synthetic.','skin-care-dermatology',139.00,'https://placehold.co/600x600/png?text=TEST+Vitamin+C',11),
  ('Selsun 2.5% Yellow Shampoo','TEST-PHARMA-SELSUN-25','Development fixture. Invoice-supported product identity; price and image are synthetic.','hair-scalp-treatments',119.00,'https://placehold.co/600x600/png?text=TEST+Selsun',12)
)
INSERT INTO public.marketplace_products
  (name,sku,description,price,image_url,marketplace_category_id,marketplace_subcategory_id,
   is_active,marketplace_visible,sort_order,product_source,is_featured,is_recommended,is_test_data,test_batch_id)
SELECT i.name,i.sku,i.description,i.price,i.image_url,c.id,s.id,
       TRUE,FALSE,i.sort_order,'seed',FALSE,FALSE,TRUE,'pharmaceuticals-history-2026-v1'
FROM items i
JOIN category c ON TRUE
JOIN public.marketplace_subcategories s
  ON s.marketplace_category_id=c.id AND s.slug=i.subcategory_slug
ON CONFLICT (sku) DO UPDATE SET
  name=EXCLUDED.name,description=EXCLUDED.description,price=EXCLUDED.price,
  image_url=EXCLUDED.image_url,marketplace_category_id=EXCLUDED.marketplace_category_id,
  marketplace_subcategory_id=EXCLUDED.marketplace_subcategory_id,
  is_active=TRUE,marketplace_visible=FALSE,product_source='seed',
  is_test_data=TRUE,test_batch_id=EXCLUDED.test_batch_id,updated_at=NOW();

CREATE TEMP TABLE _pharma_test_products ON COMMIT DROP AS
SELECT id,name,sku,price,row_number() OVER(ORDER BY sort_order,id) AS rn
FROM public.marketplace_products
WHERE test_batch_id='pharmaceuticals-history-2026-v1' AND is_test_data IS TRUE;

CREATE TEMP TABLE _pharma_test_orders ON COMMIT DROP AS
SELECT gen_random_uuid() AS id,
       'TEST-PH-'||to_char((DATE '2026-01-02' + ((g.n-1)/3)*INTERVAL '1 month' + (((g.n-1)%3)*3)*INTERVAL '1 day')::date,'YYMMDD')||'-'||lpad(g.n::text,3,'0') AS order_number,
       'Pharma Test Customer '||lpad(g.n::text,2,'0') AS customer_name,
       '270000'||lpad(g.n::text,4,'0') AS customer_phone,
       'SIMULATED TEST ADDRESS - NOT FOR DELIVERY' AS delivery_address,
       p.id AS product_id,p.name AS product_name,p.sku,p.price,
       (1+(g.n%3))::integer AS quantity,
       CASE WHEN g.n%6 IN (0,1) THEN 'delivered'
            WHEN g.n%6=2 THEN 'processing'
            WHEN g.n%6=3 THEN 'cancelled'
            WHEN g.n%6=4 THEN 'pending' ELSE 'shipped' END AS order_status,
       CASE WHEN g.n%6=3 THEN 'failed' ELSE 'pending' END AS payment_status,
       (DATE '2026-01-01' + (g.n-1)*INTERVAL '10 days' + INTERVAL '11 hours')::timestamptz AS created_at
FROM generate_series(1,36) AS g(n)
JOIN _pharma_test_products p ON p.rn=((g.n-1)%12)+1;

INSERT INTO public.marketplace_orders
  (id,order_number,customer_name,customer_phone,delivery_address,subtotal,status,payment_status,
   created_at,updated_at,reservation_expires_at,cancellation_reason,is_test_data,test_batch_id)
SELECT id,order_number,customer_name,customer_phone,delivery_address,
       price*quantity,order_status,payment_status,created_at,created_at,NULL,
       CASE WHEN order_status='cancelled' THEN 'Synthetic development cancellation' ELSE NULL END,
       TRUE,'pharmaceuticals-history-2026-v1'
FROM _pharma_test_orders
ON CONFLICT (order_number) DO NOTHING;

INSERT INTO public.marketplace_order_items
  (order_id,marketplace_product_id,product_name,variant_name,sku,unit_price,quantity,line_total,options,created_at)
SELECT o.id,o.product_id,o.product_name,'',o.sku,o.price,o.quantity,o.price*o.quantity,'{}'::jsonb,o.created_at
FROM _pharma_test_orders o
WHERE EXISTS (SELECT 1 FROM public.marketplace_orders mo WHERE mo.id=o.id AND mo.is_test_data IS TRUE)
  AND NOT EXISTS (SELECT 1 FROM public.marketplace_order_items oi WHERE oi.order_id=o.id);

-- Refund history is deliberately separate from authoritative refund verification.
-- These are simulated outcomes, not proof of money returned to a customer.
INSERT INTO public.marketplace_test_refunds
  (order_id,test_batch_id,refund_reference,refund_amount,refund_status,reason,simulated_at)
SELECT o.id,'pharmaceuticals-history-2026-v1',
       'TEST-REFUND-PH-'||lpad(row_number() OVER(ORDER BY o.created_at)::text,4,'0'),
       CASE WHEN o.quantity>1 THEN (o.price*o.quantity)/2 ELSE o.price*o.quantity END,
       CASE WHEN row_number() OVER(ORDER BY o.created_at)%3=0 THEN 'simulated_pending'
            WHEN row_number() OVER(ORDER BY o.created_at)%3=1 THEN 'simulated_processed'
            ELSE 'simulated_failed' END,
       'Synthetic development refund scenario',
       o.created_at+INTERVAL '2 days'
FROM _pharma_test_orders o
WHERE o.order_status='cancelled'
ON CONFLICT (order_id,test_batch_id) DO NOTHING;

-- Test products get isolated stock balances for the admin inventory screens.
INSERT INTO public.marketplace_inventory_balances
  (marketplace_product_id,marketplace_variant_id,on_hand_quantity,reserved_quantity,is_initialized)
SELECT p.id,NULL,50,0,TRUE
FROM _pharma_test_products p
WHERE NOT EXISTS (
  SELECT 1 FROM public.marketplace_inventory_balances b
  WHERE b.marketplace_product_id=p.id AND b.marketplace_variant_id IS NULL
);

COMMIT;
