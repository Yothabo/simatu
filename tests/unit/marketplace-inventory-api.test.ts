import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  poolQuery: vi.fn(),
  connect: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: mocks.poolQuery, connect: mocks.connect };
    }
  },
}));
vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import handler from '../../netlify/functions/marketplace-inventory.mjs';

const productId = '123e4567-e89b-42d3-a456-426614174000';
const variantId = '123e4567-e89b-42d3-a456-426614174001';
const makeRequest = (method = 'GET', body?: unknown) => new Request(
  'https://example.test/.netlify/functions/marketplace-inventory',
  {
    method,
    headers: {
      Authorization: 'Bearer test-token',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  },
);

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_URL', 'postgres://test');
  mocks.poolQuery.mockResolvedValue({ rowCount: 0, rows: [] });
});

afterEach(() => vi.unstubAllEnvs());

describe('marketplace inventory API', () => {
  it('requires authentication', async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    const response = await handler(makeRequest());
    expect(response.status).toBe(401);
    expect(mocks.poolQuery).not.toHaveBeenCalled();
  });

  it('rejects store administrators', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: 'store-admin', role: 'store_admin' });
    const response = await handler(makeRequest());
    expect(response.status).toBe(403);
    expect(mocks.poolQuery).not.toHaveBeenCalled();
  });

  it('rejects invalid product identifiers before opening a transaction', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: 'admin', role: 'super_admin' });
    const response = await handler(makeRequest('POST', {
      product_id: 'bad-id',
      action: 'opening-stock',
      quantity: 4,
    }));
    expect(response.status).toBe(400);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('requires a reason for non-opening stock movements', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: 'admin', role: 'super_admin' });
    const response = await handler(makeRequest('POST', {
      product_id: productId,
      action: 'adjustment-increase',
      quantity: 4,
    }));
    expect(response.status).toBe(400);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('includes synthetic inventory in the explicit testing environment and excludes it from Production', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: 'admin', role: 'super_admin' });
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', 'preview');
    mocks.poolQuery.mockResolvedValue({ rowCount: 0, rows: [] });
    await handler(makeRequest());
    expect(mocks.poolQuery.mock.calls[0][0]).toContain('p.is_test_data IS NOT TRUE');
    expect(mocks.poolQuery.mock.calls[0][1]).toEqual([true]);

    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ id: 'admin', role: 'super_admin' });
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'production');
    vi.stubEnv('VERCEL_ENV', 'production');
    mocks.poolQuery.mockResolvedValue({ rowCount: 0, rows: [] });
    await handler(makeRequest());
    expect(mocks.poolQuery.mock.calls[0][1]).toEqual([false]);
    for (const [query] of mocks.poolQuery.mock.calls) {
      expect(String(query)).toContain('test_batch_id IS NULL');
    }
  });

  it('lists central product and variant balances without a legacy store scope', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: 'admin', role: 'super_admin' });
    mocks.poolQuery
      .mockResolvedValueOnce({
        rowCount: 2,
        rows: [
          {
            product_id: productId,
            product_name: 'Test product',
            sku: 'BASE-001',
            variant_id: null,
            variant_name: null,
            price: 100,
            supplier_cost: 50,
            is_active: true,
            on_hand_quantity: 8,
            reserved_quantity: 2,
            available_quantity: 6,
            is_initialized: true,
            updated_at: '2026-12-04T10:00:00.000Z',
          },
          {
            product_id: productId,
            product_name: 'Test product',
            sku: 'VAR-001',
            variant_id: variantId,
            variant_name: 'Large',
            price: 120,
            supplier_cost: 60,
            is_active: true,
            on_hand_quantity: 4,
            reserved_quantity: 1,
            available_quantity: 3,
            is_initialized: true,
            updated_at: '2026-12-04T10:00:00.000Z',
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ received: 12, adjusted: 2 }] });

    const response = await handler(makeRequest());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.inventory).toHaveLength(2);
    expect(payload.inventory[0]).toMatchObject({
      product_id: productId,
      variant_id: null,
      available_quantity: 6,
    });
    expect(payload.inventory[1]).toMatchObject({
      product_id: productId,
      variant_id: variantId,
      variant_name: 'Large',
      available_quantity: 3,
    });
    expect(payload.aggregates).toEqual({ received: 12, adjusted: 2 });
    expect(mocks.poolQuery).toHaveBeenCalledTimes(3);
    expect(mocks.poolQuery.mock.calls[0][0]).toContain('marketplace_inventory_balances');
    expect(mocks.poolQuery.mock.calls[0][0]).not.toContain('store_id');
  });
});
