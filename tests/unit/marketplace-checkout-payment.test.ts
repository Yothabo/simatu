import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  clientQuery: vi.fn(),
  poolQuery: vi.fn(),
  release: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { connect: mocks.connect, query: mocks.poolQuery };
    }
  },
}));

vi.mock('../../server/functions/_shared/auth.mjs', () => ({
  requireAdmin: vi.fn(),
}));

import marketplaceOrders from '../../server/functions/marketplace-orders.mjs';

const productId = '123e4567-e89b-42d3-a456-426614174000';
const orderId = '223e4567-e89b-42d3-a456-426614174000';
const orderItemId = '323e4567-e89b-42d3-a456-426614174000';
const balanceId = '423e4567-e89b-42d3-a456-426614174000';
const reservationId = '523e4567-e89b-42d3-a456-426614174000';
const paymentAttemptId = '623e4567-e89b-42d3-a456-426614174000';

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_RUNTIME_URL', 'postgres://test');
  vi.stubEnv('MARKETPLACE_PAYMENT_PROVIDER', 'simulated');
  vi.stubEnv('MARKETPLACE_ALLOW_SIMULATED_PAYMENTS', 'true');
  vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
  vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('RESEND_API_KEY', '');
  vi.stubEnv('RESEND_FROM_EMAIL', '');

  mocks.clientQuery.mockImplementation(async (sql: string) => {
    if (sql.includes('SELECT COUNT(*)::int AS count FROM public.marketplace_orders')) {
      return { rowCount: 1, rows: [{ count: 0 }] };
    }
    if (sql.includes('FROM public.marketplace_products mp')) {
      return { rowCount: 1, rows: [{
        id: productId,
        name: 'Test marketplace product',
        sku: 'TEST-001',
        price: '49.99',
        image_url: 'https://example.test/product.jpg',
      }] };
    }
    if (sql.includes('SELECT COUNT(*)::int count FROM public.marketplace_product_variants')) {
      return { rowCount: 1, rows: [{ count: 0 }] };
    }
    if (sql.includes('INSERT INTO public.marketplace_orders')) {
      return { rowCount: 1, rows: [{
        id: orderId,
        order_number: 'SM-091226-ABCDEF1234567890',
        customer_name: 'Test Customer',
        customer_phone: '27821234567',
        customer_email: 'customer@example.com',
        delivery_address: '12 Test Road, Johannesburg',
        subtotal: '49.99',
        status: 'pending',
        payment_status: 'unpaid',
        is_test_data: true,
        test_batch_id: 'marketplace-payment-simulation',
        created_at: '2026-12-09T18:00:00.000Z',
      }] };
    }
    if (sql.includes('INSERT INTO public.marketplace_order_items')) {
      return { rowCount: 1, rows: [{ id: orderItemId }] };
    }
    if (sql.includes('FROM public.marketplace_inventory_balances') && sql.includes('FOR UPDATE')) {
      return { rowCount: 1, rows: [{
        id: balanceId,
        on_hand_quantity: 5,
        reserved_quantity: 0,
        is_initialized: true,
      }] };
    }
    if (sql.includes('INSERT INTO public.marketplace_payment_attempts')) {
      return { rowCount: 1, rows: [{ id: paymentAttemptId }] };
    }
    if (sql.includes("UPDATE public.marketplace_orders SET status='confirmed'")) {
      return { rowCount: 1, rows: [{ status: 'confirmed', payment_status: 'paid' }] };
    }
    if (sql.includes('FROM public.marketplace_inventory_reservations r')) {
      return { rowCount: 1, rows: [{
        id: reservationId,
        marketplace_product_id: productId,
        marketplace_variant_id: null,
        quantity: 1,
        balance_id: balanceId,
        on_hand_quantity: 5,
        reserved_quantity: 1,
      }] };
    }
    if (sql.includes('SELECT COUNT(*)::int AS count FROM public.marketplace_order_items')) {
      return { rowCount: 1, rows: [{ count: 1 }] };
    }
    return { rowCount: 0, rows: [] };
  });

  mocks.connect.mockResolvedValue({
    query: mocks.clientQuery,
    release: mocks.release,
  });
  mocks.poolQuery.mockResolvedValue({ rowCount: 1, rows: [] });
});

describe('marketplace simulated checkout lifecycle', () => {
  it('creates a real order, records a test payment, commits inventory and reports email delivery honestly', async () => {
    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': '123e4567-e89b-42d3-a456-426614174100' },
        body: JSON.stringify({
          customer_name: 'Test Customer',
          customer_phone: '+27 82 123 4567',
          customer_email: 'customer@example.com',
          delivery_address: '12 Test Road, Johannesburg',
          items: [{ product_id: productId, quantity: 1 }],
        }),
      },
    ));
    const body = await response.json();
    const queries = mocks.clientQuery.mock.calls.map(([sql]) => String(sql));

    expect(response.status).toBe(201);
    expect(body.order).toMatchObject({
      order_number: 'SM-091226-ABCDEF1234567890',
      status: 'confirmed',
      payment_status: 'paid',
      payment_provider: 'simulated',
      payment_reference: 'SIM-SM-091226-ABCDEF1234567890',
      confirmation_email_status: 'not_configured',
    });
    expect(queries.some((sql) => sql.includes('INSERT INTO public.marketplace_payment_attempts'))).toBe(true);
    const productLookup = mocks.clientQuery.mock.calls.find(([sql]) => String(sql).includes('FROM public.marketplace_products mp'));
    expect(String(productLookup?.[0])).toContain('mp.is_test_data IS NOT TRUE');
    expect(String(productLookup?.[0])).toContain('mp.test_batch_id = $3');
    expect(String(productLookup?.[0])).toContain("mc.slug <> 'pharmaceuticals'");
    expect(String(productLookup?.[0])).toContain("mp.is_test_data IS TRUE");
    expect(String(productLookup?.[0])).toContain("pad.attribute_key = 'sale_eligibility'");
    expect(productLookup?.[1]).toEqual([productId, true, 'marketplace-payment-simulation']);
    const orderInsert = mocks.clientQuery.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO public.marketplace_orders'));
    expect(orderInsert?.[1]?.slice(-2)).toEqual([true, 'marketplace-payment-simulation']);
    expect(queries.some((sql) => sql.includes('set_config(\'app.payment_attempt_id\''))).toBe(true);
    expect(queries.some((sql) => sql.includes("SET status='committed'"))).toBe(true);
    expect(queries.some((sql) => sql.includes("'fulfilment'"))).toBe(true);
    expect(queries.some((sql) => sql.includes('marketplace_discovery_metrics_daily'))).toBe(false);
    expect(mocks.clientQuery).toHaveBeenCalledWith('COMMIT');
    expect(mocks.poolQuery).toHaveBeenCalledWith(
      expect.stringContaining('confirmation_email_status=$1'),
      ['not_configured', null, null, orderId],
    );
    expect(mocks.release).toHaveBeenCalledOnce();
  });

  it('blocks simulated checkout on Vercel production even when testing fixture flags are set', async () => {
    vi.stubEnv('CONTEXT', 'production');

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': '123e4567-e89b-42d3-a456-426614174100' },
        body: JSON.stringify({
          customer_name: 'Test Customer',
          customer_phone: '+27 82 123 4567',
          customer_email: 'customer@example.com',
          delivery_address: '12 Test Road, Johannesburg',
          items: [{ product_id: productId, quantity: 1 }],
        }),
      },
    ));

    expect(response.status).toBe(503);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('does not let the legacy test-mode flag expose synthetic products to checkout', async () => {
    vi.stubEnv('MARKETPLACE_PAYMENT_PROVIDER', 'manual');
    vi.stubEnv('MARKETPLACE_TEST_MODE', 'true');
    vi.stubEnv('MARKETPLACE_TEST_BATCH_ID', 'historical-fixture-batch');
    vi.stubEnv('CONTEXT', 'deploy-preview');
    mocks.clientQuery.mockImplementation(async (sql: string) => {
      if (sql.includes('SELECT COUNT(*)::int AS count FROM public.marketplace_orders')) {
        return { rowCount: 1, rows: [{ count: 0 }] };
      }
      if (sql.includes('FROM public.marketplace_products mp')) {
        return { rowCount: 0, rows: [] };
      }
      return { rowCount: 0, rows: [] };
    });

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': '123e4567-e89b-42d3-a456-426614174100' },
        body: JSON.stringify({
          customer_name: 'Test Customer',
          customer_phone: '+27 82 123 4567',
          customer_email: 'customer@example.com',
          delivery_address: '12 Test Road, Johannesburg',
          items: [{ product_id: productId, quantity: 1 }],
        }),
      },
    ));

    expect(response.status).toBe(409);
    const productLookup = mocks.clientQuery.mock.calls.find(([sql]) => String(sql).includes('FROM public.marketplace_products mp'));
    expect(String(productLookup?.[0])).toContain('mp.is_test_data IS NOT TRUE');
    expect(productLookup?.[1]).toEqual([productId, false, null]);
    expect(mocks.clientQuery.mock.calls.some(([sql]) => String(sql).includes('INSERT INTO public.marketplace_orders'))).toBe(false);
  });
});
