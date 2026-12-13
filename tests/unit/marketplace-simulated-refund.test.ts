import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  connect: vi.fn(),
  query: vi.fn(),
  release: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { connect: mocks.connect, query: vi.fn() };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import marketplaceOrders from '../../netlify/functions/marketplace-orders.mjs';

const orderId = '123e4567-e89b-42d3-a456-426614174000';
const refundAttemptId = '223e4567-e89b-42d3-a456-426614174000';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_RUNTIME_URL', 'postgres://test');
  vi.stubEnv('MARKETPLACE_PAYMENT_PROVIDER', 'simulated');
  vi.stubEnv('MARKETPLACE_ALLOW_SIMULATED_PAYMENTS', 'true');
  vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
  vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
  vi.stubEnv('VERCEL_ENV', 'preview');
  mocks.requireAdmin.mockResolvedValue({
    id: '323e4567-e89b-42d3-a456-426614174000',
    email: 'admin@example.test',
    role: 'super_admin',
  });
  mocks.query.mockImplementation(async (sql: string) => {
    if (sql.includes('SELECT order_number,payment_status,status,subtotal,is_test_data')) {
      return { rowCount: 1, rows: [{
        order_number: 'SM-091226-TESTORDER',
        payment_status: 'paid',
        status: 'delivered',
        subtotal: '149.99',
        is_test_data: true,
        reservation_expires_at: null,
        reservation_expired: false,
      }] };
    }
    if (sql.includes('INSERT INTO public.marketplace_refund_attempts')) {
      return { rowCount: 1, rows: [{
        id: refundAttemptId,
        provider_reference: 'SIM-REFUND-SM-091226-TESTORDER',
        amount: '149.99',
        currency: 'ZAR',
        status: 'succeeded',
        is_test_data: true,
        created_at: '2026-12-09T20:00:00.000Z',
      }] };
    }
    if (sql.includes('UPDATE public.marketplace_orders SET status=$1')) {
      return { rowCount: 1, rows: [{
        id: orderId,
        order_number: 'SM-091226-TESTORDER',
        status: 'delivered',
        payment_status: 'refunded',
      }] };
    }
    return { rowCount: 1, rows: [] };
  });
  mocks.connect.mockResolvedValue({ query: mocks.query, release: mocks.release });
});

afterEach(() => vi.unstubAllEnvs());

describe('marketplace simulated test refunds', () => {
  it('records a full simulated refund for a delivered test order without requiring a bank verification', async () => {
    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: orderId,
          status: 'delivered',
          payment_status: 'refunded',
          simulated_refund: true,
        }),
      },
    ));
    const body = await response.json();
    const sql = mocks.query.mock.calls.map(([statement]) => String(statement));

    expect(response.status).toBe(200);
    expect(body.order).toMatchObject({
      status: 'delivered',
      payment_status: 'refunded',
      simulated_refund: {
        id: refundAttemptId,
        provider_reference: 'SIM-REFUND-SM-091226-TESTORDER',
        amount: 149.99,
        is_test_data: true,
      },
    });
    expect(sql.some((statement) => statement.includes('INSERT INTO public.marketplace_refund_attempts'))).toBe(true);
    expect(sql.some((statement) => statement.includes("set_config('app.refund_attempt_id'"))).toBe(true);
    expect(sql.some((statement) => statement.includes('INSERT INTO public.marketplace_refund_verifications'))).toBe(false);
    expect(sql.some((statement) => /marketplace_inventory_(balances|movements)/.test(statement))).toBe(false);
    expect(sql).toContain('COMMIT');
    expect(mocks.release).toHaveBeenCalledOnce();
  });

  it('rejects simulated refunds for real orders', async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes('SELECT order_number,payment_status,status,subtotal,is_test_data')) {
        return { rowCount: 1, rows: [{
          order_number: 'SM-REAL-ORDER',
          payment_status: 'paid',
          status: 'delivered',
          subtotal: '149.99',
          is_test_data: false,
          reservation_expires_at: null,
          reservation_expired: false,
        }] };
      }
      return { rowCount: 1, rows: [] };
    });

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: orderId,
          status: 'delivered',
          payment_status: 'refunded',
          simulated_refund: true,
        }),
      },
    ));

    expect(response.status).toBe(403);
    expect(mocks.query.mock.calls.some(([sql]) => String(sql).includes('INSERT INTO public.marketplace_refund_attempts'))).toBe(false);
    expect(mocks.query).toHaveBeenCalledWith('ROLLBACK');
  });

  it('rejects simulated refunds before delivery even when the request claims delivered', async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes('SELECT order_number,payment_status,status,subtotal,is_test_data')) {
        return { rowCount: 1, rows: [{
          order_number: 'SM-TEST-ORDER',
          payment_status: 'paid',
          status: 'processing',
          subtotal: '149.99',
          is_test_data: true,
          reservation_expires_at: null,
          reservation_expired: false,
        }] };
      }
      return { rowCount: 1, rows: [] };
    });

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: orderId,
          status: 'delivered',
          payment_status: 'refunded',
          simulated_refund: true,
        }),
      },
    ));

    expect(response.status).toBe(409);
    expect(mocks.query.mock.calls.some(([sql]) => String(sql).includes('INSERT INTO public.marketplace_refund_attempts'))).toBe(false);
    expect(mocks.query).toHaveBeenCalledWith('ROLLBACK');
  });

  it('rejects simulated refunds when the non-production provider gate is disabled', async () => {
    vi.stubEnv('MARKETPLACE_ALLOW_SIMULATED_PAYMENTS', 'false');

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: orderId,
          status: 'delivered',
          payment_status: 'refunded',
          simulated_refund: true,
        }),
      },
    ));

    expect(response.status).toBe(403);
    expect(mocks.query.mock.calls.some(([sql]) => String(sql).includes('INSERT INTO public.marketplace_refund_attempts'))).toBe(false);
  });
});
