import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  query: vi.fn(),
  connect: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: mocks.query, connect: mocks.connect };
    }
  },
}));

vi.mock('../../server/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import providerServices from '../../server/functions/provider-services.mjs';
import providerDiscovery from '../../server/functions/provider-discovery.mjs';
import marketplaceDiscoveryTiles from '../../server/functions/marketplace-discovery-tiles.mjs';
import adminMarketplaceTaxonomy from '../../server/functions/admin-marketplace-taxonomy.mjs';
import providerServicePrices from '../../server/functions/provider-service-prices.mjs';
import providerServiceMedia from '../../server/functions/provider-service-media.mjs';
import adminProviderServiceReviews from '../../server/functions/admin-provider-service-reviews.mjs';

const storeId = '123e4567-e89b-42d3-a456-426614174000';
const serviceId = '223e4567-e89b-42d3-a456-426614174000';
const categoryId = '323e4567-e89b-42d3-a456-426614174000';

function makeRequest(path: string, method = 'GET', body?: unknown) {
  return new Request('https://example.test/api/' + path, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'test');
  vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'false');
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('CONTEXT', 'deploy-preview');
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({
    id: '423e4567-e89b-42d3-a456-426614174000',
    role: 'store_admin',
    store_id: storeId,
    store_slug: 'yotaabo',
    is_active: true,
  });
});

describe('provider service catalogue API', () => {
  it('scopes service catalogue reads to the authenticated provider', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] }).mockResolvedValueOnce({ rowCount: 1, rows: [{ categories: [], subcategories: [] }] });
    const request = new Request(
      'https://example.test/api/provider-services?storeId=' + categoryId,
      { method: 'GET' },
    );

    const response = await providerServices(request);

    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([storeId, false]);
    expect(mocks.query.mock.calls[0][0]).toContain("s.slug NOT LIKE 'test-%'");
    expect(mocks.query.mock.calls[1][0]).toContain('service_taxonomy_categories');
  });

  it('exposes test services only when the explicit non-production testing fixture gate is enabled', async () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] }).mockResolvedValueOnce({ rowCount: 1, rows: [{ categories: [], subcategories: [] }] });

    const response = await providerServices(new Request(
      'https://example.test/api/provider-services',
    ));

    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([storeId, true]);
  });

  it('hides test fixtures in production even when the explicit fixture gate is enabled', async () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    vi.stubEnv('CONTEXT', 'production');
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] }).mockResolvedValueOnce({ rowCount: 1, rows: [{ categories: [], subcategories: [] }] });

    const response = await providerServices(new Request(
      'https://example.test/api/provider-services',
    ));

    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1]).toEqual([storeId, false]);
  });

  it('rejects platform admins attempting provider service writes', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: '423e4567-e89b-42d3-a456-426614174000',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });

    const response = await providerServices(makeRequest('provider-services', 'POST', {
      name: 'Hair styling',
      slug: 'hair-styling',
      marketplaceCategoryId: categoryId,
      deliveryModel: 'appointment',
      deliveryMode: 'at_provider',
    }));

    expect(response.status).toBe(403);
    expect(mocks.query).not.toHaveBeenCalled();
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('rejects invalid service taxonomy before opening a database transaction', async () => {
    const response = await providerServices(makeRequest('provider-services', 'POST', {
      name: 'Hair styling',
      slug: 'hair-styling',
      marketplaceCategoryId: 'not-a-uuid',
      deliveryModel: 'appointment',
      deliveryMode: 'at_provider',
    }));

    expect(response.status).toBe(400);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('persists the canonical service category and subcategory on new services', async () => {
    const client = { query: vi.fn(), release: vi.fn() };
    client.query
      .mockResolvedValueOnce({ command: 'BEGIN' })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ provider_onboarding_enabled: true, service_publishing_enabled: true, subcategory_slug: 'hair-styling-and-treatment', subcategory_onboarding_enabled: true, subcategory_publishing_enabled: true }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'price-id' }] })
      .mockResolvedValueOnce({ command: 'COMMIT' });
    mocks.connect.mockResolvedValue(client);

    const response = await providerServices(makeRequest('provider-services', 'POST', {
      name: 'Hair styling',
      slug: 'hair-styling',
      marketplaceCategoryId: categoryId,
      serviceCategorySlug: 'beauty-grooming',
      serviceSubcategorySlug: 'hair-styling-and-treatment',
      deliveryModel: 'appointment',
      deliveryMode: 'at_provider',
      negotiationEnabled: true,
      price: { priceType: 'fixed', amountMinor: 25000, currencyCode: 'ZAR', billingUnit: 'session' },
    }));

    expect(response.status).toBe(201);
    expect(client.query.mock.calls[2][0]).toContain('service_category_slug, service_subcategory_slug');
    expect(client.query.mock.calls[2][0]).toContain('negotiation_enabled');
    expect(client.query.mock.calls[2][1]).toContain('beauty-grooming');
    expect(client.query.mock.calls[2][1]).toContain('hair-styling-and-treatment');
    expect(client.query.mock.calls[2][1]).toContain(true);
    expect(client.release).toHaveBeenCalledOnce();
  });

  it('blocks provider service creation when taxonomy onboarding is disabled', async () => {
    const client = { query: vi.fn(), release: vi.fn() };
    client.query
      .mockResolvedValueOnce({ command: 'BEGIN' })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ provider_onboarding_enabled: false, service_publishing_enabled: true, subcategory_slug: 'hair-styling-and-treatment', subcategory_onboarding_enabled: true, subcategory_publishing_enabled: true }] })
      .mockResolvedValueOnce({ command: 'ROLLBACK' });
    mocks.connect.mockResolvedValue(client);

    const response = await providerServices(makeRequest('provider-services', 'POST', {
      name: 'Hair styling',
      slug: 'hair-styling',
      marketplaceCategoryId: categoryId,
      serviceCategorySlug: 'beauty-grooming',
      serviceSubcategorySlug: 'hair-styling-and-treatment',
      deliveryModel: 'appointment',
      deliveryMode: 'at_provider',
    }));

    expect(response.status).toBe(422);
    expect(client.query).not.toHaveBeenCalledWith(expect.stringContaining('INSERT INTO public.provider_services'), expect.anything());
    expect(client.release).toHaveBeenCalledOnce();
  });

  it('rejects a submission without a service price', async () => {
    const client = { query: vi.fn(), release: vi.fn() };
    client.query
      .mockResolvedValueOnce({ command: 'BEGIN' })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: serviceId, status: 'draft' }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ service_category_slug: 'beauty-grooming', service_subcategory_slug: 'hair-styling-and-treatment' }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ provider_onboarding_enabled: true, service_publishing_enabled: true, subcategory_slug: 'hair-styling-and-treatment', subcategory_onboarding_enabled: true, subcategory_publishing_enabled: true }] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });
    mocks.connect.mockResolvedValue(client);

    const response = await providerServices(makeRequest('provider-services', 'POST', {
      action: 'submit',
      serviceId,
    }));

    expect(response.status).toBe(422);
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalledOnce();
  });
});

describe('service taxonomy admin and discovery tile APIs', () => {
  it('returns visible canonical subcategory slugs with category tiles', async () => {
    mocks.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{
        category_slug: 'beauty-grooming',
        category_name: 'Beauty & Grooming',
        visible_subcategory_slugs: ['hair-styling-and-treatment'],
        image_path: null,
        image_jxl_path: null,
        alt_text: 'Beauty & Grooming',
      }],
    });

    const response = await marketplaceDiscoveryTiles(new Request('https://example.test/api/marketplace-discovery-tiles'));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.tiles[0].visible_subcategory_slugs).toEqual(['hair-styling-and-treatment']);
    expect(mocks.query.mock.calls[0][0]).toContain('subcategory.discovery_visible IS TRUE');
  });

  it('restricts service taxonomy capability reads and writes to super admins', async () => {
    const denied = await adminMarketplaceTaxonomy(new Request('https://example.test/api/admin-marketplace-taxonomy?serviceTaxonomy=1'));
    expect(denied.status).toBe(403);
    expect(mocks.query).not.toHaveBeenCalled();

    mocks.requireAdmin.mockResolvedValue({
      id: '423e4567-e89b-42d3-a456-426614174000',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });
    mocks.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ slug: 'beauty-grooming' }] });
    const response = await adminMarketplaceTaxonomy(makeRequest('admin-marketplace-taxonomy?serviceTaxonomy=1', 'PATCH', {
      type: 'service_category',
      slug: 'beauty-grooming',
      discovery_visible: false,
    }));

    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][0]).toContain('UPDATE public.service_taxonomy_categories');
    expect(mocks.query.mock.calls[0][1]).toEqual(['beauty-grooming', false]);
  });
});

describe('public provider service discovery', () => {
  it('rejects subcategory-only filters', async () => {
    const request = new Request(
      'https://example.test/api/provider-discovery?subcategorySlug=hair-styling'
    );

    const response = await providerDiscovery(request);

    expect(response.status).toBe(400);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('queries only published services from approved, published providers', async () => {
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const response = await providerDiscovery(
      new Request('https://example.test/api/provider-discovery'),
    );

    expect(response.status).toBe(200);
    const sql = mocks.query.mock.calls[0][0] as string;
    expect(sql).toContain("profile.profile_status = 'published'");
    expect(sql).toContain("s.status = 'published'");
    expect(sql).toContain("participation.participation_status = 'approved'");
    expect(sql).toContain('category.discovery_visible IS TRUE');
    expect(sql).toContain('AS booking_request_enabled');
    expect(sql).toContain('AS waitlist_enabled');
    expect(sql).toContain('AS negotiation_enabled');
    expect(sql).toContain('category.service_publishing_enabled IS TRUE');
    expect(sql).toContain('subcategory.service_publishing_enabled IS TRUE');
    expect(sql).not.toContain('category.booking_request_enabled IS TRUE');
    expect(sql).not.toContain('subcategory.booking_request_enabled IS TRUE');
    expect(sql).toContain("s.slug NOT LIKE 'test-%'");
    expect(mocks.query.mock.calls[0][1][7]).toBe(false);
    expect(sql).not.toMatch(/public_contact_email|public_contact_phone|contact_email|contact_phone/i);
    expect(sql).not.toContain('marketplace_products');
    expect(sql).not.toContain('public.products');
  });

  it('exposes provider service fixtures only under the explicit non-production test gate', async () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    mocks.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const response = await providerDiscovery(new Request('https://example.test/api/provider-discovery'));

    expect(response.status).toBe(200);
    expect(mocks.query.mock.calls[0][1][7]).toBe(true);
  });
});

describe('service price and media tenant boundaries', () => {
  it('does not let platform admins mutate provider prices', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: '423e4567-e89b-42d3-a456-426614174000',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });

    const response = await providerServicePrices(makeRequest('provider-service-prices', 'POST', {
      serviceId,
      priceType: 'fixed',
      amountMinor: 10000,
      currencyCode: 'ZAR',
    }));

    expect(response.status).toBe(403);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('does not let platform admins mutate provider service media', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: '423e4567-e89b-42d3-a456-426614174000',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });

    const response = await providerServiceMedia(makeRequest('provider-service-media', 'POST', {
      serviceId,
      mediaUrl: 'https://example.test/service.jpg',
      altText: 'Service example',
    }));

    expect(response.status).toBe(403);
    expect(mocks.connect).not.toHaveBeenCalled();
  });
});

describe('platform service moderation', () => {
  it('allows only super admins to publish submitted services', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: '423e4567-e89b-42d3-a456-426614174000',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });
    mocks.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: serviceId, store_id: storeId, name: 'Hair styling', status: 'published' }],
    });

    const response = await adminProviderServiceReviews(
      makeRequest('admin-provider-service-reviews', 'PATCH', {
        serviceId,
        decision: 'published',
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.service.status).toBe('published');
    expect(mocks.query.mock.calls[0][1]).toEqual([serviceId, 'published']);
  });
});
