import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  query: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: mocks.query, connect: vi.fn() };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import marketplaceOrders from '../../netlify/functions/marketplace-orders.mjs';

const testOrderId = '123e4567-e89b-42d3-a456-426614174000';
const ordinaryOrderId = '223e4567-e89b-42d3-a456-426614174000';
const noRefundOrderId = '323e4567-e89b-42d3-a456-426614174000';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_RUNTIME_URL', 'postgres://test');
  mocks.requireAdmin.mockResolvedValue({
    id: '423e4567-e89b-42d3-a456-426614174000',
    email: 'admin@example.test',
    role: 'super_admin',
  });
});

describe('marketplace admin simulated refund history', () => {
  it('attaches only batch-matched simulated refunds to test orders', async () => {
    mocks.query
      .mockResolvedValueOnce({
        rowCount: 3,
        rows: [
          { id: testOrderId, subtotal: '250.00', is_test_data: true, test_batch_id: 'pharmaceuticals-history-2026-v1' },
          { id: ordinaryOrderId, subtotal: '100.00', is_test_data: false, test_batch_id: null },
          { id: noRefundOrderId, subtotal: '75.00', is_test_data: true, test_batch_id: 'pharmaceuticals-history-2026-v1' },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          id: '523e4567-e89b-42d3-a456-426614174000',
          order_id: testOrderId,
          refund_reference: 'TEST-REFUND-PH-0002',
          refund_amount: '125.00',
          currency: 'ZAR',
          refund_status: 'simulated_processed',
          reason: 'Synthetic test refund',
          simulated_at: '2026-02-04T09:00:00.000Z',
          is_test_data: true,
        }],
      });

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      { method: 'GET' },
    ));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.orders[0].test_refunds).toMatchObject([{
      id: '523e4567-e89b-42d3-a456-426614174000',
      refund_reference: 'TEST-REFUND-PH-0002',
      refund_amount: 125,
      currency: 'ZAR',
      refund_status: 'simulated_processed',
      is_test_data: true,
    }]);
    expect(body.orders[1].test_refunds).toEqual([]);
    expect(body.orders[2].test_refunds).toEqual([]);
    expect(body.orders[0].items).toEqual([]);
    expect(body.orders[0].payment_attempts).toEqual([]);
    const refundQuery = mocks.query.mock.calls[4][0];
    expect(refundQuery).toContain('o.test_batch_id=r.test_batch_id');
    expect(refundQuery).toContain('r.is_test_data IS TRUE');
    expect(refundQuery).toContain('o.is_test_data IS TRUE');
    expect(mocks.query.mock.calls[3][1]).toEqual([[testOrderId, ordinaryOrderId, noRefundOrderId]]);
  });

  it('returns an empty order list without querying child records', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      { method: 'GET' },
    ));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.orders).toEqual([]);
    expect(mocks.query).toHaveBeenCalledOnce();
  });
});
