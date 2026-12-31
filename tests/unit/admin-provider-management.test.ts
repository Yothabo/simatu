import { beforeEach, describe, expect, it, vi } from 'vitest';

const { poolQueryMock, clientQueryMock, connectMock, adminMock } = vi.hoisted(() => ({
  poolQueryMock: vi.fn(),
  clientQueryMock: vi.fn(),
  connectMock: vi.fn(),
  adminMock: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    query = poolQueryMock;
    connect = connectMock;
  },
}));
vi.mock('../../server/functions/_shared/marketplace-db-ssl.mjs', () => ({
  marketplaceDbSsl: () => ({}),
  runtimeDatabaseUrl: () => 'postgres://test:test@localhost:5432/test',
}));
vi.mock('../../server/functions/_shared/auth.mjs', () => ({
  requireAdmin: adminMock,
}));

import adminProviderManagement from '../../server/functions/admin-provider-management.mjs';

const providerId = '11111111-1111-4111-8111-111111111111';
const serviceId = '22222222-2222-4222-8222-222222222222';

describe('Super Admin provider management endpoint', () => {
  beforeEach(() => {
    poolQueryMock.mockReset();
    clientQueryMock.mockReset();
    connectMock.mockReset();
    adminMock.mockReset();
    adminMock.mockResolvedValue({ id: 'admin-1', role: 'super_admin' });
    connectMock.mockResolvedValue({ query: clientQueryMock, release: vi.fn() });
  });

  it('rejects publication of an unverified provider', async () => {
    const response = await adminProviderManagement(new Request('https://simatu.test/api/admin-provider-management', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider_id: providerId,
        verification_status: 'pending',
        is_discoverable: true,
        accepts_new_enquiries: true,
        services: [],
      }),
    }));
    expect(response.status).toBe(400);
    expect(connectMock).not.toHaveBeenCalled();
  });

  it('requires Super Admin authority before provider records can be listed', async () => {
    adminMock.mockResolvedValue({ id: 'admin-2', role: 'admin' });
    const response = await adminProviderManagement(new Request('https://simatu.test/api/admin-provider-management'));
    expect(response.status).toBe(403);
    expect(poolQueryMock).not.toHaveBeenCalled();
  });

  it('applies provider verification and service activation in one transaction', async () => {
    clientQueryMock
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: providerId, display_name: 'Provider', verification_status: 'verified', is_discoverable: true, accepts_new_enquiries: true }],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const response = await adminProviderManagement(new Request('https://simatu.test/api/admin-provider-management', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider_id: providerId,
        verification_status: 'verified',
        is_discoverable: true,
        accepts_new_enquiries: true,
        services: [{
          id: serviceId,
          is_active: true,
          accepts_new_enquiries: true,
          booking_enabled: true,
        }],
      }),
    }));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.provider.verification_status).toBe('verified');
    expect(data.updatedServices).toBe(1);
    expect(clientQueryMock.mock.calls.map(([sql]) => sql.trim().split(/\s+/)[0])).toEqual(['BEGIN', 'UPDATE', 'UPDATE', 'COMMIT']);
    expect(clientQueryMock.mock.calls[2][1]).toEqual([serviceId, providerId, true, true, true, true]);
    expect(connectMock).toHaveBeenCalledTimes(1);
  });
});
