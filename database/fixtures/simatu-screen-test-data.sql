-- Re-runnable synthetic fixtures for Simatu screen and workflow testing.
-- Batch: marketplace-payment-simulation. No real stock, customers, sales, refunds or bookings.
-- Public discovery remains isolated; checkout eligibility is gated in marketplace-orders.mjs.

BEGIN;

WITH seed(name,sku,category_slug,subcategory_slug,price,image_key,sort_order) AS (
 VALUES
 ('[TEST] Streetwear Hoodie','SIMATU-QA-001','fashion','streetwear',499.00,'TEST+Streetwear+Hoodie',1),
 ('[TEST] Everyday Sneakers','SIMATU-QA-002','fashion','footwear',699.00,'TEST+Everyday+Sneakers',2),
 ('[TEST] Crossbody Bag','SIMATU-QA-003','fashion','bags',349.00,'TEST+Crossbody+Bag',3),
 ('[TEST] Ceramic Table Lamp','SIMATU-QA-004','home-living','lighting',399.00,'TEST+Ceramic+Lamp',4),
 ('[TEST] Cushion Cover Set','SIMATU-QA-005','home-living','decor',229.00,'TEST+Cushion+Set',5),
 ('[TEST] Insulated Water Bottle','SIMATU-QA-006','home-living','kitchen',179.00,'TEST+Water+Bottle',6),
 ('[TEST] Baby Cotton Blanket','SIMATU-QA-007','kids','baby',299.00,'TEST+Baby+Blanket',7),
 ('[TEST] Learning Blocks','SIMATU-QA-008','kids','toys',189.00,'TEST+Learning+Blocks',8),
 ('[TEST] Skincare Starter Kit','SIMATU-QA-009','beauty','skincare',279.00,'TEST+Skincare+Kit',9),
 ('[TEST] Makeup Brush Set','SIMATU-QA-010','beauty','makeup',249.00,'TEST+Makeup+Brushes',10),
 ('[TEST] Yoga Mat','SIMATU-QA-011','sports','fitness',299.00,'TEST+Yoga+Mat',11),
 ('[TEST] Resistance Bands','SIMATU-QA-012','sports','fitness',159.00,'TEST+Resistance+Bands',12)
), matched AS (
 SELECT s.*,c.id category_id,sc.id subcategory_id
 FROM seed s JOIN public.marketplace_categories c ON c.slug=s.category_slug
 JOIN public.marketplace_subcategories sc ON sc.marketplace_category_id=c.id AND sc.slug=s.subcategory_slug
)
INSERT INTO public.marketplace_products
 (name,sku,description,price,image_url,marketplace_category_id,marketplace_subcategory_id,
  is_active,marketplace_visible,sort_order,product_source,is_featured,is_recommended,is_test_data,test_batch_id)
SELECT name,sku,'SYNTHETIC TEST FIXTURE ONLY. Not a verified listing, not for public sale.',
 price,'https://placehold.co/600x600/png?text='||image_key,category_id,subcategory_id,
 TRUE,FALSE,sort_order,'seed',sort_order<=4,sort_order IN (1,4,7,9,11),TRUE,'marketplace-payment-simulation'
FROM matched
ON CONFLICT (sku) DO UPDATE SET
 name=EXCLUDED.name,description=EXCLUDED.description,price=EXCLUDED.price,image_url=EXCLUDED.image_url,
 marketplace_category_id=EXCLUDED.marketplace_category_id,marketplace_subcategory_id=EXCLUDED.marketplace_subcategory_id,
 is_active=TRUE,marketplace_visible=FALSE,sort_order=EXCLUDED.sort_order,
 is_featured=EXCLUDED.is_featured,is_recommended=EXCLUDED.is_recommended,
 is_test_data=TRUE,test_batch_id=EXCLUDED.test_batch_id,updated_at=NOW()
WHERE public.marketplace_products.is_test_data IS TRUE
 AND public.marketplace_products.test_batch_id='marketplace-payment-simulation';

-- Synthetic provider category approvals are explicitly noted; profiles stay draft and services unpublished.
INSERT INTO public.store_marketplace_categories
 (store_id,marketplace_category_id,participation_status,requested_at,reviewed_at,review_note,is_primary)
SELECT st.id,mc.id,'approved',NOW(),NOW(),
 'TEST FIXTURE ONLY: marketplace-payment-simulation; not a production approval.',FALSE
FROM public.stores st JOIN public.marketplace_categories mc
 ON (st.slug='poshies' AND mc.slug='beauty')
 OR (st.slug='yotaabo' AND mc.slug IN ('services','business'))
ON CONFLICT (store_id,marketplace_category_id) DO UPDATE
SET participation_status='approved',reviewed_at=NOW(),
 review_note='TEST FIXTURE ONLY: marketplace-payment-simulation; not a production approval.';

WITH seed(store_slug,name,slug,description,category_slug,subcategory_slug,delivery_model,delivery_mode,duration_minutes,price_minor,billing_unit) AS (
 VALUES
 ('poshies','[TEST] Nail Care Appointment','test-nail-care-appointment','SYNTHETIC TEST SERVICE. No real booking will be accepted.','beauty','nails','appointment','at_provider',60,45000,'session'),
 ('poshies','[TEST] Makeup Application','test-makeup-application','SYNTHETIC TEST SERVICE. No real booking will be accepted.','beauty','makeup','appointment','at_provider',90,65000,'session'),
 ('poshies','[TEST] Hair Styling Session','test-hair-styling-session','SYNTHETIC TEST SERVICE. No real booking will be accepted.','beauty','hair','appointment','at_provider',60,55000,'session'),
 ('yotaabo','[TEST] Home Plumbing Callout','test-home-plumbing-callout','SYNTHETIC TEST SERVICE. No real booking will be accepted.','services','home-services','on_demand','at_customer',120,85000,'visit'),
 ('yotaabo','[TEST] Private Tutoring','test-private-tutoring','SYNTHETIC TEST SERVICE. No real booking will be accepted.','services','education-services','appointment','remote',60,35000,'hour'),
 ('yotaabo','[TEST] IT Support Session','test-it-support-session','SYNTHETIC TEST SERVICE. No real booking will be accepted.','services','it-technical-services','appointment','remote',60,50000,'hour'),
 ('yotaabo','[TEST] Business Consultation','test-business-consultation','SYNTHETIC TEST SERVICE. No real booking will be accepted.','business','business-support','consultation','remote',60,75000,'hour')
), matched AS (
 SELECT seed.*,st.id store_id,mc.id category_id,sc.id subcategory_id
 FROM seed JOIN public.stores st ON st.slug=seed.store_slug AND st.is_active IS TRUE
 JOIN public.marketplace_categories mc ON mc.slug=seed.category_slug
 JOIN public.marketplace_subcategories sc ON sc.marketplace_category_id=mc.id AND sc.slug=seed.subcategory_slug
)
INSERT INTO public.provider_services
 (store_id,name,slug,description,marketplace_category_id,marketplace_subcategory_id,
  delivery_model,delivery_mode,duration_minutes,requires_approval,lead_time_minutes,
  booking_window_days,capacity_per_slot,status)
SELECT store_id,name,slug,description,category_id,subcategory_id,
 delivery_model,delivery_mode,duration_minutes,TRUE,60,60,1,'draft'
FROM matched s WHERE NOT EXISTS (
 SELECT 1 FROM public.provider_services x WHERE x.store_id=s.store_id AND x.slug=s.slug
);

WITH service_price(slug,amount_minor,billing_unit) AS (
 VALUES
 ('test-nail-care-appointment',45000,'session'),('test-makeup-application',65000,'session'),
 ('test-hair-styling-session',55000,'session'),('test-home-plumbing-callout',85000,'visit'),
 ('test-private-tutoring',35000,'hour'),('test-it-support-session',50000,'hour'),
 ('test-business-consultation',75000,'hour')
)
INSERT INTO public.provider_service_prices
 (service_id,price_type,amount_minor,currency_code,billing_unit,is_primary,is_active)
SELECT ps.id,'fixed',sp.amount_minor,'ZAR',sp.billing_unit,TRUE,TRUE
FROM service_price sp JOIN public.provider_services ps ON ps.slug=sp.slug
WHERE NOT EXISTS (SELECT 1 FROM public.provider_service_prices x WHERE x.service_id=ps.id AND x.is_primary IS TRUE);

INSERT INTO public.service_availability_rules
 (store_id,service_id,weekday,start_local_time,end_local_time,timezone,effective_from,is_active)
SELECT ps.store_id,ps.id,days.weekday,'09:00'::time,'17:00'::time,'Africa/Johannesburg',CURRENT_DATE,TRUE
FROM public.provider_services ps CROSS JOIN generate_series(1,5) AS days(weekday)
WHERE ps.slug LIKE 'test-%'
 AND NOT EXISTS (
  SELECT 1 FROM public.service_availability_rules ar
  WHERE ar.service_id=ps.id AND ar.weekday=days.weekday AND ar.timezone='Africa/Johannesburg'
 );

-- 24 unmistakable test orders spanning operational states and the current analytics period.
WITH seed AS (
 SELECT n,((n-1)%12)+1 product_index,1+(n%3) quantity,
 CASE WHEN n<=12 THEN 'delivered' WHEN n<=15 THEN 'shipped'
      WHEN n<=18 THEN 'processing' WHEN n<=20 THEN 'confirmed'
      WHEN n<=22 THEN 'pending' WHEN n=23 THEN 'cancelled' ELSE 'delivered' END order_status,
 CASE WHEN n<=15 OR n=24 THEN 'paid' WHEN n<=20 THEN 'pending'
      WHEN n=23 THEN 'failed' ELSE 'unpaid' END payment_state
 FROM generate_series(1,24) g(n)
), priced AS (
 SELECT seed.*,p.price,(p.price*seed.quantity)::numeric(12,2) order_total
 FROM seed JOIN public.marketplace_products p
 ON p.sku='SIMATU-QA-'||lpad(seed.product_index::text,3,'0')
 AND p.test_batch_id='marketplace-payment-simulation'
)
INSERT INTO public.marketplace_orders
 (order_number,customer_name,customer_phone,customer_email,delivery_address,subtotal,status,payment_status,
  created_at,updated_at,is_test_data,test_batch_id)
SELECT 'SIMATU-QA-20261210-'||lpad(n::text,3,'0'),
 'TEST CUSTOMER '||lpad(n::text,3,'0'),'000000'||lpad(n::text,5,'0'),
 'qa+'||lpad(n::text,3,'0')||'@example.invalid',
 'TEST ONLY - DO NOT SHIP - Synthetic address '||lpad(n::text,3,'0'),
 order_total,order_status,payment_state,NOW()-make_interval(days=>n-1),NOW()-make_interval(days=>n-1),
 TRUE,'marketplace-payment-simulation'
FROM priced ON CONFLICT (order_number) DO NOTHING;

WITH seed AS (
 SELECT n,((n-1)%12)+1 product_index,1+(n%3) quantity FROM generate_series(1,24) g(n)
)
INSERT INTO public.marketplace_order_items
 (order_id,marketplace_product_id,product_name,sku,unit_price,quantity,line_total,options,created_at)
SELECT o.id,p.id,p.name,p.sku,p.price,seed.quantity,p.price*seed.quantity,
 jsonb_build_object('fixture_batch','marketplace-payment-simulation','synthetic',TRUE),o.created_at
FROM seed JOIN public.marketplace_orders o
 ON o.order_number='SIMATU-QA-20261210-'||lpad(seed.n::text,3,'0')
JOIN public.marketplace_products p
 ON p.sku='SIMATU-QA-'||lpad(seed.product_index::text,3,'0')
WHERE NOT EXISTS (
 SELECT 1 FROM public.marketplace_order_items x
 WHERE x.order_id=o.id AND x.options->>'fixture_batch'='marketplace-payment-simulation'
);

-- Synthetic payment attempts are not money collection; email delivery is not triggered.
INSERT INTO public.marketplace_payment_attempts
 (order_id,provider,provider_reference,amount,currency,status,is_test_data,metadata)
SELECT o.id,'simulated','SIM-'||o.order_number,o.subtotal,'ZAR','succeeded',TRUE,
 jsonb_build_object('fixture_batch','marketplace-payment-simulation','synthetic',TRUE,
 'notice','No funds were collected; fixture only.')
FROM public.marketplace_orders o
WHERE o.test_batch_id='marketplace-payment-simulation' AND o.is_test_data IS TRUE
 AND o.payment_status IN ('paid','refunded')
 AND NOT EXISTS (SELECT 1 FROM public.marketplace_payment_attempts pa
                 WHERE pa.order_id=o.id AND pa.provider_reference='SIM-'||o.order_number);

INSERT INTO public.marketplace_inventory_balances
 (marketplace_product_id,marketplace_variant_id,on_hand_quantity,reserved_quantity,is_initialized)
SELECT p.id,NULL,100,0,TRUE FROM public.marketplace_products p
WHERE p.test_batch_id='marketplace-payment-simulation'
ON CONFLICT (marketplace_product_id) WHERE marketplace_variant_id IS NULL DO NOTHING;

INSERT INTO public.marketplace_inventory_movements
 (marketplace_product_id,marketplace_variant_id,movement_type,quantity_delta,reserved_delta,source_type,reason)
SELECT p.id,NULL,'opening_stock',100,0,'admin',
 'SYNTHETIC TEST FIXTURE opening stock: marketplace-payment-simulation'
FROM public.marketplace_products p
WHERE p.test_batch_id='marketplace-payment-simulation'
 AND NOT EXISTS (SELECT 1 FROM public.marketplace_inventory_movements m
                 WHERE m.marketplace_product_id=p.id
                 AND m.reason='SYNTHETIC TEST FIXTURE opening stock: marketplace-payment-simulation');

WITH sold AS (
 SELECT oi.marketplace_product_id,SUM(oi.quantity)::integer units
 FROM public.marketplace_order_items oi JOIN public.marketplace_orders o ON o.id=oi.order_id
 WHERE o.test_batch_id='marketplace-payment-simulation' AND o.is_test_data IS TRUE
 AND o.payment_status IN ('paid','refunded') AND o.status<>'cancelled'
 GROUP BY oi.marketplace_product_id
), adjusted AS (
 UPDATE public.marketplace_inventory_balances b
 SET on_hand_quantity=GREATEST(0,b.on_hand_quantity-s.units),is_initialized=TRUE,updated_at=NOW()
 FROM sold s WHERE b.marketplace_product_id=s.marketplace_product_id AND b.marketplace_variant_id IS NULL
 AND NOT EXISTS (SELECT 1 FROM public.marketplace_inventory_movements m
                 WHERE m.marketplace_product_id=b.marketplace_product_id
                 AND m.reason='SYNTHETIC TEST FIXTURE paid-order stock adjustment: marketplace-payment-simulation')
 RETURNING b.marketplace_product_id,s.units
)
INSERT INTO public.marketplace_inventory_movements
 (marketplace_product_id,marketplace_variant_id,movement_type,quantity_delta,reserved_delta,source_type,reason)
SELECT marketplace_product_id,NULL,'adjustment_decrease',-units,0,'admin',
 'SYNTHETIC TEST FIXTURE paid-order stock adjustment: marketplace-payment-simulation'
FROM adjusted WHERE units>0;

-- One completed test refund creates a refunded-state example; remaining delivered/paid orders
-- remain available for exercising the guarded simulated-refund action.
DO $$
DECLARE v_order_id UUID; v_order_number TEXT; v_amount NUMERIC(12,2); v_attempt_id UUID;
BEGIN
 SELECT id,order_number,subtotal INTO v_order_id,v_order_number,v_amount
 FROM public.marketplace_orders
 WHERE order_number='SIMATU-QA-20261210-024' AND is_test_data IS TRUE
 AND test_batch_id='marketplace-payment-simulation' AND status='delivered'
 FOR UPDATE;
 IF v_order_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM public.marketplace_refund_attempts
  WHERE order_id=v_order_id AND provider_reference='SIM-REFUND-'||v_order_number
 ) THEN
  INSERT INTO public.marketplace_refund_attempts
   (order_id,provider,provider_reference,amount,currency,status,is_test_data,metadata)
  VALUES (v_order_id,'simulated','SIM-REFUND-'||v_order_number,v_amount,'ZAR','succeeded',TRUE,
   jsonb_build_object('fixture_batch','marketplace-payment-simulation','synthetic',TRUE,
   'notice','No funds were returned; fixture only.'))
  RETURNING id INTO v_attempt_id;
  PERFORM set_config('app.refund_attempt_id',v_attempt_id::text,TRUE);
  UPDATE public.marketplace_orders SET payment_status='refunded',updated_at=NOW()
  WHERE id=v_order_id AND payment_status='paid';
 END IF;
END
$$;


-- Synthetic customer directory records are not auth accounts and cannot sign in.
INSERT INTO public.marketplace_test_customers (display_name,email,phone,test_batch_id,is_test_data)
SELECT 'TEST CUSTOMER '||lpad(n::text,2,'0'),
       'qa.customer.'||lpad(n::text,2,'0')||'@example.invalid',
       NULL,'marketplace-payment-simulation',TRUE
FROM generate_series(1,12) AS g(n)
ON CONFLICT (email,test_batch_id) DO UPDATE
SET display_name=EXCLUDED.display_name,is_test_data=TRUE,updated_at=NOW();

-- Link synthetic product-order snapshots to the synthetic customer directory for admin history.
UPDATE public.marketplace_orders o
SET customer_name=tc.display_name,customer_email=tc.email,updated_at=NOW()
FROM public.marketplace_test_customers tc
WHERE o.is_test_data IS TRUE
  AND o.test_batch_id='marketplace-payment-simulation'
  AND tc.test_batch_id='marketplace-payment-simulation'
  AND tc.email='qa.customer.'||
    lpad((((right(o.order_number,3)::integer-1)%12)+1)::text,2,'0')||
    '@example.invalid';

-- Synthetic service bookings cover the provider booking lifecycle. They are visible only
-- through the authenticated Beta admin API; no customer notification or payment is triggered.
WITH seed AS (
 SELECT n,
        ((n-1)%12)+1 AS customer_index,
        CASE WHEN n<=4 THEN 'completed'
             WHEN n<=8 THEN 'confirmed'
             WHEN n<=12 THEN 'requested'
             WHEN n=13 THEN 'in_progress'
             WHEN n<=16 THEN 'cancelled'
             WHEN n<=20 THEN 'declined'
             ELSE 'no_show' END AS booking_status,
        CASE WHEN n<=4 THEN NOW()-make_interval(days=>n+1)
             WHEN n<=8 THEN NOW()+make_interval(days=>n-4)
             WHEN n<=12 THEN NOW()+make_interval(days=>n-4)
             WHEN n=13 THEN NOW()-interval '30 minutes'
             ELSE NOW()-make_interval(days=>n-12) END AS starts_at,
        CASE WHEN n<=3 THEN 'test-nail-care-appointment'
             WHEN n<=6 THEN 'test-makeup-application'
             WHEN n<=9 THEN 'test-hair-styling-session'
             WHEN n<=12 THEN 'test-private-tutoring'
             WHEN n<=15 THEN 'test-it-support-session'
             WHEN n<=18 THEN 'test-business-consultation'
             ELSE 'test-home-plumbing-callout' END AS service_slug
 FROM generate_series(1,24) AS g(n)
), resolved AS (
 SELECT seed.*,ps.id service_id,ps.store_id,ps.duration_minutes,
        c.id test_customer_id,c.display_name,c.email,c.phone,
        price.amount_minor
 FROM seed
 JOIN public.provider_services ps ON ps.slug=seed.service_slug
 JOIN public.marketplace_test_customers c
   ON c.email='qa.customer.'||lpad(seed.customer_index::text,2,'0')||'@example.invalid'
 LEFT JOIN LATERAL (
   SELECT amount_minor FROM public.provider_service_prices p
   WHERE p.service_id=ps.id AND p.is_primary IS TRUE ORDER BY p.created_at DESC LIMIT 1
 ) price ON TRUE
)
INSERT INTO public.provider_service_bookings
 (booking_number,store_id,service_id,test_customer_id,customer_name,customer_email,customer_phone,
  starts_at,ends_at,timezone,status,amount_minor,currency_code,customer_note,is_test_data,test_batch_id)
SELECT 'SIMATU-SVC-QA-20261210-'||lpad(n::text,3,'0'),
       store_id,service_id,test_customer_id,display_name,email,phone,
       starts_at,starts_at+make_interval(mins=>GREATEST(duration_minutes,30)),
       'Africa/Johannesburg',booking_status,amount_minor,'ZAR',
       'TEST FIXTURE ONLY. No real service has been requested or delivered.',
       TRUE,'marketplace-payment-simulation'
FROM resolved
ON CONFLICT (booking_number) DO UPDATE
SET store_id=EXCLUDED.store_id,service_id=EXCLUDED.service_id,
    test_customer_id=EXCLUDED.test_customer_id,customer_name=EXCLUDED.customer_name,
    customer_email=EXCLUDED.customer_email,customer_phone=EXCLUDED.customer_phone,
    starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,timezone=EXCLUDED.timezone,
    status=EXCLUDED.status,amount_minor=EXCLUDED.amount_minor,currency_code=EXCLUDED.currency_code,
    customer_note=EXCLUDED.customer_note,is_test_data=TRUE,
    test_batch_id='marketplace-payment-simulation',updated_at=NOW();

COMMIT;
