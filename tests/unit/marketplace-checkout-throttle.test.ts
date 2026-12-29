import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  query: vi.fn(),
  release: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { connect: mocks.connect };
    }
  },
}));

import marketplaceOrdersHandler from '../../server/functions/marketplace-orders.mjs';

const productId = '123e4567-e89b-42d3-a456-426614174000';

function makeRequest() {
  return new Request('https://simatu.example/api/marketplace-orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'Idempotency-Key': '123e4567-e89b-42d3-a456-426614174100' },
    body: JSON.stringify({
      customer_name: 'Test Customer',
      customer_phone: '+27 82 123 4567',
      customer_email: 'test@example.com',
      delivery_address: '123 Test Street, Johannesburg',
      items: [{ product_id: productId, quantity: 1 }],
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPABASE_DB_RUNTIME_URL', 'postgres://test');
  // Keep this throttling test independent of deployment payment-provider settings.
  vi.stubEnv('MARKETPLACE_PAYMENT_PROVIDER', 'manual');
  mocks.connect.mockResolvedValue({
    query: mocks.query,
    release: mocks.release,
  });
});

describe('marketplace guest checkout throttling', () => {
  it('serializes and caps checkout attempts by normalized contact number', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // checkout idempotency lock
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // no prior checkout attempt
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // phone advisory lock
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ count: 5 }] }) // hourly count
      .mockResolvedValueOnce({ rowCount: 0, rows: [] }); // ROLLBACK

    const response = await marketplaceOrdersHandler(makeRequest());

    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      error: expect.stringContaining('Too many checkout attempts'),
    });
    expect(String(mocks.query.mock.calls[1][0])).toContain('pg_advisory_xact_lock');
    expect(mocks.query.mock.calls[1][1]).toEqual(['marketplace-checkout:123e4567-e89b-42d3-a456-426614174100']);
    expect(String(mocks.query.mock.calls[2][0])).toContain('private.marketplace_checkout_idempotency');
    expect(String(mocks.query.mock.calls[3][0])).toContain('pg_advisory_xact_lock');
    expect(mocks.query.mock.calls[3][1]).toEqual(['27821234567']);
    expect(String(mocks.query.mock.calls[4][0])).toContain("created_at >= now() - interval '1 hour'");
    expect(mocks.query.mock.calls[4][1]).toEqual(['27821234567']);
    expect(mocks.release).toHaveBeenCalledOnce();
  });
});
