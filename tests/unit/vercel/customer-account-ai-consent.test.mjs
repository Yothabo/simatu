import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireVerifiedCustomer: vi.fn(),
  connect: vi.fn(),
  clientQuery: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { connect: mocks.connect };
    }
  },
}));

vi.mock('../../../server/functions/_shared/customer-auth.mjs', () => ({
  requireVerifiedCustomer: mocks.requireVerifiedCustomer,
  normalizeCustomerPhone: (value) => String(value || '').replace(/\D/g, ''),
}));

import customerAccount from '../../../server/functions/customer-account.mjs';

const authUser = { id: '423e4567-e89b-42d3-a456-426614174000' };
const customerId = '523e4567-e89b-42d3-a456-426614174000';

function makeRequest(method, body) {
  return new Request('https://simatu.example/api/customer-account', {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireVerifiedCustomer.mockResolvedValue({ user: authUser, phone: '27821234567' });
  mocks.connect.mockResolvedValue({ query: mocks.clientQuery, release: vi.fn() });
});

describe('customer AI consent API', () => {
  it('defaults both AI purposes to disabled for a newly created account', async () => {
    mocks.clientQuery
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: customerId, account_status: 'active' }] })
      .mockResolvedValueOnce({}) // profile creation
      .mockResolvedValueOnce({ rows: [{ customer_id: customerId, account_status: 'active' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({}); // COMMIT

    const response = await customerAccount(makeRequest('GET'));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.ai_consent).toEqual({
      personalisation: { enabled: false, decision: null, updated_at: null },
      persistent_memory: { enabled: false, decision: null, updated_at: null },
    });
  });

  it('records explicit personalisation consent using a purpose-specific in-app event', async () => {
    mocks.clientQuery
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ id: customerId, account_status: 'active' }] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ purpose: 'ai_personalisation', decision: 'granted', created_at: '2026-12-25T12:00:00.000Z' }] })
      .mockResolvedValueOnce({});

    const response = await customerAccount(makeRequest('POST', {
      action: 'set_ai_consent',
      purpose: 'ai_personalisation',
      decision: 'granted',
    }));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.ai_consent.personalisation.enabled).toBe(true);
    const insert = mocks.clientQuery.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO public.customer_consent_events'));
    expect(insert[1]).toEqual([customerId, 'ai_personalisation', 'granted', 'simatu-ai-consent-v1']);
    expect(insert[0]).toContain("'in_app'");
    expect(insert[0]).toContain("'customer_account_ai_controls'");
  });

  it('records withdrawal as a new append-only decision and returns disabled state', async () => {
    mocks.clientQuery
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ id: customerId, account_status: 'active' }] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ purpose: 'ai_persistent_memory', decision: 'withdrawn', created_at: '2026-12-25T12:00:00.000Z' }] })
      .mockResolvedValueOnce({});

    const response = await customerAccount(makeRequest('POST', {
      action: 'set_ai_consent',
      purpose: 'ai_persistent_memory',
      decision: 'withdrawn',
    }));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.ai_consent.persistent_memory).toMatchObject({ enabled: false, decision: 'withdrawn' });
  });

  it('rejects unsupported purposes and extra client-controlled consent fields', async () => {
    const unsupported = await customerAccount(makeRequest('POST', {
      action: 'set_ai_consent',
      purpose: 'platform_marketing',
      decision: 'granted',
    }));
    const extra = await customerAccount(makeRequest('POST', {
      action: 'set_ai_consent',
      purpose: 'ai_personalisation',
      decision: 'granted',
      customer_id: customerId,
    }));

    expect(unsupported.status).toBe(400);
    expect(extra.status).toBe(400);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('does not expose consent controls to unauthenticated guests', async () => {
    mocks.requireVerifiedCustomer.mockResolvedValue({ error: 'Authentication required.', status: 401 });
    const response = await customerAccount(makeRequest('POST', {
      action: 'set_ai_consent',
      purpose: 'ai_personalisation',
      decision: 'granted',
    }));

    expect(response.status).toBe(401);
    expect(mocks.connect).not.toHaveBeenCalled();
  });
});
