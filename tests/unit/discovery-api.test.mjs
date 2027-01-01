import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  pool: { query: vi.fn() },
}));

vi.mock('pg', () => ({ Pool: vi.fn(() => mocks.pool) }));
vi.mock('../../server/functions/_shared/marketplace-db-ssl.mjs', () => ({
  marketplaceDbSsl: () => ({}),
  runtimeDatabaseUrl: () => 'postgres://discovery-test',
}));

import discoverySummary from '../../server/functions/discovery-summary.mjs';
import discoveryProviders from '../../server/functions/discovery-providers.mjs';
import {
  consumeDiscoveryRateLimit,
  createDiscoveryToken,
  parseDiscoveryInput,
  PROVIDER_DISCOVERY_CTE,
  verifyDiscoveryToken,
} from '../../server/functions/_shared/provider-discovery.mjs';

const input = {
  categorySlug: 'beauty',
  subcategorySlug: 'hair-styling',
  latitude: -26.2041,
  longitude: 28.0473,
  radiusKm: 20,
  mode: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  process.env.DISCOVERY_TOKEN_SECRET = 'test-discovery-secret-that-is-at-least-32-bytes-long';
});
afterEach(() => {
  delete process.env.DISCOVERY_TOKEN_SECRET;
  vi.restoreAllMocks();
});

describe('provider catalogue schema and discovery query boundaries', () => {
  it('keeps provider data behind RLS and stores approximate public coordinates only', () => {
    const migration = readFileSync(resolve(process.cwd(), 'database/migrations/20270101_012_provider_catalogue_and_guest_discovery.sql'), 'utf8');
    for (const table of [
      'public.provider_profiles',
      'public.provider_service_offerings',
      'public.provider_service_pricing',
      'public.provider_service_modes',
      'public.provider_service_locations',
      'public.provider_coverage_areas',
      'public.provider_availability_rules',
      'public.provider_discovery_rate_limits',
    ]) expect(migration).toContain(table);
    expect(migration).toContain('ENABLE ROW LEVEL SECURITY');
    expect(migration).toContain('REVOKE ALL');
    expect(migration).toContain('Approximate public discovery coordinate only');
    expect(migration).not.toMatch(/CREATE TABLE IF NOT EXISTS public\\.(?:provider_services|provider_service_coverage|service_provider_profiles)\\b/);
    expect(migration).not.toMatch(/exact_address|street_address|residential_address/i);
  });

  it('keeps matching eligibility separate from client-preferred radius and exposes travel willingness', () => {
    expect(PROVIDER_DISCOVERY_CTE).toContain('willingness_to_travel IS TRUE');
    expect(PROVIDER_DISCOVERY_CTE).toContain('max_travel_km');
    expect(PROVIDER_DISCOVERY_CTE).toContain('distance_km <= $5::double precision');
    expect(PROVIDER_DISCOVERY_CTE).toContain("mode = 'remote'");
    expect(PROVIDER_DISCOVERY_CTE).not.toMatch(/email|phone|exact_address/i);
  });
});

describe('guest provider discovery primitives', () => {
  it('validates taxonomy slugs, approximate coordinates and bounded radius', async () => {
    const request = new Request('https://simatu.test/api/discovery/summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categorySlug: 'beauty', subcategorySlug: 'hair-styling', latitude: -26.2041, longitude: 28.0473, radiusKm: 20, mode: 'client_location' }),
    });
    await expect(parseDiscoveryInput(request)).resolves.toEqual({
      categorySlug: 'beauty',
      subcategorySlug: 'hair-styling',
      latitude: -26.2,
      longitude: 28.05,
      radiusKm: 20,
      mode: 'client_location',
    });
    const invalid = (body) => new Request('https://simatu.test/api/discovery/summary', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    await expect(parseDiscoveryInput(invalid({ categorySlug: 'bad slug', subcategorySlug: 'hair-styling' }))).resolves.toHaveProperty('error');
    await expect(parseDiscoveryInput(invalid({ categorySlug: 'beauty', subcategorySlug: 'hair-styling', latitude: -26.2 }))).resolves.toHaveProperty('error');
    await expect(parseDiscoveryInput(invalid({ categorySlug: 'beauty', subcategorySlug: 'hair-styling', radiusKm: 500 }))).resolves.toHaveProperty('error');
  });

  it('signs short-lived discovery tokens and rejects tampering and expiry', () => {
    const token = createDiscoveryToken(input, 1000);
    expect(verifyDiscoveryToken(token, 1001)).toMatchObject({
      categorySlug: 'beauty',
      subcategorySlug: 'hair-styling',
      latitude: -26.2041,
      longitude: 28.0473,
      radiusKm: 20,
    });
    expect(verifyDiscoveryToken(token + 'x', 1001)).toBeNull();
    expect(verifyDiscoveryToken(token, 601001)).toBeNull();
  });

  it('stores only an HMAC of the client IP in rate-limit queries', async () => {
    mocks.pool.query.mockResolvedValue({ rows: [{ request_count: 2 }] });
    const request = new Request('https://simatu.test/api/discovery/summary', {
      headers: { 'x-forwarded-for': '203.0.113.8, 10.0.0.1' },
    });
    await expect(consumeDiscoveryRateLimit(mocks.pool, request, 'summary', 30)).resolves.toBe(true);
    const keyHash = mocks.pool.query.mock.calls[0][1][0];
    expect(keyHash).toMatch(/^[a-f0-9]{64}$/);
    expect(keyHash).not.toContain('203.0.113.8');
    expect(mocks.pool.query.mock.calls[0][0]).toContain('provider_discovery_rate_limits');
  });
});

describe('guest market summary endpoint', () => {
  it('requires POST so approximate coordinates never enter the URL query string', async () => {
    const response = await discoverySummary(new Request('https://simatu.test/api/discovery/summary?latitude=-26.2&longitude=28'));
    expect(response.status).toBe(405);
    expect(mocks.pool.query).not.toHaveBeenCalled();
  });

  it('returns aggregate market information without provider identities', async () => {
    mocks.pool.query
      .mockResolvedValueOnce({ rows: [{ request_count: 1 }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'taxonomy' }] })
      .mockResolvedValueOnce({ rows: [{
        eligible_specialists: 7, eligible_services: 9, quote_required_services: 2,
        missing_price_services: 1, providers_with_published_schedules: 4,
      }] })
      .mockResolvedValueOnce({ rows: [{ mode: 'client_location', provider_count: 5 }, { mode: 'remote', provider_count: 2 }] })
      .mockResolvedValueOnce({ rows: [{
        currency: 'ZAR', minimum_amount: '150', maximum_amount: '900',
        median_amount: '450', priced_services: 6,
      }] })
      .mockResolvedValueOnce({ rows: [{ quote_required: 2, no_travel_fee: 3, not_specified: 2 }] })
      .mockResolvedValueOnce({ rows: [{
        currency: 'ZAR', minimum_amount: '30', maximum_amount: '120',
        services_with_known_travel_fee: 3,
      }] });

    const response = await discoverySummary(new Request('https://simatu.test/api/discovery/summary', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categorySlug: 'beauty', subcategorySlug: 'hair-styling', latitude: -26.2, longitude: 28.0 }),
    }));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.market.eligibleSpecialists).toBe(7);
    expect(payload.market.eligibleServices).toBe(9);
    expect(payload.market.appointmentModes).toHaveLength(2);
    expect(payload.market.servicePriceRanges[0]).toMatchObject({ currency: 'ZAR', minimumAmount: 150, maximumAmount: 900 });
    expect(payload.market.travelFees).toEqual({ quoteRequired: 2, noTravelFee: 3, notSpecified: 2 });
    expect(payload.discoveryToken).toBeTruthy();
    expect(verifyDiscoveryToken(payload.discoveryToken)).toMatchObject({ latitude: -26.2, longitude: 28 });
    expect(payload.market).not.toHaveProperty('providers');
    expect(payload.market).not.toHaveProperty('displayName');
    expect(response.headers.get('cache-control')).toContain('no-store');
  });

  it('rejects invalid taxonomy input before querying the database', async () => {
    const response = await discoverySummary(new Request('https://simatu.test/api/discovery/summary', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categorySlug: 'bad slug', subcategorySlug: 'hair-styling' }),
    }));
    expect(response.status).toBe(400);
    expect(mocks.pool.query).not.toHaveBeenCalled();
  });

  it('rate-limits repeated guest summary requests', async () => {
    mocks.pool.query.mockResolvedValueOnce({ rows: [{ request_count: 31 }] });
    const response = await discoverySummary(new Request('https://simatu.test/api/discovery/summary', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categorySlug: 'beauty', subcategorySlug: 'hair-styling' }),
    }));
    expect(response.status).toBe(429);
    expect(mocks.pool.query).toHaveBeenCalledOnce();
  });
});

describe('identified provider results endpoint', () => {
  it('requires a POST body rather than a token in the URL', async () => {
    const response = await discoveryProviders(new Request('https://simatu.test/api/discovery/providers?token=visible'));
    expect(response.status).toBe(405);
    expect(mocks.pool.query).not.toHaveBeenCalled();
  });

  it('requires a valid discovery token before exposing provider identities', async () => {
    const response = await discoveryProviders(new Request('https://simatu.test/api/discovery/providers', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 'invalid' }),
    }));
    expect(response.status).toBe(410);
    expect(mocks.pool.query).not.toHaveBeenCalled();
  });

  it('returns public provider cards only in the second discovery stage', async () => {
    const token = createDiscoveryToken(input);
    mocks.pool.query
      .mockResolvedValueOnce({ rows: [{ request_count: 1 }] })
      .mockResolvedValueOnce({ rows: [{
        provider_id: '00000000-0000-4000-8000-000000000001',
        display_name: 'A Provider',
        public_slug: 'a-provider',
        biography: 'Hair specialist',
        avatar_url: 'https://cdn.example.test/avatar.jpg',
        area_label: 'Rosebank',
        distance_km: '4.2',
        has_published_schedule: true,
        total_count: 1,
        services: [{ offeringId: 'service-1', title: 'Braiding', appointmentModes: ['client_location'] }],
      }] });

    const response = await discoveryProviders(new Request('https://simatu.test/api/discovery/providers', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
    }));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.sortMode).toBe('alphabetical_unranked');
    expect(payload.totalProviders).toBe(1);
    expect(payload.providers[0]).toMatchObject({
      providerId: '00000000-0000-4000-8000-000000000001',
      displayName: 'A Provider',
      serviceArea: 'Rosebank',
      distanceKm: 4.2,
      availabilityIndicator: 'published_schedule',
    });
    expect(payload.providers[0]).not.toHaveProperty('email');
    expect(payload.providers[0]).not.toHaveProperty('phone');
    expect(payload.providers[0]).not.toHaveProperty('address');
  });

  it('validates pagination and does not query for invalid pages', async () => {
    const token = createDiscoveryToken(input);
    const response = await discoveryProviders(new Request('https://simatu.test/api/discovery/providers', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, page: 0 }),
    }));
    expect(response.status).toBe(400);
    expect(mocks.pool.query).not.toHaveBeenCalled();
  });
});
