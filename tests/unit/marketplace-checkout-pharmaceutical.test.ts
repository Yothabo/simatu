import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  connect: vi.fn(),
  clientQuery: vi.fn(),
  release: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: vi.fn(), connect: mocks.connect };
    }
  },
}));

vi.mock('../../server/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import marketplaceOrders from '../../server/functions/marketplace-orders.mjs';

const productId = '123e4567-e89b-42d3-a456-426614174000';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_RUNTIME_URL', 'postgres://test');
  vi.stubEnv('MARKETPLACE_PAYMENT_PROVIDER', 'simulated');
  vi.stubEnv('MARKETPLACE_ALLOW_SIMULATED_PAYMENTS', 'true');
  vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
  vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
  vi.stubEnv('VERCEL_ENV', 'preview');
  mocks.clientQuery.mockImplementation(async (sql: string) => {
    if (sql.includes('SELECT COUNT(*)::int AS count')) return { rowCount: 1, rows: [{ count: 0 }] };
    if (sql.includes('FROM public.marketplace_products mp')) return { rowCount: 0, rows: [] };
    return { rowCount: 0, rows: [] };
  });
  mocks.connect.mockResolvedValue({
    query: mocks.clientQuery,
    release: mocks.release,
  });
});

afterEach(() => vi.unstubAllEnvs());

describe('marketplace checkout pharmaceutical eligibility', () => {
  it('applies the same fail-closed eligibility policy before reserving stock', async () => {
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
          items: [{ product_id: productId, quantity: 1 }],
        }),
      },
    ));

    expect(response.status).toBe(409);
    const productQuery = mocks.clientQuery.mock.calls
      .map(([sql]) => String(sql))
      .find((sql) => sql.includes('FROM public.marketplace_products mp'));
    expect(productQuery).toContain("mc.slug <> 'pharmaceuticals'");
    expect(productQuery).toContain('OR (');
    expect(productQuery).toContain('mp.test_batch_id IS NULL');
    expect(productQuery).toContain("pad.attribute_key = 'sale_eligibility'");
    expect(productQuery).toContain("pad.attribute_key = 'prescription_required'");
    expect(productQuery).toContain("pad.attribute_key = 'medicine_schedule'");
    expect(productQuery).toContain("pharma_sub.slug = 'smoking-cessation'");
    expect(mocks.clientQuery).toHaveBeenCalledWith('ROLLBACK');
  });
});
