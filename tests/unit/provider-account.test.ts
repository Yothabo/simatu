import { beforeEach, describe, expect, it, vi } from 'vitest';

const { queryMock, authenticatedUserMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
  authenticatedUserMock: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    query = queryMock;
  },
}));
vi.mock('../../server/functions/_shared/marketplace-db-ssl.mjs', () => ({
  marketplaceDbSsl: () => ({}),
  runtimeDatabaseUrl: () => 'postgres://test:test@localhost:5432/test',
}));
vi.mock('../../server/functions/_shared/auth.mjs', () => ({
  requireAuthenticatedUser: authenticatedUserMock,
}));

import providerAccount from '../../server/functions/provider-account.mjs';

const userId = '11111111-1111-4111-8111-111111111111';

describe('provider account endpoint', () => {
  beforeEach(() => {
    queryMock.mockReset();
    authenticatedUserMock.mockReset();
    authenticatedUserMock.mockResolvedValue({ id: userId, email: 'provider@example.test' });
  });

  it('requires a Supabase-authenticated user before reading provider data', async () => {
    authenticatedUserMock.mockResolvedValue(null);
    const response = await providerAccount(new Request('https://simatu.test/api/provider-account'));
    expect(response.status).toBe(401);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('creates a provider profile using the verified identity, not a client-supplied ID or status', async () => {
    queryMock.mockResolvedValue({
      rowCount: 1,
      rows: [{ id: userId, display_name: 'Provider Name', verification_status: 'unverified', is_discoverable: false }],
    });
    const response = await providerAccount(new Request('https://simatu.test/api/provider-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'profile',
        id: '22222222-2222-4222-8222-222222222222',
        display_name: 'Provider Name',
        bio: 'Independent service provider',
        verification_status: 'verified',
        is_discoverable: true,
      }),
    }));
    const data = await response.json();
    expect(response.status).toBe(201);
    expect(data.profile.id).toBe(userId);
    expect(data.profile.verification_status).toBe('unverified');
    expect(data.profile.is_discoverable).toBe(false);
    expect(queryMock.mock.calls[0][1][0]).toBe(userId);
    expect(queryMock.mock.calls[0][0]).not.toContain('verification_status');
  });

  it('creates service capabilities only for the authenticated provider and leaves them unpublished', async () => {
    queryMock.mockResolvedValue({
      rowCount: 1,
      rows: [{ id: '33333333-3333-4333-8333-333333333333', is_active: false, accepts_new_enquiries: false, booking_enabled: false }],
    });
    const response = await providerAccount(new Request('https://simatu.test/api/provider-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'service',
        provider_id: '22222222-2222-4222-8222-222222222222',
        category_slug: 'home-property',
        subcategory_slug: 'tiling-and-regrouting',
        title: 'Bathroom tiling',
        description: 'Bathroom wall and floor tiling',
        capability_terms: ['shower tiling', 'regrouting'],
        service_mode: 'on_site',
        is_active: true,
        booking_enabled: true,
      }),
    }));
    const data = await response.json();
    expect(response.status).toBe(201);
    expect(data.service.is_active).toBe(false);
    expect(data.service.booking_enabled).toBe(false);
    expect(queryMock.mock.calls[0][1][0]).toBe(userId);
    expect(queryMock.mock.calls[0][0]).not.toContain('is_active, booking_enabled');
  });

  it('rejects unsupported service modes before writing', async () => {
    const response = await providerAccount(new Request('https://simatu.test/api/provider-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'service',
        category_slug: 'home-property',
        subcategory_slug: 'tiling-and-regrouting',
        title: 'Tiling',
        service_mode: 'unknown',
      }),
    }));
    expect(response.status).toBe(400);
    expect(queryMock).not.toHaveBeenCalled();
  });
});
