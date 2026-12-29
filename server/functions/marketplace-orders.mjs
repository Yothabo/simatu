import { Pool } from 'pg';
import { canViewMarketplaceTestFixtures } from './_shared/marketplace-test-fixtures.mjs';

import { createHash, randomBytes } from 'node:crypto';
import { requireAdmin } from './_shared/auth.mjs';
import { pharmaceuticalEligibilitySql } from './_shared/pharmaceutical-eligibility.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
import { sendMarketplaceOrderEmail } from './_shared/marketplace-order-email.mjs';

const pool = new Pool({ connectionString: runtimeDatabaseUrl(), ssl: marketplaceDbSsl(), max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const orderStatuses = ['pending','confirmed','processing','shipped','delivered','cancelled'];
const paymentStatuses = ['unpaid','pending','paid','failed','refunded'];

const ORDER_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

const PAYMENT_TRANSITIONS = {
  unpaid: ['pending', 'paid', 'failed'],
  pending: ['paid', 'failed'],
  paid: ['refunded'],
  failed: [],
  refunded: [],
};

export function canTransitionMarketplaceOrder(from, to) {
  return from === to || Boolean(ORDER_TRANSITIONS[from]?.includes(to));
}

export function canTransitionMarketplacePayment(from, to) {
  return from === to || Boolean(PAYMENT_TRANSITIONS[from]?.includes(to));
}

export function normalizeMarketplacePaymentVerification(input, expectedAmount) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const paymentMethod = input.payment_method;
  const transactionReference = typeof input.transaction_reference === 'string'
    ? input.transaction_reference.trim()
    : '';
  const verificationNote = typeof input.verification_note === 'string'
    ? input.verification_note.trim()
    : '';
  const amountText = String(input.verified_amount ?? '').trim();
  const expectedText = String(expectedAmount ?? '').trim();
  const amountPattern = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;
  if (!['bank_transfer', 'cash', 'other'].includes(paymentMethod)) return null;
  if (transactionReference.length < 3 || transactionReference.length > 120) return null;
  if (verificationNote.length < 10 || verificationNote.length > 500) return null;
  if (input.confirmed_against_authoritative_record !== true) return null;
  if (!amountPattern.test(amountText) || !amountPattern.test(expectedText)) return null;
  const toCents = (value) => {
    const [whole, fraction = ''] = value.split('.');
    return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  };
  const verifiedCents = toCents(amountText);
  const expectedCents = toCents(expectedText);
  if (!Number.isSafeInteger(verifiedCents) || verifiedCents <= 0 || verifiedCents !== expectedCents) return null;
  return {
    paymentMethod,
    transactionReference,
    verifiedAmount: (verifiedCents / 100).toFixed(2),
    verificationNote,
  };
}
const json = (data, status=200, headers={}) => Response.json(data,{status,headers:{'Cache-Control':'no-store',...headers}});
const error = (message,status=400) => json({error:message},status);
const orderNumber = () => {
  const date = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Johannesburg',year:'2-digit',month:'2-digit',day:'2-digit'}).format(new Date()).replace(/\//g,'');
  return 'SM-'+date+'-'+randomBytes(8).toString('hex').toUpperCase();
};

export function simulatedPaymentEnabled() {
  return process.env.MARKETPLACE_PAYMENT_PROVIDER === 'simulated'
    && process.env.MARKETPLACE_ALLOW_SIMULATED_PAYMENTS === 'true'
    && canViewMarketplaceTestFixtures();
}

async function commitOrderInventory(client, orderId) {
  const reservations = await client.query(`
    SELECT r.id,r.marketplace_product_id,r.marketplace_variant_id,r.quantity,
           b.id AS balance_id,b.on_hand_quantity,b.reserved_quantity
    FROM public.marketplace_inventory_reservations r
    JOIN public.marketplace_inventory_balances b
      ON b.marketplace_product_id=r.marketplace_product_id
     AND b.marketplace_variant_id IS NOT DISTINCT FROM r.marketplace_variant_id
    WHERE r.order_id=$1 AND r.status='reserved'
    ORDER BY r.marketplace_product_id,r.marketplace_variant_id NULLS FIRST
    FOR UPDATE OF r,b
  `, [orderId]);
  const itemCount = await client.query(
    'SELECT COUNT(*)::int AS count FROM public.marketplace_order_items WHERE order_id=$1',
    [orderId],
  );
  if (reservations.rowCount !== itemCount.rows[0].count) {
    throw Object.assign(new Error('Order inventory reservation is incomplete.'), { code: '23514' });
  }
  for (const reservation of reservations.rows) {
    if (reservation.on_hand_quantity < reservation.quantity
      || reservation.reserved_quantity < reservation.quantity) {
      throw Object.assign(new Error('Reserved stock is inconsistent.'), { code: '23514' });
    }
    await client.query(`
      UPDATE public.marketplace_inventory_balances
      SET on_hand_quantity=on_hand_quantity-$1,
          reserved_quantity=reserved_quantity-$1,updated_at=now()
      WHERE id=$2
    `, [reservation.quantity, reservation.balance_id]);
    await client.query(
      "UPDATE public.marketplace_inventory_reservations SET status='committed',updated_at=now() WHERE id=$1",
      [reservation.id],
    );
    await client.query(`
      INSERT INTO public.marketplace_inventory_movements
        (marketplace_product_id,marketplace_variant_id,movement_type,
         quantity_delta,reserved_delta,source_type,source_id,reason)
      VALUES($1,$2,'fulfilment',$3,$4,'order',$5,'Payment completed; checkout reservation committed')
    `, [
      reservation.marketplace_product_id,
      reservation.marketplace_variant_id,
      -reservation.quantity,
      -reservation.quantity,
      orderId,
    ]);
  }
}

async function recordPurchaseMetrics(client, orderId) {
  const lines = await client.query(`
    SELECT oi.marketplace_product_id,oi.quantity,oi.line_total,
           mc.slug AS category_slug,msc.slug AS subcategory_slug
    FROM public.marketplace_order_items oi
    JOIN public.marketplace_products mp ON mp.id=oi.marketplace_product_id
    JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
    JOIN public.marketplace_subcategories msc ON msc.id=mp.marketplace_subcategory_id
    WHERE oi.order_id=$1
  `, [orderId]);
  for (const line of lines.rows) {
    const key = line.category_slug + '-' + line.subcategory_slug;
    await client.query(`
      INSERT INTO public.marketplace_discovery_metrics_daily
        (metric_date,tile_key,category_slug,subcategory_slug,product_id,purchases,units_sold,revenue)
      VALUES(CURRENT_DATE,$1,$2,$3,$4,1,$5,$6)
      ON CONFLICT(metric_date,tile_key) DO UPDATE SET
        purchases=public.marketplace_discovery_metrics_daily.purchases+1,
        units_sold=public.marketplace_discovery_metrics_daily.units_sold+EXCLUDED.units_sold,
        revenue=public.marketplace_discovery_metrics_daily.revenue+EXCLUDED.revenue
    `, [key,line.category_slug,line.subcategory_slug,line.marketplace_product_id,line.quantity,Number(line.line_total)]);
    await client.query(`
      INSERT INTO public.marketplace_discovery_events
        (event_type,tile_key,category_slug,subcategory_slug,product_id,event_value)
      VALUES('purchase',$1,$2,$3,$4,$5)
    `, [key,line.category_slug,line.subcategory_slug,line.marketplace_product_id,Number(line.line_total)]);
  }
}

async function createOrder(request, body) {
  const name = typeof body?.customer_name === 'string' ? body.customer_name.trim() : '';
  const phone = typeof body?.customer_phone === 'string' ? body.customer_phone.replace(/\D/g,'') : '';
  const email = typeof body?.customer_email === 'string' ? body.customer_email.trim().toLowerCase() : '';
  const address = typeof body?.delivery_address === 'string' ? body.delivery_address.trim() : '';
  const items = body?.items;
  const idempotencyKey = request.headers.get('Idempotency-Key')?.trim() || '';
  if (!uuidPattern.test(idempotencyKey)) return error('A valid Idempotency-Key header is required.', 400);
  if (name.length < 2 || name.length > 120) return error('Enter a valid full name.');
  if (phone.length < 7 || phone.length > 15) return error('Enter a valid contact number.');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Enter a valid email address for your order confirmation.');
  if (address.length < 8 || address.length > 2000) return error('Enter a delivery address.');
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) return error('Cart is empty or has too many lines.');
  const provider = process.env.MARKETPLACE_PAYMENT_PROVIDER || 'manual';
  if (!['manual', 'simulated', 'stripe'].includes(provider)) return error('Marketplace payment provider configuration is invalid.', 503);
  if (provider === 'stripe') return error('Stripe payment processing is not enabled yet.', 503);
  if (provider === 'simulated' && !simulatedPaymentEnabled()) return error('Simulated payments are disabled outside an explicitly enabled non-production environment.', 503);

  const simulatePayment = simulatedPaymentEnabled();
  // Only the explicitly enabled simulated payment provider creates test orders.
  // Client requests and legacy MARKETPLACE_TEST_MODE flags cannot expose test fixtures.
  const orderIsTestData = simulatePayment;
  const orderTestBatchId = simulatePayment
    ? (process.env.MARKETPLACE_PAYMENT_TEST_BATCH_ID || 'marketplace-payment-simulation')
    : null;
  const normalized = [];
  for (const item of items) {
    const productId = String(item?.product_id || '');
    const variantId = item?.variant_id == null || item.variant_id === '' ? null : String(item.variant_id);
    const quantity = Number(item?.quantity);
    if (!uuidPattern.test(productId) || (variantId && !uuidPattern.test(variantId)) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return error('A cart line is invalid.');
    normalized.push({productId,variantId,quantity});
  }
  const merged = new Map();
  for (const item of normalized) {
    const key = item.productId+'|'+(item.variantId||'base');
    const existing = merged.get(key);
    if (existing) existing.quantity += item.quantity;
    else merged.set(key,{...item});
  }
  const checkoutLines = [...merged.values()].sort((a,b) => a.productId.localeCompare(b.productId) || String(a.variantId || '').localeCompare(String(b.variantId || '')));
  if (checkoutLines.some((item) => item.quantity > 20)) return error('Maximum quantity per product/variant is 20.');
  const requestFingerprint = createHash('sha256').update(JSON.stringify({
    name, phone, email, address, items: checkoutLines, provider,
    simulatePayment, orderTestBatchId,
  })).digest('hex');
  const client = await pool.connect();
  let committedOrder = null;
  let payment = null;
  let lines = [];
  let replayed = false;
  let emailRetryAllowed = true;
  try {
    await client.query('BEGIN');
    await client.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      ['marketplace-checkout:'+idempotencyKey],
    );
    const existing = await client.query(
      `SELECT ci.request_fingerprint,o.*,
              (o.created_at > now() - interval '23 hours') AS email_retry_allowed
       FROM private.marketplace_checkout_idempotency ci
       JOIN public.marketplace_orders o ON o.id=ci.order_id
       WHERE ci.idempotency_key=$1
       FOR UPDATE OF ci`,
      [idempotencyKey],
    );
    if (existing.rows.length) {
      if (existing.rows[0].request_fingerprint !== requestFingerprint) {
        await client.query('ROLLBACK');
        return error('This checkout key was already used with different order details. Start a new checkout attempt.', 409);
      }
      const { request_fingerprint: _requestFingerprint, email_retry_allowed: retryAllowed, ...orderRecord } = existing.rows[0];
      emailRetryAllowed = retryAllowed === true;
      committedOrder = orderRecord;
      const itemResult = await client.query(
        `SELECT marketplace_product_id AS product_id,
                marketplace_variant_id AS variant_id,
                product_name,variant_name,sku,unit_price,quantity,line_total,options
         FROM public.marketplace_order_items
         WHERE order_id=$1
         ORDER BY created_at,id`,
        [committedOrder.id],
      );
      lines = itemResult.rows.map((line) => ({
        ...line,
        unit_price: String(line.unit_price),
        line_total: String(line.line_total),
      }));
      const paymentResult = await client.query(
        `SELECT provider,provider_reference,status,is_test_data
         FROM public.marketplace_payment_attempts
         WHERE order_id=$1
         ORDER BY created_at DESC,id DESC
         LIMIT 1`,
        [committedOrder.id],
      );
      if (paymentResult.rowCount) {
        payment = {
          provider: paymentResult.rows[0].provider,
          reference: paymentResult.rows[0].provider_reference,
          status: paymentResult.rows[0].status,
          is_test_data: paymentResult.rows[0].is_test_data,
        };
      }
      await client.query('COMMIT');
      replayed = true;
    } else {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [phone]);
    const recentOrders = await client.query(
      "SELECT COUNT(*)::int AS count FROM public.marketplace_orders WHERE customer_phone = $1 AND created_at >= now() - interval '1 hour'",
      [phone]
    );
    if (recentOrders.rows[0]?.count >= 5) {
      await client.query('ROLLBACK');
      return error('Too many checkout attempts for this contact number. Please try again later.', 429);
    }
    await client.query('SELECT public.expire_marketplace_inventory_reservations($1, NULL)', [25]);
    lines = [];
    let totalCents=0;
    for (const item of checkoutLines) {
      const pr=await client.query(
        `SELECT mp.id,mp.name,mp.sku,mp.price,mp.image_url
         FROM public.marketplace_products mp
         JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
         WHERE mp.id=$1 AND mp.is_active IS TRUE
           AND (
             (mp.is_test_data IS NOT TRUE AND mp.test_batch_id IS NULL AND mp.marketplace_visible IS TRUE)
             OR (
               mp.is_test_data IS TRUE
               AND $2::boolean IS TRUE
               AND mp.test_batch_id = $3
             )
           )
           AND (
             mc.slug <> 'pharmaceuticals'
             OR (
               mp.is_test_data IS TRUE
               AND $2::boolean IS TRUE
               AND mp.test_batch_id = $3
             )
             OR ${pharmaceuticalEligibilitySql('mp')}
           )
         FOR UPDATE OF mp`,
        [item.productId, simulatePayment, orderTestBatchId],
      );
      if (!pr.rowCount) { await client.query('ROLLBACK'); return error('A product is no longer available or is not approved for sale.',409); }
      const product=pr.rows[0];
      let unitPrice=Number(product.price), variantName='', variantSku=product.sku, options={};
      if (item.variantId) {
        const vr=await client.query('SELECT id,name,sku,price,options FROM public.marketplace_product_variants WHERE id=$1 AND marketplace_product_id=$2 AND is_active IS TRUE FOR UPDATE',[item.variantId,item.productId]);
        if (!vr.rowCount) { await client.query('ROLLBACK'); return error('A selected variant is no longer available.',409); }
        const variant=vr.rows[0]; unitPrice=Number(variant.price); options=variant.options||{}; variantName=variant.name?.trim() || Object.values(options).map(value => Array.isArray(value) ? value.join(', ') : String(value)).join(' · '); variantSku=variant.sku;
      } else {
        const count=await client.query('SELECT COUNT(*)::int count FROM public.marketplace_product_variants WHERE marketplace_product_id=$1 AND is_active IS TRUE',[item.productId]);
        if (count.rows[0].count>0) { await client.query('ROLLBACK'); return error('Choose a variant for this product.'); }
      }
      const cents=Math.round(unitPrice*100);
      const lineCents=cents*item.quantity;
      totalCents+=lineCents;
      if (!Number.isSafeInteger(totalCents) || totalCents>100000000) { await client.query('ROLLBACK'); return error('Order total is too large.'); }
      lines.push({product_id:product.id,variant_id:item.variantId,product_name:product.name,variant_name:variantName,sku:variantSku,unit_price:(cents/100).toFixed(2),quantity:item.quantity,line_total:(lineCents/100).toFixed(2),options});
    }
    const number = orderNumber();
    const orderResult=await client.query(
      "INSERT INTO public.marketplace_orders(order_number,customer_name,customer_phone,customer_email,delivery_address,subtotal,status,payment_status,reservation_expires_at,is_test_data,test_batch_id) VALUES($1,$2,$3,$4,$5,$6,'pending','unpaid',now()+interval '30 minutes',$7,$8) RETURNING id,order_number,customer_name,customer_phone,customer_email,delivery_address,subtotal,status,payment_status,reservation_expires_at,is_test_data,test_batch_id,created_at",
      [number,name,phone,email,address,(totalCents/100).toFixed(2),orderIsTestData,orderTestBatchId]
    );
    committedOrder = orderResult.rows[0];
    for (const line of lines) {
      const orderItem=await client.query(
        'INSERT INTO public.marketplace_order_items(order_id,marketplace_product_id,marketplace_variant_id,product_name,variant_name,sku,unit_price,quantity,line_total,options) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id',
        [committedOrder.id,line.product_id,line.variant_id,line.product_name,line.variant_name,line.sku,line.unit_price,line.quantity,line.line_total,JSON.stringify(line.options)]
      );
      const balance=await client.query(`
        SELECT id,on_hand_quantity,reserved_quantity,is_initialized
        FROM public.marketplace_inventory_balances
        WHERE marketplace_product_id=$1
          AND marketplace_variant_id IS NOT DISTINCT FROM $2::uuid
        FOR UPDATE
      `,[line.product_id,line.variant_id]);
      if(!balance.rowCount||!balance.rows[0].is_initialized){
        await client.query('ROLLBACK');
        return error('This product is not available for purchase yet.',409);
      }
      const stock=balance.rows[0];
      if(stock.on_hand_quantity-stock.reserved_quantity<line.quantity){
        await client.query('ROLLBACK');
        return error('There is not enough available stock for one or more cart items.',409);
      }
      await client.query(
        'UPDATE public.marketplace_inventory_balances SET reserved_quantity=reserved_quantity+$1,updated_at=now() WHERE id=$2',
        [line.quantity,stock.id]
      );
      await client.query(`
        INSERT INTO public.marketplace_inventory_reservations
          (order_id,order_item_id,marketplace_product_id,marketplace_variant_id,quantity,status)
        VALUES($1,$2,$3,$4,$5,'reserved')
      `,[committedOrder.id,orderItem.rows[0].id,line.product_id,line.variant_id,line.quantity]);
      await client.query(`
        INSERT INTO public.marketplace_inventory_movements
          (marketplace_product_id,marketplace_variant_id,movement_type,
           quantity_delta,reserved_delta,source_type,source_id,reason)
        VALUES($1,$2,'reservation',0,$3,'order',$4,'Checkout stock reservation')
      `,[line.product_id,line.variant_id,line.quantity,committedOrder.id]);
    }

    if (simulatePayment) {
      const reference = `SIM-${committedOrder.order_number}`;
      const attempt = await client.query(`
        INSERT INTO public.marketplace_payment_attempts
          (order_id,provider,provider_reference,amount,currency,status,is_test_data,metadata)
        VALUES($1,'simulated',$2,$3,'ZAR','succeeded',TRUE,$4::jsonb)
        RETURNING id
      `, [committedOrder.id,reference,committedOrder.subtotal,JSON.stringify({mode:'non_production_test',no_funds_collected:true})]);
      await client.query("SELECT set_config('app.payment_attempt_id',$1,true)", [attempt.rows[0].id]);
      const paid = await client.query(
        "UPDATE public.marketplace_orders SET status='confirmed',payment_status='paid',updated_at=now() WHERE id=$1 RETURNING status,payment_status",
        [committedOrder.id],
      );
      committedOrder.status = paid.rows[0].status;
      committedOrder.payment_status = paid.rows[0].payment_status;
      payment = { provider: 'simulated', reference, status: 'succeeded', is_test_data: true };
      await commitOrderInventory(client, committedOrder.id);
      if (committedOrder.is_test_data !== true) {
        await recordPurchaseMetrics(client, committedOrder.id);
      }
    }

    await client.query(
      `INSERT INTO private.marketplace_checkout_idempotency
        (idempotency_key,request_fingerprint,order_id)
       VALUES($1,$2,$3)`,
      [idempotencyKey,requestFingerprint,committedOrder.id],
    );
    await client.query('COMMIT');
    }
  } catch(e) {
    await client.query('ROLLBACK').catch(()=>{});
    console.error('[marketplace-orders] create failed',{code:e?.code||null});
    return error('Unable to create marketplace order right now.',500);
  } finally { client.release(); }

  let emailDelivery = { status: committedOrder.confirmation_email_status || 'pending' };
  // A replay may retry an uncertain/failed email attempt. Resend receives a stable
  // order-scoped idempotency key, so an accepted message is not sent twice.
  if (emailDelivery.status !== 'sent' && (!replayed || emailRetryAllowed)) {
    try {
      emailDelivery = await sendMarketplaceOrderEmail({
        order: committedOrder,
        items: lines,
        payment,
      });
      await pool.query(
        `UPDATE public.marketplace_orders
         SET confirmation_email_status=$1,
             confirmation_email_id=$2,
             confirmation_email_sent_at=CASE WHEN $1='sent' THEN now() ELSE confirmation_email_sent_at END,
             confirmation_email_error=$3,
             updated_at=now()
         WHERE id=$4`,
        [emailDelivery.status,emailDelivery.id || null,emailDelivery.error || null,committedOrder.id],
      );
    } catch (emailError) {
      console.error('[marketplace-orders] confirmation email tracking failed', { code: emailError?.code || null });
      emailDelivery = { status: 'failed', error: 'Email delivery status could not be recorded.' };
    }
  } else if (replayed && emailDelivery.status !== 'sent' && !emailRetryAllowed) {
    emailDelivery = { status: 'failed', error: 'Confirmation email requires support review.' };
    await pool.query(
      `UPDATE public.marketplace_orders
       SET confirmation_email_status='failed',
           confirmation_email_error=$1,
           updated_at=now()
       WHERE id=$2 AND confirmation_email_status <> 'sent'`,
      [emailDelivery.error,committedOrder.id],
    );
  }
  return json({
    order: {
      ...committedOrder,
      subtotal: Number(committedOrder.subtotal),
      items: lines,
      payment_provider: payment?.provider || null,
      payment_reference: payment?.reference || null,
      confirmation_email_status: emailDelivery.status,
    },
  }, replayed ? 200 : 201, replayed ? { 'Idempotency-Replayed': 'true' } : {});
}

async function authorizeSuperAdmin(request) {
  const admin=await requireAdmin(request,pool);
  if(!admin) return {response:error('Authentication required.',401)};
  if(admin.role!=='super_admin') return {response:error('Super Admin access required.',403)};
  return {admin};
}
async function adminList(request) {
  const auth=await authorizeSuperAdmin(request); if(auth.response) return auth.response;
  const url=new URL(request.url);
  const status=url.searchParams.get('status');
  const values=[]; const where=[];
  if(status&&orderStatuses.includes(status)){values.push(status);where.push('o.status=$1');}
  if(!canViewMarketplaceTestFixtures()) where.push('o.is_test_data IS NOT TRUE AND o.test_batch_id IS NULL');
  const orders=await pool.query('SELECT o.* FROM public.marketplace_orders o '+(where.length?'WHERE '+where.join(' AND '):'')+' ORDER BY o.created_at DESC LIMIT 200',values);
  if(!orders.rowCount) return json({orders:[]},200,{'Cache-Control':'private,no-store'});
  const ids=orders.rows.map(o=>o.id);
  const items=await pool.query('SELECT * FROM public.marketplace_order_items WHERE order_id=ANY($1::uuid[]) ORDER BY created_at',[ids]);
  const paymentAttempts=await pool.query(
    `SELECT id,order_id,provider,provider_reference,amount,currency,status,is_test_data,created_at
     FROM public.marketplace_payment_attempts
     WHERE order_id=ANY($1::uuid[])
     ORDER BY created_at DESC`,
    [ids],
  );
  const refundAttempts=await pool.query(
    `SELECT id,order_id,provider,provider_reference,amount,currency,status,is_test_data,created_at
     FROM public.marketplace_refund_attempts
     WHERE order_id=ANY($1::uuid[])
     ORDER BY created_at DESC`,
    [ids],
  );
  const refunds=await pool.query(`
    SELECT r.id,r.order_id,r.refund_reference,r.refund_amount,r.currency,
           r.refund_status,r.reason,r.simulated_at,r.is_test_data
    FROM public.marketplace_test_refunds r
    JOIN public.marketplace_orders o
      ON o.id=r.order_id
     AND o.test_batch_id=r.test_batch_id
    WHERE r.order_id=ANY($1::uuid[])
      AND r.is_test_data IS TRUE
      AND o.is_test_data IS TRUE
    ORDER BY r.simulated_at DESC,r.created_at DESC
  `,[ids]);
  const itemMap=new Map();
  for(const item of items.rows){const list=itemMap.get(item.order_id)||[];list.push(item);itemMap.set(item.order_id,list);}
  const paymentAttemptMap=new Map();
  for(const attempt of paymentAttempts.rows){
    const list=paymentAttemptMap.get(attempt.order_id)||[];
    list.push({...attempt,amount:Number(attempt.amount)});
    paymentAttemptMap.set(attempt.order_id,list);
  }
  const refundMap=new Map();
  for(const refund of refunds.rows){
    const list=refundMap.get(refund.order_id)||[];
    list.push({...refund,refund_amount:Number(refund.refund_amount),is_test_data:true});
    refundMap.set(refund.order_id,list);
  }
  const refundAttemptMap=new Map();
  for(const attempt of refundAttempts.rows){
    const list=refundAttemptMap.get(attempt.order_id)||[];
    list.push({...attempt,amount:Number(attempt.amount)});
    refundAttemptMap.set(attempt.order_id,list);
  }
  return json({orders:orders.rows.map(o=>({
    ...o,
    subtotal:Number(o.subtotal),
    items:itemMap.get(o.id)||[],
    payment_attempts:paymentAttemptMap.get(o.id)||[],
    refund_attempts:o.is_test_data===true?refundAttemptMap.get(o.id)||[]:[],
    test_refunds:o.is_test_data===true?refundMap.get(o.id)||[]:[],
  }))},200,{'Cache-Control':'private,no-store'});
}
async function updateOrder(request,body) {
  const auth=await authorizeSuperAdmin(request); if(auth.response) return auth.response;
  const admin=auth.admin;
  const id=String(body?.id||''); const status=String(body?.status||''); const payment=body?.payment_status==null?null:String(body.payment_status);
  if(!uuidPattern.test(id)) return error('Invalid order ID.');
  if(!orderStatuses.includes(status)) return error('Invalid order status.');
  if(payment!==null&&!paymentStatuses.includes(payment)) return error('Invalid payment status.');
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      "SELECT set_config('app.actor_email',$1,true), set_config('app.actor_id',$2,true)",
      [admin.email || '', admin.id],
    );
    const previous=await client.query('SELECT order_number,payment_status,status,subtotal,is_test_data,reservation_expires_at,(reservation_expires_at IS NOT NULL AND reservation_expires_at <= now()) AS reservation_expired FROM public.marketplace_orders WHERE id=$1 FOR UPDATE',[id]);
    if(!previous.rowCount){await client.query('ROLLBACK');return error('Order not found.',404);}
    const previousStatus=previous.rows[0].status;
    const previousPayment=previous.rows[0].payment_status;
    const wasPaid=previousPayment==='paid';
    const nextPayment=payment===null?previousPayment:payment;
    if(!canTransitionMarketplaceOrder(previousStatus,status)){
      await client.query('ROLLBACK');
      return error('This order status transition is not permitted.',409);
    }
    if(payment!==null&&!canTransitionMarketplacePayment(previousPayment,nextPayment)){
      await client.query('ROLLBACK');
      return error('This payment status transition is not permitted.',409);
    }
    if(nextPayment==='refunded'&&!['cancelled','delivered'].includes(status)){
      await client.query('ROLLBACK');
      return error('A full refund must be paired with a cancelled or delivered order.',409);
    }
    if(nextPayment==='failed'&&status!=='cancelled'){
      await client.query('ROLLBACK');
      return error('A failed payment must cancel the order and release its reservation.',409);
    }
    if(status==='cancelled'&&(wasPaid||nextPayment==='paid')&&nextPayment!=='refunded'){
      await client.query('ROLLBACK');
      return error('Refund the paid order before cancelling it.',409);
    }
    if(!wasPaid&&previous.rows[0].reservation_expired){
      await client.query('SELECT public.expire_marketplace_inventory_reservations($1,$2)',[1,id]);
      await client.query('COMMIT');
      return error('This order reservation has expired. Create a new order before confirming payment.',409);
    }
    if(!wasPaid&&nextPayment==='paid'){
      const verification=normalizeMarketplacePaymentVerification(
        body?.payment_verification,
        previous.rows[0].subtotal,
      );
      if(!verification||!admin.id||!admin.email){
        await client.query('ROLLBACK');
        return error('Payment confirmation requires a verified amount matching the order, a transaction or receipt reference, a verification note, and an explicit authoritative-record attestation.',400);
      }
      try {
        const recorded=await client.query(
          `INSERT INTO public.marketplace_payment_verifications
            (order_id,payment_method,transaction_reference,verified_amount,currency,
             verification_note,verified_by_admin_id,verified_by_email)
           VALUES($1,$2,$3,$4,'ZAR',$5,$6,$7)
           RETURNING id`,
          [id,verification.paymentMethod,verification.transactionReference,
            verification.verifiedAmount,verification.verificationNote,admin.id,admin.email],
        );
        await client.query(
          "SELECT set_config('app.payment_verification_id',$1,true)",
          [recorded.rows[0].id],
        );
      } catch (verificationError) {
        if (verificationError?.code === '23505') {
          await client.query('ROLLBACK');
          return error('This payment reference has already been recorded or this order already has a verification record.',409);
        }
        throw verificationError;
      }
    }
    let simulatedRefundRecord = null;
    if(wasPaid&&nextPayment==='refunded'){
      const useSimulatedRefund = body?.simulated_refund === true || body?.simulated_refund === 'true';
      if(useSimulatedRefund){
        if(previous.rows[0].is_test_data!==true || !simulatedPaymentEnabled()){
          await client.query('ROLLBACK');
          return error('Simulated refunds are restricted to test orders in the explicitly enabled non-production environment.',403);
        }
        if(previous.rows[0].status!=='delivered' || status!=='delivered'){
          await client.query('ROLLBACK');
          return error('A simulated full refund is available only after the test order has been delivered.',409);
        }
        const reference = `SIM-REFUND-${previous.rows[0].order_number}`;
        const recorded = await client.query(
          `INSERT INTO public.marketplace_refund_attempts
            (order_id,provider,provider_reference,amount,currency,status,is_test_data,metadata)
           VALUES($1,'simulated',$2,$3,'ZAR','succeeded',TRUE,$4::jsonb)
           RETURNING id,provider_reference,amount,currency,status,is_test_data,created_at`,
          [id,reference,previous.rows[0].subtotal,JSON.stringify({
            mode:'non_production_test',
            no_funds_transferred:true,
            inventory_restocked:false,
          })],
        );
        simulatedRefundRecord = recorded.rows[0];
        await client.query(
          "SELECT set_config('app.refund_attempt_id',$1,true)",
          [simulatedRefundRecord.id],
        );
      } else {
        const verification=normalizeMarketplacePaymentVerification(
          body?.refund_verification,
          previous.rows[0].subtotal,
        );
        if(!verification||!admin.id||!admin.email){
          await client.query('ROLLBACK');
          return error('Refund completion requires a verified refund amount matching the order, a refund transaction reference, a verification note, and an explicit authoritative-record attestation.',400);
        }
        try {
          const recorded=await client.query(
            `INSERT INTO public.marketplace_refund_verifications
              (order_id,refund_method,refund_reference,verified_amount,currency,
               verification_note,verified_by_admin_id,verified_by_email)
             VALUES($1,$2,$3,$4,'ZAR',$5,$6,$7)
             RETURNING id`,
            [id,verification.paymentMethod,verification.transactionReference,
              verification.verifiedAmount,verification.verificationNote,admin.id,admin.email],
          );
          await client.query(
            "SELECT set_config('app.refund_verification_id',$1,true)",
            [recorded.rows[0].id],
          );
        } catch (verificationError) {
          if (verificationError?.code === '23505') {
            await client.query('ROLLBACK');
            return error('This refund reference has already been recorded or this order already has a refund verification record.',409);
          }
          throw verificationError;
        }
      }
    }
    const result=await client.query('UPDATE public.marketplace_orders SET status=$1,payment_status=COALESCE($2,payment_status),updated_at=now() WHERE id=$3 RETURNING id,order_number,status,payment_status',[status,payment,id]);
    if(!wasPaid&&nextPayment==='paid'){
      const reservations=await client.query(`
        SELECT r.id,r.marketplace_product_id,r.marketplace_variant_id,r.quantity,
               b.id AS balance_id,b.on_hand_quantity,b.reserved_quantity
        FROM public.marketplace_inventory_reservations r
        JOIN public.marketplace_inventory_balances b
          ON b.marketplace_product_id=r.marketplace_product_id
         AND b.marketplace_variant_id IS NOT DISTINCT FROM r.marketplace_variant_id
        WHERE r.order_id=$1 AND r.status='reserved'
        ORDER BY r.marketplace_product_id,r.marketplace_variant_id NULLS FIRST
        FOR UPDATE OF r,b
      `,[id]);
      const itemCount=await client.query('SELECT COUNT(*)::int AS count FROM public.marketplace_order_items WHERE order_id=$1',[id]);
      if(reservations.rowCount!==itemCount.rows[0].count){
        await client.query('ROLLBACK');
        return error('Order inventory reservation is incomplete; payment cannot be confirmed.',409);
      }
      for(const reservation of reservations.rows){
        if(reservation.on_hand_quantity<reservation.quantity||reservation.reserved_quantity<reservation.quantity){
          await client.query('ROLLBACK');
          return error('Reserved stock is inconsistent; payment cannot be confirmed.',409);
        }
        await client.query(`
          UPDATE public.marketplace_inventory_balances
          SET on_hand_quantity=on_hand_quantity-$1,
              reserved_quantity=reserved_quantity-$1,updated_at=now()
          WHERE id=$2
        `,[reservation.quantity,reservation.balance_id]);
        await client.query("UPDATE public.marketplace_inventory_reservations SET status='committed',updated_at=now() WHERE id=$1",[reservation.id]);
        await client.query(`
          INSERT INTO public.marketplace_inventory_movements
            (marketplace_product_id,marketplace_variant_id,movement_type,
             quantity_delta,reserved_delta,source_type,source_id,reason)
          VALUES($1,$2,'fulfilment',$3,$4,'order',$5,'Payment verified; reservation committed')
        `,[reservation.marketplace_product_id,reservation.marketplace_variant_id,-reservation.quantity,-reservation.quantity,id]);
      }
    } else if(!wasPaid&&(nextPayment==='failed'||nextPayment==='refunded'||status==='cancelled')){
      const reservations=await client.query(`
        SELECT id,marketplace_product_id,marketplace_variant_id,quantity
        FROM public.marketplace_inventory_reservations
        WHERE order_id=$1 AND status='reserved'
        ORDER BY marketplace_product_id,marketplace_variant_id NULLS FIRST
        FOR UPDATE
      `,[id]);
      for(const reservation of reservations.rows){
        const released=await client.query(`
          UPDATE public.marketplace_inventory_balances
          SET reserved_quantity=reserved_quantity-$1,updated_at=now()
          WHERE marketplace_product_id=$2
            AND marketplace_variant_id IS NOT DISTINCT FROM $3::uuid
            AND reserved_quantity >= $1
          RETURNING id
        `,[reservation.quantity,reservation.marketplace_product_id,reservation.marketplace_variant_id]);
        if(!released.rowCount) throw Object.assign(new Error('Inventory reservation balance is inconsistent.'),{code:'23514'});
        await client.query("UPDATE public.marketplace_inventory_reservations SET status='released',updated_at=now() WHERE id=$1",[reservation.id]);
        await client.query(`
          INSERT INTO public.marketplace_inventory_movements
            (marketplace_product_id,marketplace_variant_id,movement_type,
             quantity_delta,reserved_delta,source_type,source_id,reason)
          VALUES($1,$2,'reservation_release',0,$3,'order',$4,$5)
        `,[reservation.marketplace_product_id,reservation.marketplace_variant_id,-reservation.quantity,id,nextPayment==='failed'?'Payment failed; reservation released':nextPayment==='refunded'?'Unpaid order marked refunded; reservation released':'Unpaid order cancelled; reservation released']);
      }
    }
    if(!wasPaid&&nextPayment==='paid'&&previous.rows[0].is_test_data!==true){
      const lines=await client.query(`SELECT oi.marketplace_product_id,oi.quantity,oi.line_total,mp.marketplace_category_id,mc.slug category_slug,msc.slug subcategory_slug
        FROM public.marketplace_order_items oi
        JOIN public.marketplace_products mp ON mp.id=oi.marketplace_product_id
        JOIN public.marketplace_categories mc ON mc.id=mp.marketplace_category_id
        JOIN public.marketplace_subcategories msc ON msc.id=mp.marketplace_subcategory_id
        WHERE oi.order_id=$1`,[id]);
      for(const line of lines.rows){
        const key=line.category_slug+'-'+line.subcategory_slug;
        await client.query(`INSERT INTO public.marketplace_discovery_metrics_daily(metric_date,tile_key,category_slug,subcategory_slug,product_id,purchases,units_sold,revenue)
          VALUES(CURRENT_DATE,$1,$2,$3,$4,1,$5,$6)
          ON CONFLICT(metric_date,tile_key) DO UPDATE SET purchases=public.marketplace_discovery_metrics_daily.purchases+1,units_sold=public.marketplace_discovery_metrics_daily.units_sold+EXCLUDED.units_sold,revenue=public.marketplace_discovery_metrics_daily.revenue+EXCLUDED.revenue`,
          [key,line.category_slug,line.subcategory_slug,line.marketplace_product_id,line.quantity,Number(line.line_total)]);
        await client.query(`INSERT INTO public.marketplace_discovery_events(event_type,tile_key,category_slug,subcategory_slug,product_id,event_value)
          VALUES('purchase',$1,$2,$3,$4,$5)`,[key,line.category_slug,line.subcategory_slug,line.marketplace_product_id,Number(line.line_total)]);
      }
    }
    await client.query('COMMIT');
    return result.rowCount?json({order:{...result.rows[0],simulated_refund:simulatedRefundRecord?{...simulatedRefundRecord,amount:Number(simulatedRefundRecord.amount)}:null}}):error('Order not found.',404);
  }catch(e){await client.query('ROLLBACK').catch(()=>{});console.error('[marketplace-orders] status update failed',{code:e?.code||null});return error('Order status could not be updated.',500);}
  finally{client.release();}
}
export default async (request) => {
  try {
    if(!process.env.SUPABASE_DB_RUNTIME_URL) return error('Marketplace order service is not configured.',500);
    if(request.method==='POST'){let body;try{body=await request.json();}catch{return error('Malformed JSON.');}return createOrder(request,body);}
    if(request.method==='GET') return adminList(request);
    if(request.method==='PATCH'){let body;try{body=await request.json();}catch{return error('Malformed JSON.');}return updateOrder(request,body);}
    return error('Method not allowed.',405);
  } catch(e) {
    console.error('[marketplace-orders] handler error',{code:e?.code||null});
    return error('Marketplace order service unavailable.',500);
  }
};
