import { beforeEach, describe, expect, it, vi } from 'vitest';

const requireProviderMember = vi.fn();
const requireVerifiedCustomer = vi.fn();

vi.mock('../../server/functions/_shared/provider-auth.mjs', () => ({
  requireProviderMember: (...args: unknown[]) => requireProviderMember(...args),
}));
vi.mock('../../server/functions/_shared/customer-auth.mjs', () => ({
  requireVerifiedCustomer: (...args: unknown[]) => requireVerifiedCustomer(...args),
}));

import { handleServiceRequestRoute } from '../../server/functions/_shared/service-request-operations.mjs';

function makeRequest(path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) {
  return new Request('https://simatu.test' + path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe('service request operations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireProviderMember.mockResolvedValue({
      user: { id: '11111111-1111-4111-8111-111111111111' },
      membership: {
        provider_id: '22222222-2222-4222-8222-222222222222',
        member_role: 'owner',
        provider_status: 'approved',
      },
    });
    requireVerifiedCustomer.mockResolvedValue({
      user: { id: '33333333-3333-4333-8333-333333333333', email: 'customer@example.test' },
      phone: '+27123456789',
    });
  });

  it('returns null for legacy provider booking requests outside the service request route contract', async () => {
    const response = await handleServiceRequestRoute(makeRequest('/api/provider-bookings', 'GET'), {});
    expect(response).toBeNull();
  });

  it('rejects malformed service taxonomy before opening a database transaction', async () => {
    const pool = { connect: vi.fn() };
    const response = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings', 'POST', { action: 'create_request', categorySlug: 'Bad slug' }),
      pool,
      { action: 'create_request', categorySlug: 'Bad slug' },
    );
    expect(response?.status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('requires a provider membership for request feeds and returns only public request projections', async () => {
    const pool = {
      query: vi.fn()
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockResolvedValueOnce({
          rows: [{
            request_id: '44444444-4444-4444-8444-444444444444',
            locality: 'Sandton',
            service_name: 'Nail service',
            distance_km: null,
          }],
          rowCount: 1,
        }),
    };
    const response = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings?view=request_feed&providerId=22222222-2222-4222-8222-222222222222'),
      pool,
    );
    expect(requireProviderMember).toHaveBeenCalledWith(
      expect.any(Request),
      pool,
      { providerId: '22222222-2222-4222-8222-222222222222' },
    );
    expect(response?.status).toBe(200);
    const payload = await response?.json();
    expect(payload.requests).toHaveLength(1);
    expect(pool.query.mock.calls[1][0]).toContain('provider_commission_policy_approvals');
    expect(pool.query.mock.calls[1][0]).toContain('commission_available_minor');
    expect(pool.query.mock.calls[1][0]).toContain('commission_topup_required_minor');
    expect(JSON.stringify(payload.requests)).not.toMatch(/exact_address|contact_phone|contact_email|private_budget/i);
    expect(payload.privacy).toEqual({
      exact_address_included: false,
      contact_details_included: false,
      private_budget_included: false,
    });
  });

  it('returns customer-owned requests without exposing private request details', async () => {
    const pool = {
      query: vi.fn().mockResolvedValueOnce({
        rows: [{ id: '55555555-5555-4555-8555-555555555555', request_status: 'open', offers: [] }],
        rowCount: 1,
      }),
    };
    const response = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings?view=my_requests'),
      pool,
    );
    expect(requireVerifiedCustomer).toHaveBeenCalled();
    const payload = await response?.json();
    expect(payload.requests).toHaveLength(1);
    expect(JSON.stringify(payload)).not.toMatch(/exact_address|contact_phone|contact_email|private_budget_ceiling/i);
  });

  it('rejects unknown request actions without falling through to provider booking administration', async () => {
    const response = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings', 'PATCH', { action: 'unknown_action' }),
      {},
      { action: 'unknown_action' },
    );
    expect(response).toBeNull();
  });
  it('requires an idempotency key before creating a customer request', async () => {
    const pool = { connect: vi.fn() };
    const body = {
      action: 'create_request', categorySlug: 'beauty-grooming', deliveryMode: 'remote',
      locality: 'Sandton', startsAt: '2099-01-01T10:00:00+02:00',
      endsAt: '2099-01-01T11:00:00+02:00', contactName: 'Jane Customer',
    };
    const response = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings', 'POST', body), pool, body,
    );
    expect(response?.status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('requires consent before creating a home-visit request with a private address', async () => {
    const pool = { connect: vi.fn() };
    const body = {
      action: 'create_request', categorySlug: 'beauty-grooming', deliveryMode: 'at_customer',
      locality: 'Sandton', startsAt: '2099-01-01T10:00:00+02:00',
      endsAt: '2099-01-01T11:00:00+02:00', contactName: 'Jane Customer',
      exactAddressLine1: '10 Main Street', disclosureConsent: false,
    };
    const response = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings', 'POST', body, { 'Idempotency-Key': 'request-create-0001' }),
      pool, body,
    );
    expect(response?.status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('rejects a private budget ceiling below the public budget', async () => {
    const pool = { connect: vi.fn() };
    const body = {
      action: 'create_request', categorySlug: 'beauty-grooming', deliveryMode: 'remote',
      locality: 'Sandton', startsAt: '2099-01-01T10:00:00+02:00',
      endsAt: '2099-01-01T11:00:00+02:00', contactName: 'Jane Customer',
      publicBudgetMinor: 100000, privateBudgetCeilingMinor: 50000,
    };
    const response = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings', 'POST', body, { 'Idempotency-Key': 'request-create-0002' }),
      pool, body,
    );
    expect(response?.status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('requires idempotency keys for provider declines and customer counter-offers', async () => {
    const pool = { connect: vi.fn() };
    const providerBody = {
      action: 'decline_request', providerId: '22222222-2222-4222-8222-222222222222',
      requestId: '44444444-4444-4444-8444-444444444444',
    };
    const providerResponse = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings', 'PATCH', providerBody), pool, providerBody,
    );
    expect(providerResponse?.status).toBe(400);
    const customerBody = {
      action: 'counter_offer', requestId: '55555555-5555-4555-8555-555555555555',
      offerId: '66666666-6666-4666-8666-666666666666', amountMinor: 25000,
    };
    const customerResponse = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings', 'POST', customerBody), pool, customerBody,
    );
    expect(customerResponse?.status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('requires idempotency keys when customers cancel open requests', async () => {
    const pool = { connect: vi.fn() };
    const body = { action: 'cancel_request', requestId: '55555555-5555-4555-8555-555555555555' };
    const response = await handleServiceRequestRoute(
      makeRequest('/api/provider-bookings', 'POST', body), pool, body,
    );
    expect(response?.status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
  });

});
