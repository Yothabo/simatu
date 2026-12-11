-- Re-runnable SIM-014 QA fixture for parent attributes, variant attributes,
-- variant-specific stock, and pending/paid variant order histories.
-- Synthetic data only. This fixture is isolated from the existing
-- marketplace-payment-simulation batch and is not a real medicine or sale.
BEGIN;

INSERT INTO public.marketplace_products (
  name,sku,description,public_description,price,image_url,
  marketplace_category_id,marketplace_subcategory_id,
  is_active,marketplace_visible,product_source,is_test_data,test_batch_id
)
VALUES (
  'SIM-014 QA — Example 500 mg Tablets (TEST ONLY)',
  'SIM014-QA-EXAMPLE500',
  'Synthetic QA fixture. Not a real medicine and not for sale.',
  'SIM-014 test catalogue item used to validate parent attributes and pack-size variants. Not for sale.',
  19.99,
  'https://placehold.co/600x600/png?text=SIMATU+QA+TEST',
  '1da6974d-ad74-4022-8fcc-7dd8c09171fd',
  '7eae14bd-e30d-4aaf-b707-f293c4542801',
  TRUE,TRUE,'platform',TRUE,'sim-014-variant-model-qa'
)
ON CONFLICT (sku) DO UPDATE SET
  name=EXCLUDED.name,
  description=EXCLUDED.description,
  public_description=EXCLUDED.public_description,
  price=EXCLUDED.price,
  image_url=EXCLUDED.image_url,
  marketplace_category_id=EXCLUDED.marketplace_category_id,
  marketplace_subcategory_id=EXCLUDED.marketplace_subcategory_id,
  is_active=TRUE,
  marketplace_visible=TRUE,
  product_source='platform',
  is_test_data=TRUE,
  test_batch_id='sim-014-variant-model-qa',
  updated_at=NOW()
WHERE public.marketplace_products.is_test_data IS TRUE
  AND public.marketplace_products.test_batch_id='sim-014-variant-model-qa';

-- Parent identity and regulatory/commercial decisions remain on the product.
INSERT INTO public.marketplace_product_attribute_values (
  marketplace_product_id,definition_id,value
)
SELECT p.id,d.id,v.value
FROM public.marketplace_products p
CROSS JOIN (VALUES
  ('brand','"SIMATU QA"'::jsonb),
  ('dosage_form','"tablet"'::jsonb),
  ('medicine_schedule','"not_assessed"'::jsonb),
  ('prescription_required','false'::jsonb),
  ('product_identity','"SIM-014 synthetic QA fixture; not a real medicine"'::jsonb),
  ('regulatory_classification','"not_assessed"'::jsonb),
  ('sale_eligibility','"not_for_sale"'::jsonb),
  ('strength','"500 mg"'::jsonb)
) AS v(attribute_key,value)
JOIN public.product_attribute_definitions d
  ON d.attribute_key=v.attribute_key
 AND d.scope='system'
 AND d.is_active IS TRUE
WHERE p.sku='SIM014-QA-EXAMPLE500'
  AND p.test_batch_id='sim-014-variant-model-qa'
ON CONFLICT (marketplace_product_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

-- Purchasable pack sizes are stable variants, not duplicate parent products.
INSERT INTO public.marketplace_product_variants (
  marketplace_product_id,sku,name,price,options,is_active,sort_order
)
SELECT p.id,v.sku,v.name,v.price,v.options,TRUE,v.sort_order
FROM public.marketplace_products p
CROSS JOIN (VALUES
  ('SIM014-QA-EXAMPLE500-20','20 tablets',19.99::numeric,'{"package_size":"20 tablets"}'::jsonb,0),
  ('SIM014-QA-EXAMPLE500-50','50 tablets',39.99::numeric,'{"package_size":"50 tablets"}'::jsonb,1)
) AS v(sku,name,price,options,sort_order)
WHERE p.sku='SIM014-QA-EXAMPLE500'
  AND p.test_batch_id='sim-014-variant-model-qa'
  AND NOT EXISTS (
    SELECT 1 FROM public.marketplace_product_variants existing
    WHERE existing.sku=v.sku
  )
-- Existing variants are immutable fixture identities; the NOT EXISTS guard
-- avoids firing the BEFORE INSERT duplicate-option trigger for existing SKUs.
ON CONFLICT (sku) DO NOTHING;

INSERT INTO public.marketplace_variant_attribute_values (
  marketplace_product_id,marketplace_variant_id,definition_id,value
)
SELECT v.marketplace_product_id,v.id,d.id,to_jsonb(v.name)
FROM public.marketplace_product_variants v
JOIN public.marketplace_products p ON p.id=v.marketplace_product_id
JOIN public.product_attribute_definitions d
  ON d.attribute_key='package_size'
 AND d.scope='system'
 AND d.is_active IS TRUE
WHERE p.sku='SIM014-QA-EXAMPLE500'
  AND p.test_batch_id='sim-014-variant-model-qa'
  AND v.sku IN ('SIM014-QA-EXAMPLE500-20','SIM014-QA-EXAMPLE500-50')
ON CONFLICT (marketplace_variant_id,definition_id)
DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();

-- Separate, initialized stock balances for each pack size.
INSERT INTO public.marketplace_inventory_balances (
  marketplace_product_id,marketplace_variant_id,
  on_hand_quantity,reserved_quantity,is_initialized
)
SELECT v.marketplace_product_id,v.id,100,0,TRUE
FROM public.marketplace_product_variants v
JOIN public.marketplace_products p ON p.id=v.marketplace_product_id
WHERE p.sku='SIM014-QA-EXAMPLE500'
  AND p.test_batch_id='sim-014-variant-model-qa'
  AND v.sku IN ('SIM014-QA-EXAMPLE500-20','SIM014-QA-EXAMPLE500-50')
ON CONFLICT (marketplace_variant_id) WHERE marketplace_variant_id IS NOT NULL
DO NOTHING;

DO $$
DECLARE
  v_order_id uuid;
  v_item_id uuid;
  v_product_id uuid;
  v_variant_id uuid;
  v_balance_id uuid;
  v_quantity integer;
  v_price numeric;
  v_variant_name text;
  v_variant_sku text;
  v_options jsonb;
BEGIN
  SELECT id INTO v_product_id
  FROM public.marketplace_products
  WHERE sku='SIM014-QA-EXAMPLE500'
    AND test_batch_id='sim-014-variant-model-qa';

  -- Pending/unpaid 20-tablet order: reserve two units without decrementing on-hand.
  SELECT id INTO v_order_id FROM public.marketplace_orders
  WHERE order_number='SIM014-VARIANT-QA-ORDER-20';
  IF v_order_id IS NULL THEN
    INSERT INTO public.marketplace_orders (
      order_number,customer_name,customer_phone,customer_email,delivery_address,
      subtotal,status,payment_status,reservation_expires_at,is_test_data,test_batch_id
    ) VALUES (
      'SIM014-VARIANT-QA-ORDER-20','SIM-014 QA Customer','07000001420',
      'sim014-qa-customer@example.test','Test delivery address — SIM-014 QA only',
      39.98,'pending','unpaid',NOW()+INTERVAL '30 minutes',TRUE,'sim-014-variant-model-qa'
    ) RETURNING id INTO v_order_id;
  END IF;

  SELECT id,marketplace_variant_id,quantity INTO v_item_id,v_variant_id,v_quantity
  FROM public.marketplace_order_items
  WHERE order_id=v_order_id
  LIMIT 1;
  IF v_item_id IS NULL THEN
    SELECT id,sku,name,price,options INTO v_variant_id,v_variant_sku,v_variant_name,v_price,v_options
    FROM public.marketplace_product_variants
    WHERE marketplace_product_id=v_product_id AND sku='SIM014-QA-EXAMPLE500-20';
    INSERT INTO public.marketplace_order_items (
      order_id,marketplace_product_id,marketplace_variant_id,
      product_name,variant_name,sku,unit_price,quantity,line_total,options
    ) SELECT v_order_id,v_product_id,v_variant_id,p.name,v_variant_name,
             v_variant_sku,v_price,2,v_price*2,v_options
      FROM public.marketplace_products p WHERE p.id=v_product_id
    RETURNING id INTO v_item_id;
    v_quantity := 2;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.marketplace_inventory_reservations WHERE order_item_id=v_item_id
  ) THEN
    UPDATE public.marketplace_inventory_balances
    SET reserved_quantity=reserved_quantity+v_quantity,updated_at=NOW()
    WHERE marketplace_variant_id=v_variant_id
      AND on_hand_quantity-reserved_quantity>=v_quantity
    RETURNING id INTO v_balance_id;
    IF v_balance_id IS NULL THEN
      RAISE EXCEPTION 'Insufficient initialized stock for SIM-014 20-tablet variant fixture';
    END IF;
    INSERT INTO public.marketplace_inventory_reservations (
      order_id,order_item_id,marketplace_product_id,marketplace_variant_id,quantity,status
    ) VALUES (v_order_id,v_item_id,v_product_id,v_variant_id,v_quantity,'reserved');
    INSERT INTO public.marketplace_inventory_movements (
      marketplace_product_id,marketplace_variant_id,movement_type,
      quantity_delta,reserved_delta,source_type,source_id,reason
    ) VALUES (
      v_product_id,v_variant_id,'reservation',0,v_quantity,'order',v_order_id,
      'SIM-014 QA variant checkout reservation'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.marketplace_payment_attempts
    WHERE provider='simulated' AND provider_reference='SIM014-VARIANT-QA-PAYMENT-20'
  ) THEN
    INSERT INTO public.marketplace_payment_attempts (
      order_id,provider,provider_reference,amount,currency,status,is_test_data,metadata
    ) VALUES (
      v_order_id,'simulated','SIM014-VARIANT-QA-PAYMENT-20',39.98,'ZAR','pending',TRUE,
      '{"test_batch_id":"sim-014-variant-model-qa","purpose":"variant checkout QA"}'::jsonb
    );
  END IF;

  -- Confirmed/paid 50-tablet order: stock is consumed and reservation committed.
  SELECT id INTO v_order_id FROM public.marketplace_orders
  WHERE order_number='SIM014-VARIANT-QA-ORDER-50';
  IF v_order_id IS NULL THEN
    INSERT INTO public.marketplace_orders (
      order_number,customer_name,customer_phone,customer_email,delivery_address,
      subtotal,status,payment_status,is_test_data,test_batch_id
    ) VALUES (
      'SIM014-VARIANT-QA-ORDER-50','SIM-014 QA Customer','07000001450',
      'sim014-qa-customer@example.test','Test delivery address — SIM-014 QA only',
      39.99,'confirmed','paid',TRUE,'sim-014-variant-model-qa'
    ) RETURNING id INTO v_order_id;
  END IF;

  SELECT id,marketplace_variant_id,quantity INTO v_item_id,v_variant_id,v_quantity
  FROM public.marketplace_order_items
  WHERE order_id=v_order_id
  LIMIT 1;
  IF v_item_id IS NULL THEN
    SELECT id,sku,name,price,options INTO v_variant_id,v_variant_sku,v_variant_name,v_price,v_options
    FROM public.marketplace_product_variants
    WHERE marketplace_product_id=v_product_id AND sku='SIM014-QA-EXAMPLE500-50';
    INSERT INTO public.marketplace_order_items (
      order_id,marketplace_product_id,marketplace_variant_id,
      product_name,variant_name,sku,unit_price,quantity,line_total,options
    ) SELECT v_order_id,v_product_id,v_variant_id,p.name,v_variant_name,
             v_variant_sku,v_price,1,v_price,v_options
      FROM public.marketplace_products p WHERE p.id=v_product_id
    RETURNING id INTO v_item_id;
    v_quantity := 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.marketplace_inventory_reservations WHERE order_item_id=v_item_id
  ) THEN
    UPDATE public.marketplace_inventory_balances
    SET on_hand_quantity=on_hand_quantity-v_quantity,updated_at=NOW()
    WHERE marketplace_variant_id=v_variant_id
      AND on_hand_quantity-reserved_quantity>=v_quantity
    RETURNING id INTO v_balance_id;
    IF v_balance_id IS NULL THEN
      RAISE EXCEPTION 'Insufficient initialized stock for SIM-014 50-tablet variant fixture';
    END IF;
    INSERT INTO public.marketplace_inventory_reservations (
      order_id,order_item_id,marketplace_product_id,marketplace_variant_id,quantity,status
    ) VALUES (v_order_id,v_item_id,v_product_id,v_variant_id,v_quantity,'committed');
    INSERT INTO public.marketplace_inventory_movements (
      marketplace_product_id,marketplace_variant_id,movement_type,
      quantity_delta,reserved_delta,source_type,source_id,reason
    ) VALUES
      (v_product_id,v_variant_id,'reservation',0,v_quantity,'order',v_order_id,
       'SIM-014 QA variant payment reservation'),
      (v_product_id,v_variant_id,'fulfilment',-v_quantity,-v_quantity,'order',v_order_id,
       'SIM-014 QA simulated payment committed');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.marketplace_payment_attempts
    WHERE provider='simulated' AND provider_reference='SIM014-VARIANT-QA-PAYMENT-50'
  ) THEN
    INSERT INTO public.marketplace_payment_attempts (
      order_id,provider,provider_reference,amount,currency,status,is_test_data,metadata
    ) VALUES (
      v_order_id,'simulated','SIM014-VARIANT-QA-PAYMENT-50',39.99,'ZAR','succeeded',TRUE,
      '{"test_batch_id":"sim-014-variant-model-qa","purpose":"variant checkout QA"}'::jsonb
    );
  END IF;
END
$$;

COMMIT;
