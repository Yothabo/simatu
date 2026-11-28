import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import categoriesHandler from '../../netlify/functions/marketplace-categories.mjs';
import subcategoriesHandler from '../../netlify/functions/marketplace-subcategories.mjs';
import tilesHandler from '../../netlify/functions/marketplace-discovery-tiles.mjs';

const previousEnv = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
};

function jsonResponse(data) {
  return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(() => {
  process.env.SUPABASE_URL = 'https://project-ref.supabase.co';
  delete process.env.VITE_SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'server-only-test-key';
  delete process.env.SUPABASE_SECRET_KEY;
});

afterEach(() => {
  for (const [key, value] of Object.entries(previousEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.unstubAllGlobals();
});

describe('marketplace HTTPS read endpoints', () => {
  it('returns published general categories with their media fields', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/marketplace_categories')) {
        return jsonResponse([{ id: 'cat-1', name: 'Fashion', slug: 'fashion', sort_order: 1, image_media_id: 'media-1' }]);
      }
      if (url.pathname.endsWith('/marketplace_content_media')) {
        return jsonResponse([{ id: 'media-1', jpeg_path: 'categories/fashion.jpg', jxl_path: 'categories/fashion.jxl', alt_text: 'Fashion' }]);
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await categoriesHandler(new Request('https://local.test/categories'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.categories[0]).toMatchObject({
      id: 'cat-1',
      image_alt_text: 'Fashion',
      image_url: 'https://project-ref.supabase.co/storage/v1/object/public/marketplace-media/categories/fashion.jpg',
      image_jxl_url: 'https://project-ref.supabase.co/storage/v1/object/public/marketplace-media/categories/fashion.jxl',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns subcategories with category metadata and image URLs', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/marketplace_categories')) {
        return jsonResponse([{ id: 'cat-1', name: 'Fashion', slug: 'fashion', sort_order: 3 }]);
      }
      if (url.pathname.endsWith('/marketplace_subcategories')) {
        return jsonResponse([{ id: 'sub-1', marketplace_category_id: 'cat-1', slug: 'shoes', name: 'Shoes', sort_order: 2, image_media_id: 'media-2' }]);
      }
      if (url.pathname.endsWith('/marketplace_content_media')) {
        return jsonResponse([{ id: 'media-2', jpeg_path: 'subcategories/shoes.jpg', jxl_path: null, alt_text: 'Shoes' }]);
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await subcategoriesHandler(new Request('https://local.test/subcategories'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.subcategories[0]).toMatchObject({
      id: 'sub-1',
      category_slug: 'fashion',
      category_name: 'Fashion',
      image_alt_text: 'Shoes',
      image_url: 'https://project-ref.supabase.co/storage/v1/object/public/marketplace-media/subcategories/shoes.jpg',
      image_jxl_url: null,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('filters discovery tiles to published general categories', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/marketplace_categories')) {
        return jsonResponse([{ id: 'cat-general', name: 'Fashion', slug: 'fashion' }]);
      }
      if (url.pathname.endsWith('/marketplace_discovery_tiles')) {
        return jsonResponse([
          { id: 'tile-1', title: 'Fashion', marketplace_category_id: 'cat-general', sort_order: 1 },
          { id: 'tile-2', title: 'Restricted', marketplace_category_id: 'cat-restricted', sort_order: 2 },
        ]);
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await tilesHandler(new Request('https://local.test/tiles'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.tiles).toHaveLength(1);
    expect(body.tiles[0]).toMatchObject({ id: 'tile-1', category_name: 'Fashion', category_slug: 'fashion' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
