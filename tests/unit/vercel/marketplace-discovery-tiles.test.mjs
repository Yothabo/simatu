import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { Pool } = vi.hoisted(() => ({ Pool: vi.fn() }));
vi.mock('pg', () => ({ Pool }));

let handler;
let databaseQuery;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('SUPABASE_DB_RUNTIME_URL', 'postgresql://postgres:test@db.example.test:6543/postgres');
  vi.stubEnv('SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_URL', '');
  databaseQuery = vi.fn();
  Pool.mockImplementation(() => ({ query: databaseQuery }));
  ({ default: handler } = await import('../../../server/functions/marketplace-discovery-tiles.mjs'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('Vercel service discovery tile metadata endpoint', () => {
  it('returns optional taxonomy metadata when the database query succeeds', async () => {
    databaseQuery.mockResolvedValue({
      rows: [{
        category_slug: 'beauty-grooming',
        category_name: 'Beauty & Grooming',
        subtitle: 'Personal grooming services.',
        sort_order: 1,
        image_path: 'categories/beauty.jpg',
        image_jxl_path: 'categories/beauty.jxl',
        alt_text: 'Beauty services',
        visible_subcategory_slugs: ['hair-styling'],
      }],
    });

    const response = await handler(new Request('https://simatu.example/api/marketplace-discovery-tiles'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      tiles: [{
        category_slug: 'beauty-grooming',
        category_name: 'Beauty & Grooming',
        subtitle: 'Personal grooming services.',
        sort_order: 1,
        alt_text: 'Beauty services',
        visible_subcategory_slugs: ['hair-styling'],
        image_url: null,
        image_jxl_url: null,
      }],
    });
  });

  it('returns an empty metadata response when taxonomy tables are missing', async () => {
    databaseQuery.mockRejectedValue(Object.assign(new Error('relation does not exist'), { code: '42P01' }));

    const response = await handler(new Request('https://simatu.example/api/marketplace-discovery-tiles'));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ tiles: [] });
  });

  it('returns an empty metadata response for other database failures without making discovery unavailable', async () => {
    databaseQuery.mockRejectedValue(new Error('database connection refused'));

    const response = await handler(new Request('https://simatu.example/api/marketplace-discovery-tiles'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ tiles: [] });
  });

  it('rejects non-GET requests without querying the database', async () => {
    const response = await handler(new Request('https://simatu.example/api/marketplace-discovery-tiles', {
      method: 'POST',
    }));
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET');
    expect(await response.json()).toEqual({ error: 'Method not allowed.' });
    expect(databaseQuery).not.toHaveBeenCalled();
  });
});
