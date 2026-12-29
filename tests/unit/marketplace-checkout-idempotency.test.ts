import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ids = {
  product: '123e4567-e89b-42d3-a456-426614174000',
  order: '223e4567-e89b-42d3-a456-426614174000',
  item: '323e4567-e89b-42d3-a456-426614174000',
  balance: '423e4567-e89b-42d3-a456-426614174000',
};
const checkoutKey = '523e4567-e89b-42d3-a456-426614174000';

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
      return { connect: mocks.connect, query: mocks.poolQuery };
    }
  },
}));

vi.mock('../../server/functions/_shared/auth.mjs', () => ({
  requireAdmin: vi.fn(),
}));

vi.mock('../../server/functions/_shared/marketplace-order-email.mjs', () => ({
  sendMarketplaceOrderEmail: mocks.sendEmail,
}));

import marketplaceOrders from '../../server/functions/marketplace-orders.mjs';

let storedAttempt: { key: string; fingerprint: string } | null = null;
let emailRetryAllowed = true;
let storedEmailStatus: 'sent' | 'failed' = 'sent';
const orderRecord = {
  id: ids.order,
  order_number: 'SM-291226-IDEMPOTENT',
  customer_name: 'Test Customer',
  customer_phone: '27821234567',
  customer_email: 'test@example.com',
  delivery_address: '123 Test Street, Johannesburg',
  subtotal: '49.99',
  status: 'pending',
  payment_status: 'unpaid',
  reservation_expires_at: '2026-12-29T15:00:00.000Z',
  is_test_data: false,
  test_batch_id: null,
  created_at: '2026-12-29T14:30:00.000Z',
  confirmation_email_status: 'sent',
};

const itemRecord = {
  product_id: ids.product,
  variant_id: null,
  product_name: 'Test marketplace product',
  variant_name: '',
  sku: 'TEST-001',
  unit_price: '49.99',
  quantity: 1,
  line_total: '49.99',
  options: {},
};

function makeRequest(body: Record<string, unknown>, key = checkoutKey) {
  return new Request('https://simatu.example/api/marketplace-orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: JSON.stringify(body),
  });
}

const checkoutBody = {
  customer_name: 'Test Customer',
  customer_phone: '+27 82 123 4567',
  customer_email: 'test@example.com',
  delivery_address: '123 Test Street, Johannesburg',
  items: [{ product_id: ids.product, quantity: 1 }],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_RUNTIME_URL', 'postgres://test');
  vi.stubEnv('MARKETPLACE_PAYMENT_PROVIDER', 'manual');
  vi.stubEnv('RESEND_API_KEY', 're_test_key');
  vi.stubEnv('RESEND_FROM_EMAIL', 'Simatu <orders@example.com>');
  storedAttempt = null;
  emailRetryAllowed = true;
  storedEmailStatus = 'sent';
  mocks.sendEmail.mockResolvedValue({ status: 'sent', id: 'resend-order-email-123' });
  mocks.poolQuery.mockResolvedValue({ rowCount: 1, rows: [] });

  mocks.clientQuery.mockImplementation(async (sql: string, params: unknown[] = []) => {
    const query = String(sql);
    if (query.includes('FROM private.marketplace_checkout_idempotency')) {
      if (!storedAttempt || storedAttempt.key !== params[0]) return { rowCount: 0, rows: [] };
      return { rowCount: 1, rows: [{ request_fingerprint: storedAttempt.fingerprint, email_retry_allowed: emailRetryAllowed, ...orderRecord, confirmation_email_status: storedEmailStatus }] };
    }
    if (query.includes('FROM public.marketplace_order_items') && query.includes('WHERE order_id=$1')) {
      return { rowCount: 1, rows: [itemRecord] };
    }
    if (query.includes('FROM public.marketplace_payment_attempts')) return { rowCount: 0, rows: [] };
    if (query.includes('SELECT COUNT(*)::int AS count FROM public.marketplace_orders')) {
      return { rowCount: 1, rows: [{ count: 0 }] };
    }
    if (query.includes('FROM public.marketplace_products mp')) {
      return { rowCount: 1, rows: [{
        id: ids.product,
        name: 'Test marketplace product',
        sku: 'TEST-001',
        price: '49.99',
        image_url: null,
      }] };
    }
    if (query.includes('SELECT COUNT(*)::int count FROM public.marketplace_product_variants')) {
      return { rowCount: 1, rows: [{ count: 0 }] };
    }
    if (query.includes('INSERT INTO public.marketplace_orders')) {
      return { rowCount: 1, rows: [{ ...orderRecord, confirmation_email_status: 'pending' }] };
    }
    if (query.includes('INSERT INTO public.marketplace_order_items')) return { rowCount: 1, rows: [{ id: ids.item }] };
    if (query.includes('FROM public.marketplace_inventory_balances')) {
      return { rowCount: 1, rows: [{
        id: ids.balance,
        on_hand_quantity: 5,
        reserved_quantity: 0,
        is_initialized: true,
      }] };
    }
    if (query.includes('INSERT INTO private.marketplace_checkout_idempotency')) {
      storedAttempt = { key: String(params[0]), fingerprint: String(params[1]) };
      return { rowCount: 1, rows: [] };
    }
    return { rowCount: 1, rows: [] };
  });

  mocks.connect.mockResolvedValue({
    query: mocks.clientQuery,
    release: mocks.release,
  });
});

afterEach(() => vi.unstubAllEnvs());

describe('marketplace checkout idempotency', () => {
  it('requires a valid key before opening a database connection', async () => {
    const response = await marketplaceOrders(makeRequest(checkoutBody, ''));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('Idempotency-Key') });
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('replays the original order without reserving stock or sending a second confirmation email', async () => {
    const first = await marketplaceOrders(makeRequest(checkoutBody));
    const firstBody = await first.json();

    expect(first.status).toBe(201);
    expect(firstBody.order.order_number).toBe(orderRecord.order_number);
    expect(mocks.sendEmail).toHaveBeenCalledOnce();

    const second = await marketplaceOrders(makeRequest(checkoutBody));
    const secondBody = await second.json();

    expect(second.status).toBe(200);
    expect(second.headers.get('Idempotency-Replayed')).toBe('true');
    expect(secondBody.order.order_number).toBe(firstBody.order.order_number);
    expect(secondBody.order.items).toHaveLength(1);
    expect(mocks.clientQuery.mock.calls.filter(([sql]) => String(sql).includes('INSERT INTO public.marketplace_orders'))).toHaveLength(1);
    expect(mocks.clientQuery.mock.calls.filter(([sql]) => String(sql).includes('INSERT INTO public.marketplace_inventory_reservations'))).toHaveLength(1);
    expect(mocks.sendEmail).toHaveBeenCalledOnce();
    expect(mocks.release).toHaveBeenCalledTimes(2);
  });

  it('does not retry uncertain email delivery after the provider idempotency window expires', async () => {
    await marketplaceOrders(makeRequest(checkoutBody));
    expect(mocks.sendEmail).toHaveBeenCalledOnce();

    emailRetryAllowed = false;
    storedEmailStatus = 'failed';
    const response = await marketplaceOrders(makeRequest(checkoutBody));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.order.confirmation_email_status).toBe('failed');
    expect(mocks.sendEmail).toHaveBeenCalledOnce();
    expect(mocks.poolQuery).toHaveBeenLastCalledWith(
      expect.stringContaining("confirmation_email_status='failed'"),
      ['Confirmation email requires support review.', ids.order],
    );
  });

  it('rejects reuse of a key with a different request fingerprint', async () => {
    await marketplaceOrders(makeRequest(checkoutBody));
    const changedBody = { ...checkoutBody, customer_name: 'Different Customer' };

    const response = await marketplaceOrders(makeRequest(changedBody));

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: expect.stringContaining('already used with different order details'),
    });
    expect(mocks.clientQuery.mock.calls.filter(([sql]) => String(sql).includes('INSERT INTO public.marketplace_orders'))).toHaveLength(1);
    expect(mocks.sendEmail).toHaveBeenCalledOnce();
  });
});
