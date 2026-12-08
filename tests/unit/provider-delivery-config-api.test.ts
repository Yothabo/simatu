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

import providerDeliveryConfig from '../../netlify/functions/provider-delivery-config.mjs';

const storeId = '123e4567-e89b-42d3-a456-426614174000';
const serviceId = '223e4567-e89b-42d3-a456-426614174000';
const locationId = '323e4567-e89b-42d3-a456-426614174000';

function makeRequest(method: string, body?: unknown, query = '') {
  return new Request('https://example.test/.netlify/functions/provider-delivery-config' + query, {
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

describe('provider delivery configuration API', () => {
  it('loads delivery records only for the authenticated provider', async () => {
    mocks.query.mockResolvedValue({ rowCount: 0, rows: [] });

    const response = await providerDeliveryConfig(makeRequest('GET'));

    expect(response.status).toBe(200);
    expect(mocks.query).toHaveBeenCalledTimes(5);
    for (const call of mocks.query.mock.calls) {
      expect(call[1]).toEqual([storeId]);
    }
  });

  it('rejects platform-admin writes to provider delivery configuration', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: '423e4567-e89b-42d3-a456-426614174000',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });

    const response = await providerDeliveryConfig(makeRequest('POST', {
      action: 'create_location',
      name: 'Main studio',
      locality: 'Johannesburg',
      countryCode: 'ZA',
    }));

    expect(response.status).toBe(403);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('creates a private provider location without exposing its street address in the response', async () => {
    mocks.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{
        id: locationId,
        name: 'Main studio',
        location_type: 'business',
        locality: 'Johannesburg',
        country_code: 'ZA',
        public_address: false,
        is_active: true,
      }],
    });

    const response = await providerDeliveryConfig(makeRequest('POST', {
      action: 'create_location',
      name: 'Main studio',
      locality: 'Johannesburg',
      countryCode: 'ZA',
      addressLine1: 'Private street address',
      publicAddress: false,
    }));
    const payload = await response.json();

    expect(response.status).toBe(201);
    expect(payload.location.public_address).toBe(false);
    expect(JSON.stringify(payload)).not.toContain('Private street address');
    expect(mocks.query.mock.calls[0][1][0]).toBe(storeId);
  });

  it('accepts valid locality coverage and requires a draft service', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: locationId, coverage_type: 'locality' }] });

    const response = await providerDeliveryConfig(makeRequest('POST', {
      action: 'add_coverage',
      serviceId,
      coverageType: 'locality',
      countryCode: 'ZA',
      locality: 'Johannesburg',
    }));

    expect(response.status).toBe(201);
    expect(mocks.query.mock.calls[1][1]).toEqual([
      storeId, serviceId, null, 'locality', 'ZA', null, 'Johannesburg', null,
    ]);
  });

  it('rejects invalid coverage input before database access', async () => {
    const response = await providerDeliveryConfig(makeRequest('POST', {
      action: 'add_coverage',
      serviceId,
      coverageType: 'locality',
      countryCode: 'ZA',
      locality: '',
    }));

    expect(response.status).toBe(400);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('rejects cross-provider service assignments when database ownership constraints fail', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] })
      .mockRejectedValueOnce({ code: '23503' });

    const response = await providerDeliveryConfig(makeRequest('POST', {
      action: 'assign_delivery',
      serviceId,
      personId: locationId,
    }));

    expect(response.status).toBe(409);
    expect(mocks.query.mock.calls[0][1]).toEqual([serviceId, storeId]);
  });

  it('deactivates records only inside the authenticated provider tenant', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 0, rows: [] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const response = await providerDeliveryConfig(makeRequest('PATCH', {
      entityType: 'person',
      entityId: locationId,
      isActive: false,
    }));

    expect(response.status).toBe(404);
    expect(mocks.query).toHaveBeenCalledTimes(2);
    expect(mocks.query.mock.calls[0][1]).toEqual([locationId, storeId]);
    expect(mocks.query.mock.calls[1][1]).toEqual([locationId, storeId]);
  });
});
