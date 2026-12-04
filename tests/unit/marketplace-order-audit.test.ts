import { beforeEach, describe, expect, it, vi } from 'vitest';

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

const adminId = '123e4567-e89b-42d3-a456-426614174000';
const orderId = '223e4567-e89b-42d3-a456-426614174000';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_URL', 'postgres://test');
  mocks.requireAdmin.mockResolvedValue({
    id: adminId,
    email: 'platform-admin@example.test',
    role: 'super_admin',
  });
  mocks.connect.mockResolvedValue({
    query: mocks.query,
    release: mocks.release,
  });
});

describe('marketplace order state audit attribution', () => {
  it('sets the authenticated administrator identity transaction-locally before state changes', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // audit actor context
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          payment_status: 'unpaid',
          status: 'pending',
          reservation_expires_at: null,
          reservation_expired: false,
        }],
      }) // current state
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          id: orderId,
          order_number: 'SM-261204-ABCDEF0123456789',
          status: 'confirmed',
          payment_status: 'unpaid',
        }],
      }) // state update
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // COMMIT

    const response = await marketplaceOrders(new Request(
      'https://simatu.example/api/marketplace-orders',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: orderId, status: 'confirmed' }),
      },
    ));

    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[1][0]).toContain("set_config('app.actor_email'");
    expect(mocks.query.mock.calls[1][0]).toContain("set_config('app.actor_id'");
    expect(mocks.query.mock.calls[1][1]).toEqual([
      'platform-admin@example.test',
      adminId,
    ]);
    expect(mocks.release).toHaveBeenCalledOnce();
  });
});
