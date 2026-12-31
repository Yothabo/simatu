import { beforeEach, describe, expect, it, vi } from 'vitest';

const { queryMock } = vi.hoisted(() => ({ queryMock: vi.fn() }));

vi.mock('pg', () => ({
  Pool: class {
    query = queryMock;
  },
}));
vi.mock('../../server/functions/_shared/marketplace-db-ssl.mjs', () => ({
  marketplaceDbSsl: () => ({}),
  runtimeDatabaseUrl: () => 'postgres://test:test@localhost:5432/test',
}));

import providerDiscovery from '../../server/functions/provider-discovery.mjs';

describe('provider discovery endpoint', () => {
  beforeEach(() => queryMock.mockReset());

  it('requires a search term or taxonomy context', async () => {
    const response = await providerDiscovery(new Request('https://simatu.test/api/provider-discovery'));
    expect(response.status).toBe(400);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('rejects partial or out-of-range location coordinates', async () => {
    const partial = await providerDiscovery(new Request(
      'https://simatu.test/api/provider-discovery?subcategory=tiling-and-regrouting&lat=-26.2',
    ));
    const invalid = await providerDiscovery(new Request(
      'https://simatu.test/api/provider-discovery?subcategory=tiling-and-regrouting&lat=120&lon=28',
    ));
    expect(partial.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('queries only the selected service context and returns public provider fields', async () => {
    queryMock.mockResolvedValue({
      rowCount: 1,
      rows: [{
        provider_id: 'provider-1',
        display_name: 'Example Provider',
        service_id: 'service-1',
        service_title: 'Bathroom tiling',
        service_mode: 'on_site',
        category_slug: 'home-property',
        subcategory_slug: 'tiling-and-regrouting',
        service_areas: ['Johannesburg'],
        distance_km: 8.4,
        relevance_tier: 1,
      }],
    });

    const response = await providerDiscovery(new Request(
      'https://simatu.test/api/provider-discovery?category=home-property&subcategory=tiling-and-regrouting&lat=-26.2041&lon=28.0473',
    ));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.locationApplied).toBe(true);
    expect(data.count).toBe(1);
    expect(data.results[0]).not.toHaveProperty('relevance_tier');
    expect(queryMock).toHaveBeenCalledTimes(1);
    const [sql, parameters] = queryMock.mock.calls[0];
    expect(sql).toContain("p.verification_status = 'verified'");
    expect(sql).toContain("sc.slug = $6");
    expect(sql).toContain("sc.category_id = s.category_id");
    expect(parameters[4]).toBe('home-property');
    expect(parameters[5]).toBe('tiling-and-regrouting');
    expect(parameters[2]).toBeCloseTo(-26.2041);
    expect(parameters[3]).toBeCloseTo(28.0473);
  });

  it('caps the requested provider result count', async () => {
    queryMock.mockResolvedValue({ rowCount: 0, rows: [] });
    const response = await providerDiscovery(new Request(
      'https://simatu.test/api/provider-discovery?q=plumber&limit=500',
    ));
    expect(response.status).toBe(200);
    expect(queryMock.mock.calls[0][1][6]).toBe(30);
  });
});
