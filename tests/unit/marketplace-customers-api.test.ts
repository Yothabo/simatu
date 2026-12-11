import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  query: vi.fn(),
  canViewFixtures: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: mocks.query };
    }
  },
}));
vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));
vi.mock('../../netlify/functions/_shared/marketplace-test-fixtures.mjs', () => ({
  canViewMarketplaceTestFixtures: mocks.canViewFixtures,
}));

import marketplaceCustomers from '../../netlify/functions/marketplace-customers.mjs';

const adminId = '323e4567-e89b-42d3-a456-426614174000';
function request(query = '') {
  return new Request('https://example.test/.netlify/functions/marketplace-customers' + query);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.canViewFixtures.mockReturnValue(false);
  mocks.requireAdmin.mockResolvedValue({
    id: adminId, role: 'super_admin', store_id: null, is_active: true,
  });
});

describe('marketplace customer directory API', () => {
  it('requires a platform administrator', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: adminId, role: 'store_admin', store_id: '123e4567-e89b-42d3-a456-426614174000',
      is_active: true,
    });
    const response = await marketplaceCustomers(request());
    expect(response.status).toBe(403);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('excludes synthetic identities and counts only successfully paid orders outside Beta', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const response = await marketplaceCustomers(request());
    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([false, '', 25, 0]);
    expect(mocks.query.mock.calls[0][0]).toContain('auth.users');
    expect(mocks.query.mock.calls[0][0]).toContain('marketplace_test_customers');
    expect(mocks.query.mock.calls[0][0]).toContain('LEFT JOIN LATERAL');
    expect(mocks.query.mock.calls[0][0]).toContain("payment_status = 'paid'");
    expect(mocks.query.mock.calls[0][0]).not.toContain("payment_status IN ('paid','refunded')");
    expect(mocks.query.mock.calls[0][0]).toContain('marketplace_refund_attempts');
    expect(mocks.query.mock.calls[0][0]).toContain("ra.status = 'succeeded'");
    expect(mocks.query.mock.calls[0][0]).toContain('provider_service_bookings');
  });

  it('uses database search, page size and offset', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const response = await marketplaceCustomers(request('?search=alex&page=3&limit=10'));
    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([false, 'alex', 10, 20]);
  });

  it('includes test identities only when the explicit Beta fixture gate is enabled', async () => {
    mocks.canViewFixtures.mockReturnValue(true);
    mocks.query.mockResolvedValueOnce({ rowCount: 1, rows: [{
      customer_id: '423e4567-e89b-42d3-a456-426614174000',
      display_name: 'TEST CUSTOMER 01',
      email: 'qa.customer.01@example.invalid',
      is_test_data: true,
      booking_count: 2,
    }] });
    const response = await marketplaceCustomers(request());
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([true, '', 25, 0]);
    expect(payload.customers[0].is_test_data).toBe(true);
  });

  it('rejects non-GET methods', async () => {
    const response = await marketplaceCustomers(new Request(
      'https://example.test/.netlify/functions/marketplace-customers',
      { method: 'POST' },
    ));
    expect(response.status).toBe(405);
    expect(mocks.requireAdmin).not.toHaveBeenCalled();
  });
});
