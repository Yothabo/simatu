import { beforeEach, describe, expect, it, vi } from 'vitest';

const { queryMock } = vi.hoisted(() => ({ queryMock: vi.fn() }));

vi.mock('pg', () => ({
  Pool: class {
    query(...args) { return queryMock(...args); }
  },
}));

vi.mock('../../server/functions/_shared/marketplace-db-ssl.mjs', () => ({
  marketplaceDbSsl: () => false,
  runtimeDatabaseUrl: () => 'postgres://test.invalid/test',
}));

describe('marketplace discovery tiles API', () => {
  beforeEach(() => {
    vi.resetModules();
    queryMock.mockReset();
  });

  it('returns an empty metadata payload when taxonomy tables are unavailable', async () => {
    const error = new Error('relation does not exist');
    error.code = '42P01';
    queryMock.mockRejectedValue(error);
    const { default: handler } = await import('../../server/functions/marketplace-discovery-tiles.mjs');

    const response = await handler(new Request('https://simatu.test/api/marketplace-discovery-tiles'));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ tiles: [] });
  });

  it('returns an empty metadata payload for other optional metadata read failures', async () => {
    queryMock.mockRejectedValue(new Error('database temporarily unavailable'));
    const { default: handler } = await import('../../server/functions/marketplace-discovery-tiles.mjs');

    const response = await handler(new Request('https://simatu.test/api/marketplace-discovery-tiles'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ tiles: [] });
  });

  it('keeps the successful metadata response contract', async () => {
    queryMock.mockResolvedValue({
      rows: [{
        category_slug: 'beauty-grooming',
        category_name: 'Beauty & Grooming',
        subtitle: 'Beauty services',
        sort_order: 1,
        image_path: null,
        image_jxl_path: null,
        alt_text: 'Beauty services',
        visible_subcategory_slugs: ['nails-and-nail-art'],
      }],
    });
    const { default: handler } = await import('../../server/functions/marketplace-discovery-tiles.mjs');

    const response = await handler(new Request('https://simatu.test/api/marketplace-discovery-tiles'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      tiles: [{
        category_slug: 'beauty-grooming',
        category_name: 'Beauty & Grooming',
        subtitle: 'Beauty services',
        sort_order: 1,
        alt_text: 'Beauty services',
        visible_subcategory_slugs: ['nails-and-nail-art'],
        image_url: null,
        image_jxl_url: null,
      }],
    });
  });

  it('rejects methods other than GET without querying the database', async () => {
    const { default: handler } = await import('../../server/functions/marketplace-discovery-tiles.mjs');
    const response = await handler(new Request('https://simatu.test/api/marketplace-discovery-tiles', { method: 'POST' }));

    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET');
    expect(queryMock).not.toHaveBeenCalled();
  });
});
