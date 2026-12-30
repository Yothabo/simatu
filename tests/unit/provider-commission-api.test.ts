import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireProviderMember: vi.fn(),
  query: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() { return { query: mocks.query }; }
  },
}));
vi.mock('../../server/functions/_shared/provider-auth.mjs', () => ({
  requireProviderMember: mocks.requireProviderMember,
}));

import { handleProviderCommissionRoute } from '../../server/functions/_shared/provider-commission-operations.mjs';

const providerId = '22222222-2222-4222-8222-222222222222';
const statementId = '33333333-3333-4333-8333-333333333333';

function request(method = 'GET', query = '') {
  return new Request('https://simatu.test/api/provider-commission' + query, {
    method,
    headers: { Authorization: 'Bearer verified-provider-token' },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireProviderMember.mockResolvedValue({
    user: { id: '11111111-1111-4111-8111-111111111111' },
    membership: { provider_id: providerId, member_role: 'owner' },
  });
});

describe('provider commission API', () => {
  it('requires a valid provider identity and active provider membership', async () => {
    const response = await handleProviderCommissionRoute(request('GET', '?view=account'), { query: mocks.query });
    expect(response.status).toBe(400);
    expect(mocks.requireProviderMember).not.toHaveBeenCalled();
  });

  it('returns only the authenticated provider balance and top-up gate', async () => {
    mocks.query.mockResolvedValueOnce({
      rows: [{
        currency_code: 'ZAR', available_minor: 12500, held_minor: 3000,
        captured_minor: 4500, version: 4, is_reconciled: true, topups_enabled: false,
      }],
    });
    const response = await handleProviderCommissionRoute(request('GET', '?view=account&providerId=' + providerId), { query: mocks.query });
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(mocks.requireProviderMember).toHaveBeenCalledWith(
      expect.any(Request), expect.any(Object),
      { providerId, allowedRoles: ['owner', 'admin'] },
    );
    expect(mocks.query.mock.calls[0][1]).toEqual([providerId]);
    expect(payload.account.available_minor).toBe(12500);
    expect(payload.account.held_minor).toBe(3000);
    expect(payload.account.topups_enabled).toBe(false);
  });

  it('lists statements scoped to the authenticated provider', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ id: statementId, booking_count: 2 }] });
    const response = await handleProviderCommissionRoute(request('GET', '?view=statements&providerId=' + providerId), { query: mocks.query });
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][0]).toContain('WHERE provider_id=$1');
    expect(mocks.query.mock.calls[0][1]).toEqual([providerId]);
    expect(payload.statements).toHaveLength(1);
  });

  it('does not return a statement belonging to another provider', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const response = await handleProviderCommissionRoute(request(
      'GET', '?view=statement&providerId=' + providerId + '&statementId=' + statementId,
    ), { query: mocks.query });
    expect(response.status).toBe(404);
    expect(mocks.query.mock.calls[0][1]).toEqual([statementId, providerId]);
    expect(mocks.query).toHaveBeenCalledTimes(1);
  });

  it('keeps top-up submission and posting unavailable through the provider API', async () => {
    const response = await handleProviderCommissionRoute(request('POST', '?providerId=' + providerId), { query: mocks.query });
    expect(response.status).toBe(405);
    expect(mocks.query).not.toHaveBeenCalled();
  });
});
