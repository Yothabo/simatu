import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  poolQuery: vi.fn(),
  connect: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return {
        query: mocks.poolQuery,
        connect: mocks.connect,
      };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import handler, { isValidSystemAttributeValue } from '../../netlify/functions/marketplace-products.mjs';

const productId = '123e4567-e89b-42d3-a456-426614174000';

function makeRequest(query = '') {
  return new Request(`https://example.test/.netlify/functions/marketplace-products${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
}

function makeStatusRequest(isActive: boolean) {
  return new Request('https://example.test/.netlify/functions/marketplace-products', {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-token',
    },
    body: JSON.stringify({ action: 'set-status', id: productId, is_active: isActive }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.poolQuery.mockImplementation(async (sql: string) => {
    if (sql.includes('WITH sales AS')) {
      return {
        rowCount: 1,
        rows: [{
          id: productId,
          name: 'Marketplace product',
          sku: 'SIM-001',
          price: '199.00',
          image_url: 'https://example.test/product.jpg',
          marketplace_category_id: 'category-id',
          marketplace_subcategory_id: 'subcategory-id',
          is_active: true,
          marketplace_visible: true,
          sort_order: 0,
          is_featured: false,
          is_recommended: false,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          category_slug: 'home',
          category_name: 'Home',
          subcategory_slug: 'decor',
          subcategory_name: 'Decor',
          sales_count: 0,
          recent_sales_count: 0,
          previous_sales_count: 0,
          recent_engagement_count: 0,
          previous_engagement_count: 0,
          trend_score: 0,
          previous_trend_score: 0,
          new_arrivals_window_days: 30,
        }],
      };
    }

    return { rowCount: 0, rows: [] };
  });
});

describe('marketplace products API: public field projection', () => {
  it('does not select or return internal supplier costs for public products or variants', async () => {
    const response = await handler(makeRequest());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.products).toHaveLength(1);
    expect(payload.products[0]).not.toHaveProperty('supplier_cost');

    const productQuery = mocks.poolQuery.mock.calls[0][0] as string;
    const variantQuery = mocks.poolQuery.mock.calls[1][0] as string;
    const attributeQuery = mocks.poolQuery.mock.calls[2][0] as string;

    expect(productQuery).toContain('mp.id, mp.name, mp.sku, mp.description, mp.price, mp.image_url');
    expect(productQuery).not.toContain('mp.*');
    expect(productQuery).not.toContain('mp.supplier_cost');
    expect(productQuery).toContain('mp.is_test_data IS NOT TRUE');
    expect(productQuery).not.toContain('MARKETPLACE_TEST_MODE');
    expect(productQuery).not.toContain('test_batch_id');
    expect(productQuery).not.toContain('OR (    expect(productQuery).toContain('o.is_test_data IS NOT TRUE');
    expect(productQuery).toContain("mc.slug <> 'pharmaceuticals' OR");
    expect(productQuery).toContain("pad.attribute_key = 'sale_eligibility'");
    expect(productQuery).toContain("pad.attribute_key = 'prescription_required'");
    expect(productQuery).toContain("pad.attribute_key = 'medicine_schedule'");
    expect(productQuery).toContain("pharma_sub.slug = 'smoking-cessation'");

    expect(variantQuery).toContain('SELECT id, marketplace_product_id, sku, name, price, options');
    expect(variantQuery).not.toContain('SELECT *');
    expect(variantQuery).not.toContain('supplier_cost');
    expect(attributeQuery).toContain("d.scope IN ('marketplace','system')");
  });

  it('keeps the administrative product projection behind super-admin authorization', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'admin-id',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });

    const response = await handler(makeRequest('?scope=admin'));

    expect(response.status).toBe(200);
    expect(mocks.requireAdmin).toHaveBeenCalledOnce();

    const productQuery = mocks.poolQuery.mock.calls[0][0] as string;
    const variantQuery = mocks.poolQuery.mock.calls[1][0] as string;

    expect(productQuery).toContain('mp.*');
    expect(variantQuery).toContain('SELECT *');
  });
});


describe('marketplace products API: administrative mutations', () => {
  it('allows only super admins to update product visibility status', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'admin-id',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });
    mocks.poolQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: productId, name: 'Marketplace product', is_active: false }],
    });

    const response = await handler(makeStatusRequest(false));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.product).toMatchObject({ id: productId, is_active: false });
    expect(mocks.requireAdmin).toHaveBeenCalledOnce();
    expect(mocks.poolQuery).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE public.marketplace_products SET is_active'),
      [false, productId],
    );
  });

  it('rejects store admins from marketplace product mutations', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'store-admin-id',
      role: 'store_admin',
      store_id: productId,
      is_active: true,
    });

    const response = await handler(makeStatusRequest(false));

    expect(response.status).toBe(403);
    expect(mocks.poolQuery).not.toHaveBeenCalled();
  });
});


describe('marketplace products API: historical record preservation', () => {
  it('archives products instead of deleting records referenced by commerce history', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'admin-id',
      role: 'super_admin',
      is_active: true,
    });
    mocks.poolQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{
        id: productId,
        name: 'Marketplace product',
        sku: 'SIM-001',
        is_active: false,
        marketplace_visible: false,
      }],
    });

    const response = await handler(new Request(
      'https://example.test/.netlify/functions/marketplace-products',
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
        },
        body: JSON.stringify({ id: productId }),
      },
    ));
    const payload = await response.json();
    const mutation = mocks.poolQuery.mock.calls[0][0] as string;

    expect(response.status).toBe(200);
    expect(payload.archived).toMatchObject({
      id: productId,
      is_active: false,
      marketplace_visible: false,
    });
    expect(mutation).toContain('UPDATE public.marketplace_products');
    expect(mutation).not.toContain('DELETE FROM');
  });
});


describe('marketplace system attribute validation', () => {
  it('rejects values marked verified-only until a verification workflow exists', () => {
    expect(isValidSystemAttributeValue({
      data_type: 'text',
      validation: { verifiedOnly: true, maxLength: 120 },
    }, 'unverified supplier text')).toBe(false);
  });

  it('validates select values against the reusable definition options', () => {
    expect(isValidSystemAttributeValue({
      data_type: 'select',
      validation: { values: ['general_sale', 'cosmetic'] },
    }, 'cosmetic')).toBe(true);
    expect(isValidSystemAttributeValue({
      data_type: 'select',
      validation: { values: ['general_sale', 'cosmetic'] },
    }, 'schedule_8')).toBe(false);
  });
});
);
    expect(productQuery).toContain('o.is_test_data IS NOT TRUE');
    expect(productQuery).toContain("mc.slug <> 'pharmaceuticals' OR");
    expect(productQuery).toContain("pad.attribute_key = 'sale_eligibility'");
    expect(productQuery).toContain("pad.attribute_key = 'prescription_required'");
    expect(productQuery).toContain("pad.attribute_key = 'medicine_schedule'");
    expect(productQuery).toContain("pharma_sub.slug = 'smoking-cessation'");

    expect(variantQuery).toContain('SELECT id, marketplace_product_id, sku, name, price, options');
    expect(variantQuery).not.toContain('SELECT *');
    expect(variantQuery).not.toContain('supplier_cost');
    expect(attributeQuery).toContain("d.scope IN ('marketplace','system')");
  });

  it('keeps the administrative product projection behind super-admin authorization', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'admin-id',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });

    const response = await handler(makeRequest('?scope=admin'));

    expect(response.status).toBe(200);
    expect(mocks.requireAdmin).toHaveBeenCalledOnce();

    const productQuery = mocks.poolQuery.mock.calls[0][0] as string;
    const variantQuery = mocks.poolQuery.mock.calls[1][0] as string;

    expect(productQuery).toContain('mp.*');
    expect(variantQuery).toContain('SELECT *');
  });
});


describe('marketplace products API: administrative mutations', () => {
  it('allows only super admins to update product visibility status', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'admin-id',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });
    mocks.poolQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: productId, name: 'Marketplace product', is_active: false }],
    });

    const response = await handler(makeStatusRequest(false));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.product).toMatchObject({ id: productId, is_active: false });
    expect(mocks.requireAdmin).toHaveBeenCalledOnce();
    expect(mocks.poolQuery).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE public.marketplace_products SET is_active'),
      [false, productId],
    );
  });

  it('rejects store admins from marketplace product mutations', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'store-admin-id',
      role: 'store_admin',
      store_id: productId,
      is_active: true,
    });

    const response = await handler(makeStatusRequest(false));

    expect(response.status).toBe(403);
    expect(mocks.poolQuery).not.toHaveBeenCalled();
  });
});


describe('marketplace products API: historical record preservation', () => {
  it('archives products instead of deleting records referenced by commerce history', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'admin-id',
      role: 'super_admin',
      is_active: true,
    });
    mocks.poolQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{
        id: productId,
        name: 'Marketplace product',
        sku: 'SIM-001',
        is_active: false,
        marketplace_visible: false,
      }],
    });

    const response = await handler(new Request(
      'https://example.test/.netlify/functions/marketplace-products',
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
        },
        body: JSON.stringify({ id: productId }),
      },
    ));
    const payload = await response.json();
    const mutation = mocks.poolQuery.mock.calls[0][0] as string;

    expect(response.status).toBe(200);
    expect(payload.archived).toMatchObject({
      id: productId,
      is_active: false,
      marketplace_visible: false,
    });
    expect(mutation).toContain('UPDATE public.marketplace_products');
    expect(mutation).not.toContain('DELETE FROM');
  });
});


describe('marketplace system attribute validation', () => {
  it('rejects values marked verified-only until a verification workflow exists', () => {
    expect(isValidSystemAttributeValue({
      data_type: 'text',
      validation: { verifiedOnly: true, maxLength: 120 },
    }, 'unverified supplier text')).toBe(false);
  });

  it('validates select values against the reusable definition options', () => {
    expect(isValidSystemAttributeValue({
      data_type: 'select',
      validation: { values: ['general_sale', 'cosmetic'] },
    }, 'cosmetic')).toBe(true);
    expect(isValidSystemAttributeValue({
      data_type: 'select',
      validation: { values: ['general_sale', 'cosmetic'] },
    }, 'schedule_8')).toBe(false);
  });
});
