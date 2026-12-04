import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  query: vi.fn(),
  release: vi.fn(),
  requireAdmin: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { connect: mocks.connect };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import ordersHandler from '../../netlify/functions/orders.mjs';

const orderId = '123e4567-e89b-42d3-a456-426614174000';
const admin = {
  id: '223e4567-e89b-42d3-a456-426614174000',
  email: 'admin@example.com',
  role: 'super_admin',
  store_slug: null,
};

function makeRequest() {
  return new Request('https://simatu.example/api/orders', {
    method: 'DELETE',
    headers: { authorization: 'Bearer verified-token', 'content-type': 'application/json' },
    body: JSON.stringify({ id: orderId }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_URL', 'postgres://test');
  mocks.requireAdmin.mockResolvedValue(admin);
  mocks.connect.mockResolvedValue({ query: mocks.query, release: mocks.release });
});

describe('legacy order archive endpoint', () => {
  it('archives completed orders without deleting order history', async () => {
    const archivedAt = '2026-12-04T12:00:00.000Z';
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // actor context
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: orderId, order_number: '#YT-041226-ABCD', archived_at: archivedAt }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // COMMIT

    const response = await ordersHandler(makeRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ archived: { id: orderId, archived_at: archivedAt } });
    const archiveSql = String(mocks.query.mock.calls[2][0]);
    expect(archiveSql).toContain('UPDATE public.orders');
    expect(archiveSql).toContain('archived_at = now()');
    expect(archiveSql).toContain("status IN ('delivered', 'cancelled')");
    expect(archiveSql).not.toContain('DELETE FROM public.orders');
  });

  it('rejects invalid status transitions through the legacy admin endpoint', async () => {
    const request = new Request('https://simatu.example/api/orders', {
      method: 'PATCH',
      headers: { authorization: 'Bearer verified-token', 'content-type': 'application/json' },
      body: JSON.stringify({ id: orderId, status: 'delivered' }),
    });
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // actor context
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // guarded UPDATE
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // ROLLBACK

    const response = await ordersHandler(request);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: expect.stringContaining('status transition is not permitted'),
    });
    const updateSql = String(mocks.query.mock.calls[2][0]);
    expect(updateSql).toContain("status = 'pending' AND $1 IN ('confirmed', 'cancelled')");
    expect(updateSql).toContain("status = 'confirmed' AND $1 IN ('delivered', 'cancelled')");
  });

  it('refuses to archive orders that are not delivered or cancelled', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // actor context
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // guarded UPDATE
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // ROLLBACK

    const response = await ordersHandler(makeRequest());

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: expect.stringContaining('Only delivered or cancelled orders can be archived'),
    });
  });
});
