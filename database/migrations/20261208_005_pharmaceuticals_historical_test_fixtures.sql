-- Pharmaceuticals-only historical development fixtures.
-- Synthetic prices and customers are deliberately labelled as test data.
-- Products are admin-visible but cannot appear in the public catalogue or checkout.
-- No payment/refund verification records are created: these rows are simulations.
BEGIN;

WITH category AS (
  SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals'
), seed(name, sku, subcategory_slug, price, image_key) AS (
  VALUES
    ('OXY Daily Moist SPF15 100ML','PHARM-TEST-OXY-DAILY-MOIST','skin-care-dermatology',129.00,'OXY-Daily-Moist'),
    ('OXY 5 Lotion 25g','PHARM-TEST-OXY-5-LOTION','skin-care-dermatology',99.00,'OXY-5-Lotion'),
    ('Bio Oil 60ml','PHARM-TEST-BIO-OIL-60','skin-care-dermatology',119.00,'Bio-Oil-60ml'),
    ('Bio Oil 25ml','PHARM-TEST-BIO-OIL-25','skin-care-dermatology',69.00,'Bio-Oil-25ml'),
    ('Waxsol NF Drops Ear 10ml','PHARM-TEST-WAXSOL-NF','ear-eye-care',89.00,'Waxsol-NF'),
    ('Nicorette Gum Fruit 30 2mg','PHARM-TEST-NICORETTE-FRUIT','smoking-cessation',159.00,'Nicorette-Fruit'),
    ('Anusol Oint 25g','PHARM-TEST-ANUSOL-OINT','digestive-gut-health',109.00,'Anusol-Ointment'),
    ('Anusol Supps 12','PHARM-TEST-ANUSOL-SUPP','digestive-gut-health',119.00,'Anusol-Suppositories'),
    ('Teejel 10G singles','PHARM-TEST-TEEJEL-10G','oral-dental-care',49.00,'Teejel-10g'),
    ('OXY 10% Niacinamide Serum','PHARM-TEST-OXY-NIACINAMIDE','skin-care-dermatology',139.00,'OXY-Niacinamide'),
    ('OXY Pro 10% Vitamin C Serum','PHARM-TEST-OXY-VITAMIN-C','skin-care-dermatology',149.00,'OXY-Vitamin-C'),
    ('Selsun 2.5% Yellow Shampoo','PHARM-TEST-SELSUN-25','hair-scalp-treatments',129.00,'Selsun-2-5')
)
INSERT INTO public.marketplace_products
  (name,sku,description,price,image_url,marketplace_category_id,marketplace_subcategory_id,
   is_active,marketplace_visible,sort_order,product_source,is_featured,is_recommended,
   is_test_data,test_batch_id)
SELECT s.name,s.sku,
       'Synthetic Pharmaceuticals development fixture. Not a verified product listing; not for sale.',
       s.price,'https://placehold.co/600x600/png?text='||s.image_key,
       c.id,sc.id,TRUE,FALSE,0,'seed',FALSE,FALSE,TRUE,'pharmaceuticals-history-2026'
FROM seed s CROSS JOIN category c
JOIN public.marketplace_subcategories sc
  ON sc.marketplace_category_id=c.id AND sc.slug=s.subcategory_slug
ON CONFLICT (sku) DO UPDATE SET
  name=EXCLUDED.name,description=EXCLUDED.description,price=EXCLUDED.price,
  image_url=EXCLUDED.image_url,marketplace_category_id=EXCLUDED.marketplace_category_id,
  marketplace_subcategory_id=EXCLUDED.marketplace_subcategory_id,
  is_active=TRUE,marketplace_visible=FALSE,is_test_data=TRUE,
  test_batch_id=EXCLUDED.test_batch_id,updated_at=now()
WHERE public.marketplace_products.is_test_data IS TRUE
  AND public.marketplace_products.test_batch_id='pharmaceuticals-history-2026';

-- 36 historical orders, three per month, with delivered, pending, confirmed
-- and refunded/cancelled outcomes. Dec entries are dated 1, 3 and 5 Dec 2026.
WITH numbered AS (
  SELECT n,
         CASE WHEN n<33
              THEN make_date(2026,1,1)+(n/3)*interval '1 month'+((n%3)*10+4)*interval '1 day'
              ELSE make_date(2026,12,1)+(n-33)*interval '2 days'
         END AS order_date,
         CASE n%12 WHEN 0 THEN 'delivered' WHEN 1 THEN 'delivered'
                  WHEN 2 THEN 'delivered' WHEN 3 THEN 'delivered'
                  WHEN 4 THEN 'delivered' WHEN 5 THEN 'delivered'
                  WHEN 6 THEN 'pending' WHEN 7 THEN 'confirmed'
                  WHEN 8 THEN 'processing' WHEN 9 THEN 'shipped'
                  ELSE 'cancelled' END AS order_status,
         CASE n%12 WHEN 0 THEN 'paid' WHEN 1 THEN 'paid'
                  WHEN 2 THEN 'paid' WHEN 3 THEN 'paid'
                  WHEN 4 THEN 'paid' WHEN 5 THEN 'paid'
                  WHEN 6 THEN 'unpaid' WHEN 7 THEN 'pending'
                  WHEN 8 THEN 'pending' WHEN 9 THEN 'paid'
                  WHEN 10 THEN 'failed' ELSE 'refunded' END AS payment_state
  FROM generate_series(0,35) AS g(n)
)
INSERT INTO public.marketplace_orders
  (order_number,customer_name,customer_phone,delivery_address,subtotal,status,payment_status,
   created_at,updated_at,is_test_data,test_batch_id)
SELECT 'SIMTEST-2026-'||lpad((n+1)::text,3,'0'),
       'Test Customer '||lpad((n%12+1)::text,2,'0'),
       '000000'||lpad((n+1)::text,4,'0'),
       'Development fixture address - not for fulfilment',
       p.price * (1+(n%3)),order_status,payment_state,
       order_date::timestamptz,order_date::timestamptz,TRUE,'pharmaceuticals-history-2026'
FROM numbered
JOIN LATERAL (
  SELECT mp.id,mp.price
  FROM public.marketplace_products mp
  WHERE mp.sku='PHARM-TEST-'||(
    ARRAY['OXY-DAILY-MOIST','OXY-5-LOTION','BIO-OIL-60','BIO-OIL-25',
          'WAXSOL-NF','NICORETTE-FRUIT','ANUSOL-OINT','ANUSOL-SUPP',
          'TEEJEL-10G','OXY-NIACINAMIDE','OXY-VITAMIN-C','SELSUN-25']
  )[n%12+1]
    AND mp.test_batch_id='pharmaceuticals-history-2026'
) p ON TRUE
ON CONFLICT (order_number) DO UPDATE SET
  customer_name=EXCLUDED.customer_name,customer_phone=EXCLUDED.customer_phone,
  delivery_address=EXCLUDED.delivery_address,subtotal=EXCLUDED.subtotal,
  status=EXCLUDED.status,payment_status=EXCLUDED.payment_status,
  created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,
  is_test_data=TRUE,test_batch_id=EXCLUDED.test_batch_id
WHERE public.marketplace_orders.is_test_data IS TRUE
  AND public.marketplace_orders.test_batch_id='pharmaceuticals-history-2026';

-- One line item per order, linked to its seeded product. No real customer data.
INSERT INTO public.marketplace_order_items
  (order_id,marketplace_product_id,product_name,sku,unit_price,quantity,line_total,options,created_at)
SELECT o.id,p.id,p.name,p.sku,p.price,
       ((split_part(o.order_number,'-',3)::int-1) % 3)+1,
       p.price*(((split_part(o.order_number,'-',3)::int-1) % 3)+1),
       jsonb_build_object('fixture_batch','pharmaceuticals-history-2026','synthetic',true),
       o.created_at
FROM public.marketplace_orders o
JOIN public.marketplace_products p
  ON p.sku='PHARM-TEST-'||(
    ARRAY['OXY-DAILY-MOIST','OXY-5-LOTION','BIO-OIL-60','BIO-OIL-25',
          'WAXSOL-NF','NICORETTE-FRUIT','ANUSOL-OINT','ANUSOL-SUPP',
          'TEEJEL-10G','OXY-NIACINAMIDE','OXY-VITAMIN-C','SELSUN-25']
  )[ ((split_part(o.order_number,'-',3)::int-1)%12)+1 ]
WHERE o.test_batch_id='pharmaceuticals-history-2026'
  AND NOT EXISTS (SELECT 1 FROM public.marketplace_order_items oi WHERE oi.order_id=o.id);

-- Seed initial stock balances and append-only stock history for admin inventory.
INSERT INTO public.marketplace_inventory_balances
  (marketplace_product_id,marketplace_variant_id,on_hand_quantity,reserved_quantity,is_initialized)
SELECT id,NULL,120,0,TRUE
FROM public.marketplace_products
WHERE test_batch_id='pharmaceuticals-history-2026'
ON CONFLICT (marketplace_product_id) WHERE marketplace_variant_id IS NULL DO UPDATE
SET on_hand_quantity=120,reserved_quantity=0,is_initialized=TRUE,updated_at=now();

INSERT INTO public.marketplace_inventory_movements
  (marketplace_product_id,marketplace_variant_id,movement_type,quantity_delta,
   reserved_delta,source_type,reason,created_at)
SELECT p.id,NULL,'opening_stock',120,0,'admin',
       'Synthetic development fixture: pharmaceuticals-history-2026',
       timestamptz '2026-01-01 09:00:00+02'
FROM public.marketplace_products p
WHERE p.test_batch_id='pharmaceuticals-history-2026'
  AND NOT EXISTS (
    SELECT 1 FROM public.marketplace_inventory_movements m
    WHERE m.marketplace_product_id=p.id
      AND m.movement_type='opening_stock'
      AND m.reason='Synthetic development fixture: pharmaceuticals-history-2026'
  );

COMMIT;
