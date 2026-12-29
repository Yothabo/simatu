import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ids = {
  product: '123e4567-e89b-42d3-a456-426614174000',
  variant: '123e4567-e89b-42d3-a456-426614174001',
  balance: '123e4567-e89b-42d3-a456-426614174002',
  order: '123e4567-e89b-42d3-a456-426614174003',
  orderItem: '123e4567-e89b-42d3-a456-426614174004',
  reservation: '123e4567-e89b-42d3-a456-426614174005',
  paymentAttempt: '123e4567-e89b-42d3-a456-426614174006',
};

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  clientQuery: vi.fn(),
  poolQuery: vi.fn(),
  release: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: mocks.poolQuery, connect: mocks.connect };
    }
  },
}));

vi.mock('../../server/functions/_shared/marketplace-order-email.mjs', () => ({
  sendMarketplaceOrderEmail: mocks.sendEmail,
}));

import marketplaceOrders from '../../server/functions/marketplace-orders.mjs';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_RUNTIME_URL', 'postgres://test');
  vi.stubEnv('MARKETPLACE_PAYMENT_PROVIDER', 'simulated');
  vi.stubEnv('MARKETPLACE_ALLOW_SIMULATED_PAYMENTS', 'true');
  vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
  vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('MARKETPLACE_PAYMENT_TEST_BATCH_ID', 'sim-014-variant-checkout');
  mocks.sendEmail.mockResolvedValue({ status: 'not_configured' });
  mocks.poolQuery.mockResolvedValue({ rowCount: 1, rows: [] });

  mocks.clientQuery.mockImplementation(async (sql: string) => {
    const query = String(sql);
    if (query.includes('SELECT COUNT(*)::int AS count FROM public.marketplace_orders')) {
      return { rowCount: 1, rows: [{ count: 0 }] };
    }
    if (query.includes('FROM public.marketplace_products mp')) {
      return { rowCount: 1, rows: [{
        id: ids.product,
        name: 'Oxy 500 mg',
        sku: 'OXY-500',
        price: '40.00',
        image_url: null,
      }] };
    }
    if (query.includes('FROM public.marketplace_product_variants WHERE id=$1')) {
      return { rowCount: 1, rows: [{
        id: ids.variant,
        name: '',
        sku: 'OXY-500-20',
        price: '49.99',
        options: { package_size: '20 tablets' },
      }] };
    }
    if (query.includes('INSERT INTO public.marketplace_orders')) {
      return { rowCount: 1, rows: [{
        id: ids.order,
        order_number: 'SIM014-TEST-001',
        customer_name: 'Test Customer',
        customer_phone: '0712345678',
        customer_email: 'test@example.com',
        delivery_address: '123 Test Street, Johannesburg',
        subtotal: '99.98',
        status: 'pending',
        payment_status: 'unpaid',
        reservation_expires_at: new Date(Date.now() + 1800000).toISOString(),
        is_test_data: true,
        test_batch_id: 'sim-014-variant-checkout',
        created_at: new Date().toISOString(),
      }] };
    }
    if (query.includes('INSERT INTO public.marketplace_order_items')) {
      return { rowCount: 1, rows: [{ id: ids.orderItem }] };
    }
    if (query.includes('FROM public.marketplace_inventory_balances')) {
      return { rowCount: 1, rows: [{
        id: ids.balance,
        on_hand_quantity: 8,
        reserved_quantity: 2,
        is_initialized: true,
      }] };
    }
    if (query.includes('INSERT INTO public.marketplace_payment_attempts')) {
      return { rowCount: 1, rows: [{ id: ids.paymentAttempt }] };
    }
    if (query.includes("UPDATE public.marketplace_orders SET status='confirmed'")) {
      return { rowCount: 1, rows: [{ status: 'confirmed', payment_status: 'paid' }] };
    }
    if (query.includes('FROM public.marketplace_inventory_reservations r')) {
      return { rowCount: 1, rows: [{
        id: ids.reservation,
        marketplace_product_id: ids.product,
        marketplace_variant_id: ids.variant,
        quantity: 2,
        balance_id: ids.balance,
        on_hand_quantity: 8,
        reserved_quantity: 4,
      }] };
    }
    if (query.includes('SELECT COUNT(*)::int AS count FROM public.marketplace_order_items')) {
      return { rowCount: 1, rows: [{ count: 1 }] };
    }
    return { rowCount: 1, rows: [] };
  });

  mocks.connect.mockResolvedValue({
    query: mocks.clientQuery,
    release: mocks.release,
  });
});

afterEach(() => vi.unstubAllEnvs());

describe('marketplace variant checkout inventory integrity', () => {
  it('reserves and commits stock against the selected stable variant ID', async () => {
    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': '123e4567-e89b-42d3-a456-426614174100' },
        body: JSON.stringify({
          customer_name: 'Test Customer',
          customer_phone: '0712345678',
          customer_email: 'test@example.com',
          delivery_address: '123 Test Street, Johannesburg',
          items: [{ product_id: ids.product, variant_id: ids.variant, quantity: 2 }],
        }),
      },
    ));

    expect(response.status).toBe(201);
    const payload = await response.json();
    expect(payload.order).toMatchObject({
      status: 'confirmed',
      payment_status: 'paid',
      is_test_data: true,
      test_batch_id: 'sim-014-variant-checkout',
    });
    expect(payload.order.items[0]).toMatchObject({
      variant_id: ids.variant,
      variant_name: '20 tablets',
      sku: 'OXY-500-20',
      unit_price: '49.99',
      quantity: 2,
      options: { package_size: '20 tablets' },
    });

    const calls = mocks.clientQuery.mock.calls.map(([sql, params]) => ({
      sql: String(sql),
      params,
    }));
    const orderItem = calls.find(({ sql }) => sql.includes('INSERT INTO public.marketplace_order_items'));
    expect(orderItem?.params?.[2]).toBe(ids.variant);
    expect(JSON.parse(orderItem?.params?.[9] as string)).toEqual({ package_size: '20 tablets' });

    const stockRead = calls.find(({ sql }) => sql.includes('FROM public.marketplace_inventory_balances'));
    expect(stockRead?.params).toEqual([ids.product, ids.variant]);

    const reservation = calls.find(({ sql }) => sql.includes('INSERT INTO public.marketplace_inventory_reservations'));
    expect(reservation?.params).toEqual([ids.order, ids.orderItem, ids.product, ids.variant, 2]);

    const reserveMovement = calls.find(({ sql }) => sql.includes("'reservation',0,$3,'order'"));
    expect(reserveMovement?.params).toEqual([ids.product, ids.variant, 2, ids.order]);

    const fulfilmentMovement = calls.find(({ sql }) => sql.includes("'fulfilment',$3,$4,'order'"));
    expect(fulfilmentMovement?.params).toEqual([ids.product, ids.variant, -2, -2, ids.order]);

    expect(calls.some(({ sql, params }) =>
      sql.includes('UPDATE public.marketplace_inventory_balances')
      && sql.includes('on_hand_quantity=on_hand_quantity-$1')
      && params?.[1] === ids.balance,
    )).toBe(true);
    expect(calls.some(({ sql, params }) =>
      sql.includes("UPDATE public.marketplace_inventory_reservations SET status='committed'")
      && params?.[0] === ids.reservation,
    )).toBe(true);
    expect(calls.some(({ sql }) => sql === 'COMMIT')).toBe(true);
    expect(calls.some(({ sql }) => sql === 'ROLLBACK')).toBe(false);
  });
});
