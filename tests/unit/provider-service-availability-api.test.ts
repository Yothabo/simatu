import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  query: vi.fn(),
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

import providerServiceAvailability from '../../netlify/functions/provider-service-availability.mjs';

const storeId = '123e4567-e89b-42d3-a456-426614174000';
const serviceId = '223e4567-e89b-42d3-a456-426614174000';

function makeRequest(method: string, body?: unknown, query = '?serviceId=' + serviceId) {
  return new Request('https://example.test/.netlify/functions/provider-service-availability' + query, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({
    id: '423e4567-e89b-42d3-a456-426614174000',
    role: 'store_admin',
    store_id: storeId,
    store_slug: 'provider-one',
    is_active: true,
  });
});

describe('provider service availability API', () => {
  it('reads weekly rules and exceptions within the authenticated provider tenant', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const response = await providerServiceAvailability(makeRequest('GET'));

    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([serviceId, storeId]);
    expect(mocks.query.mock.calls[1][1]).toEqual([serviceId, storeId]);
    expect(mocks.query.mock.calls[2][1]).toEqual([serviceId, storeId]);
  });

  it('rejects platform-admin availability writes', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: '423e4567-e89b-42d3-a456-426614174000',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });

    const response = await providerServiceAvailability(makeRequest('POST', {
      action: 'create_rule',
      weekday: 1,
      startLocalTime: '09:00',
      endLocalTime: '17:00',
      timezone: 'Africa/Johannesburg',
    }));

    expect(response.status).toBe(403);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('rejects overnight windows rather than silently shifting their weekday', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] });

    const response = await providerServiceAvailability(makeRequest('POST', {
      action: 'create_rule',
      weekday: 1,
      startLocalTime: '22:00',
      endLocalTime: '02:00',
      timezone: 'Africa/Johannesburg',
    }));

    expect(response.status).toBe(400);
    expect(mocks.query).toHaveBeenCalledOnce();
  });

  it('validates IANA timezone before inserting a weekly rule', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const response = await providerServiceAvailability(makeRequest('POST', {
      action: 'create_rule',
      weekday: 1,
      startLocalTime: '09:00',
      endLocalTime: '17:00',
      timezone: 'Not/A_Timezone',
    }));

    expect(response.status).toBe(400);
    expect(mocks.query).toHaveBeenCalledTimes(2);
  });

  it('stores valid weekly availability in the provider timezone', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ '?column?': 1 }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: '523e4567-e89b-42d3-a456-426614174000' }] });

    const response = await providerServiceAvailability(makeRequest('POST', {
      action: 'create_rule',
      weekday: 1,
      startLocalTime: '09:00',
      endLocalTime: '17:00',
      timezone: 'Africa/Johannesburg',
      effectiveFrom: '2027-01-01',
    }));

    expect(response.status).toBe(201);
    expect(mocks.query.mock.calls[2][1]).toEqual([
      storeId, serviceId, null, null, 1, '09:00', '17:00', 'Africa/Johannesburg', '2027-01-01', null,
    ]);
  });

  it('rejects exceptions without explicit timezone offsets', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] });

    const response = await providerServiceAvailability(makeRequest('POST', {
      action: 'create_exception',
      startsAt: '2027-01-01T09:00:00',
      endsAt: '2027-01-01T10:00:00',
      exceptionType: 'closed',
    }));

    expect(response.status).toBe(400);
    expect(mocks.query).toHaveBeenCalledOnce();
  });

  it('rejects overlapping exceptions reported by the database', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] })
      .mockRejectedValueOnce({ code: '23505' });

    const response = await providerServiceAvailability(makeRequest('POST', {
      action: 'create_exception',
      startsAt: '2027-01-01T09:00:00+02:00',
      endsAt: '2027-01-01T10:00:00+02:00',
      exceptionType: 'closed',
    }));

    expect(response.status).toBe(409);
  });

  it('requires exactly one identifier when deactivating a rule or exception', async () => {
    const response = await providerServiceAvailability(makeRequest('PATCH', {
      ruleId: 'not-a-uuid',
      exceptionId: 'also-not-a-uuid',
      isActive: false,
    }));

    expect(response.status).toBe(400);
    expect(mocks.query).not.toHaveBeenCalled();
  });
});
