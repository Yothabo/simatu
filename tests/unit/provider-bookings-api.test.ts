import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  query: vi.fn(),
  connect: vi.fn(),
  canViewFixtures: vi.fn(),
  requireProviderMember: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() { return { query: mocks.query, connect: mocks.connect }; }
  },
}));
vi.mock('../../server/functions/_shared/auth.mjs', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('../../server/functions/_shared/provider-auth.mjs', () => ({ requireProviderMember: mocks.requireProviderMember }));
vi.mock('../../server/functions/_shared/marketplace-test-fixtures.mjs', () => ({
  canViewMarketplaceTestFixtures: mocks.canViewFixtures,
}));

import providerBookings, { canTransitionProviderBooking } from '../../server/functions/provider-bookings.mjs';

const storeId = '123e4567-e89b-42d3-a456-426614174000';
const bookingId = '223e4567-e89b-42d3-a456-426614174000';
const adminId = '323e4567-e89b-42d3-a456-426614174000';

function request(method = 'GET', body?: unknown, query = '') {
  return new Request('https://example.test/api/provider-bookings' + query, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.canViewFixtures.mockReturnValue(false);
  mocks.requireAdmin.mockResolvedValue({ id: adminId, role: 'store_admin', store_id: storeId, is_active: true });
  mocks.requireProviderMember.mockResolvedValue({ user: { id: adminId }, membership: { provider_id: storeId, member_role: 'owner' } });
});

describe('provider booking status lifecycle', () => {
  it('allows only forward lifecycle transitions', () => {
    expect(canTransitionProviderBooking('requested', 'confirmed')).toBe(true);
    expect(canTransitionProviderBooking('confirmed', 'in_progress')).toBe(true);
    expect(canTransitionProviderBooking('in_progress', 'completed')).toBe(true);
    expect(canTransitionProviderBooking('completed', 'confirmed')).toBe(false);
    expect(canTransitionProviderBooking('declined', 'confirmed')).toBe(false);
  });
});

describe('provider booking administration API', () => {
  it('serves owner-scoped commission balances through the existing provider booking route', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{
      currency_code: 'ZAR', available_minor: 10000, held_minor: 2000,
      captured_minor: 3000, version: 2, is_reconciled: true, topups_enabled: false,
    }] });
    const response = await providerBookings(request('GET', undefined,
      '?view=commission_account&providerId=' + storeId));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.account.available_minor).toBe(10000);
    expect(mocks.requireProviderMember).toHaveBeenCalledWith(
      expect.any(Request), expect.any(Object), { providerId: storeId, allowedRoles: ['owner', 'admin'] },
    );
  });

  it('scopes reads and applies server-side filters and pagination', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const response = await providerBookings(request('GET', undefined, '?storeId=' + bookingId + '&search=clean&status=requested&page=2&limit=10'));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([storeId, false, 'requested', 'clean', 10, 10]);
    expect(mocks.query.mock.calls[0][0]).toContain('b.store_id = $1');
    expect(mocks.query.mock.calls[0][0]).toContain('COUNT(*) OVER()');
    expect(payload.pagination.page).toBe(2);
    expect(payload.statuses).toContain('requested');
  });

  it('includes isolated test bookings only when the explicit testing fixture gate is enabled', async () => {
    mocks.canViewFixtures.mockReturnValue(true);
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const response = await providerBookings(request());
    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([storeId, true, 'all', '', 25, 0]);
  });

  it('rejects unsupported status filters', async () => {
    const response = await providerBookings(request('GET', undefined, '?status=unknown'));
    expect(response.status).toBe(400);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('allows platform administrators to review all providers without allowing mutations', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: adminId, role: 'super_admin', store_id: null, is_active: true });
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const response = await providerBookings(request());
    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([null, false, 'all', '', 25, 0]);
    expect(mocks.query.mock.calls[0][0]).toContain('($1::uuid IS NULL OR b.store_id = $1)');
  });

  it('rejects booking mutations by platform administrators', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: adminId, role: 'super_admin', store_id: null, is_active: true });
    const response = await providerBookings(request('PATCH', { action: 'update_status', bookingId, status: 'confirmed', storeId }));
    expect(response.status).toBe(403);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('rejects invalid status transitions without writing', async () => {
    const client = { query: vi.fn(), release: vi.fn() };
    client.query.mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: bookingId, status: 'completed', is_test_data: false }] });
    mocks.connect.mockResolvedValue(client);
    const response = await providerBookings(request('PATCH', { action: 'update_status', bookingId, status: 'confirmed' }));
    expect(response.status).toBe(409);
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.query).toHaveBeenCalledTimes(3);
    expect(client.release).toHaveBeenCalledOnce();
  });

  it('updates allowed status inside a provider-scoped transaction', async () => {
    const client = { query: vi.fn(), release: vi.fn() };
    client.query.mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: bookingId, status: 'requested', is_test_data: false }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: bookingId, status: 'confirmed' }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });
    mocks.connect.mockResolvedValue(client);
    const response = await providerBookings(request('PATCH', { action: 'update_status', bookingId, status: 'confirmed' }));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.booking.status).toBe('confirmed');
    expect(payload.allowed_next_statuses).toEqual(['in_progress', 'cancelled', 'no_show']);
    expect(client.query.mock.calls[2][1]).toEqual(['confirmed', bookingId, storeId]);
    expect(client.query).toHaveBeenCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalledOnce();
  });
});
