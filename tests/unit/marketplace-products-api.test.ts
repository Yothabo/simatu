import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  mocks.poolQuery.mockImplementation(async (sql: string) => {
    if (sql.includes('WITH filtered_product_ids AS MATERIALIZED')) {
      return {
        rowCount: 1,
        rows: [{
          id: productId,
          name: 'Marketplace product',
          description: 'Customer-facing product copy',
          public_description: 'Customer-facing product copy',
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

afterEach(() => vi.unstubAllEnvs());

describe('marketplace products API: public field projection', () => {
  it('does not select or return internal supplier costs for public products or variants', async () => {
    const response = await handler(makeRequest());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.products).toHaveLength(1);
    expect(payload.products[0]).not.toHaveProperty('supplier_cost');
    expect(payload.products[0]).not.toHaveProperty('sku');
    expect(payload.products[0].description).toBe('Customer-facing product copy');
    expect(payload.products[0].public_description).toBe('Customer-facing product copy');

    const productQuery = mocks.poolQuery.mock.calls[0][0] as string;
    const variantQuery = mocks.poolQuery.mock.calls[1][0] as string;
    const attributeQuery = mocks.poolQuery.mock.calls[2][0] as string;
    const variantAttributeQuery = mocks.poolQuery.mock.calls[3][0] as string;

    expect(productQuery).toContain('WITH filtered_product_ids AS MATERIALIZED');
    expect(productQuery).toContain('JOIN filtered_product_ids fp ON fp.id=oi.marketplace_product_id');
    expect(productQuery).toContain('JOIN filtered_product_ids fp ON fp.id=e.product_id');
    expect(productQuery).toContain('mp.id, mp.name, mp.public_description, mp.public_description AS description, mp.price, mp.image_url');
    expect(productQuery).not.toContain('mp.sku');
    expect(productQuery).not.toContain('mp.description');
    expect(productQuery).not.toContain('mp.*');
    expect(productQuery).not.toContain('mp.supplier_cost');
    expect(productQuery).toContain('mp.is_test_data IS NOT TRUE');
    expect(productQuery).toContain('mp.test_batch_id IS NULL');
    expect(productQuery).not.toContain('MARKETPLACE_TEST_MODE');
    expect(productQuery).toContain('mp.test_batch_id = $2');
    expect(productQuery).not.toContain('SELECT mp.is_test_data');
    expect(productQuery).toContain('o.is_test_data IS NOT TRUE');
    expect(productQuery).toContain('o.test_batch_id IS NULL');
    expect(productQuery).toContain("mc.slug <> 'pharmaceuticals' OR");
    expect(productQuery).toContain("pad.attribute_key = 'sale_eligibility'");
    expect(productQuery).toContain("pad.attribute_key = 'prescription_required'");
    expect(productQuery).toContain("pad.attribute_key = 'medicine_schedule'");
    expect(productQuery).toContain("pharma_sub.slug = 'smoking-cessation'");

    expect(variantQuery).toContain('SELECT id, marketplace_product_id, name, price, is_active, sort_order');
    expect(variantQuery).not.toContain('options');
    expect(variantQuery).not.toContain('sku');
    expect(variantQuery).not.toContain('SELECT *');
    expect(variantQuery).not.toContain('supplier_cost');
    expect(attributeQuery).toContain("d.scope = 'system'");
    expect(attributeQuery).toContain('public.marketplace_attribute_rules');
    expect(attributeQuery).toContain('visibility.show_in_detail IS TRUE');
    expect(attributeQuery).toContain('visibility.show_on_card');
    expect(attributeQuery).toContain("COALESCE((d.validation || visibility.validation_override)->>'audience', 'public') <> 'admin'");
    expect(attributeQuery).toContain("LOWER(BTRIM(v.value #>> '{}')) NOT IN");
    expect(attributeQuery).toContain("'not_assessed'");
    expect(attributeQuery).toContain("COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'");
    expect(attributeQuery).toContain('marketplace_subcategory_id IS NULL');
    expect(attributeQuery).toContain('visibility.is_variant_defining IS NOT TRUE');
    expect(variantAttributeQuery).toContain('public.marketplace_variant_attribute_values');
    expect(variantAttributeQuery).toContain('r.is_variant_defining IS TRUE');
    expect(variantAttributeQuery).toContain('visibility.show_in_detail IS TRUE');
    expect(variantAttributeQuery).toContain("COALESCE((d.validation || visibility.validation_override)->>'audience', 'public') <> 'admin'");
    expect(variantAttributeQuery).toContain("LOWER(BTRIM(v.value #>> '{}')) NOT IN");
    expect(variantAttributeQuery).toContain("'not_reviewed'");
    expect(variantAttributeQuery).toContain("COALESCE((d.validation || visibility.validation_override)->>'verifiedOnly', 'false') <> 'true'");
    expect(variantAttributeQuery).not.toContain('supplier_cost');
  });

  it('returns public product specifications alongside the customer description', async () => {
    mocks.poolQuery.mockImplementation(async (sql: string) => {
      if (sql.includes('WITH filtered_product_ids AS MATERIALIZED')) {
        return {
          rowCount: 1,
          rows: [{
            id: productId,
            name: 'OXY DAILY MOIST SPF15 100ML',
            description: 'Daily facial moisturiser in a 100 ml pack.',
            public_description: 'Daily facial moisturiser in a 100 ml pack.',
            price: '79.00',
            image_url: 'https://example.test/oxy.jpg',
            is_active: true,
            marketplace_visible: true,
            category_name: 'Pharmaceuticals',
            subcategory_name: 'Skin Care & Dermatology',
          }],
        };
      }
      if (sql.includes('SELECT v.marketplace_product_id, d.attribute_key, d.label, d.data_type')) {
        return {
          rowCount: 3,
          rows: [
            { marketplace_product_id: productId, attribute_key: 'brand', label: 'Brand', data_type: 'text', value: 'OXY', show_in_detail: true, show_on_card: true },
            { marketplace_product_id: productId, attribute_key: 'dosage_form', label: 'Dosage form', data_type: 'select', value: 'lotion', show_in_detail: true, show_on_card: false },
            { marketplace_product_id: productId, attribute_key: 'sun_protection_factor', label: 'Sun protection factor (SPF)', data_type: 'number', value: 15, show_in_detail: true, show_on_card: false },
          ],
        };
      }
      return { rowCount: 0, rows: [] };
    });

    const response = await handler(makeRequest());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.products[0]).toMatchObject({
      description: 'Daily facial moisturiser in a 100 ml pack.',
      public_description: 'Daily facial moisturiser in a 100 ml pack.',
    });
    expect(payload.products[0].attributes).toEqual(expect.arrayContaining([
      expect.objectContaining({ attribute_key: 'brand', value: 'OXY' }),
      expect.objectContaining({ attribute_key: 'dosage_form', value: 'lotion' }),
      expect.objectContaining({ attribute_key: 'sun_protection_factor', value: 15 }),
    ]));
  });

  it('uses the most-specific active category rule for administrator attribute ownership', async () => {
    mocks.requireAdmin.mockResolvedValue({ id: 'admin-id', role: 'super_admin', is_active: true });
    const response = await handler(makeRequest('?scope=admin'));

    expect(response.status).toBe(200);
    const parentAttributeQuery = mocks.poolQuery.mock.calls[2][0] as string;
    const variantAttributeQuery = mocks.poolQuery.mock.calls[3][0] as string;
    expect(parentAttributeQuery).toContain('applicable.id');
    expect(parentAttributeQuery).toContain('ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC');
    expect(parentAttributeQuery).toContain('r.is_variant_defining IS NOT TRUE');
    expect(variantAttributeQuery).toContain('applicable.id');
    expect(variantAttributeQuery).toContain('ORDER BY (applicable.marketplace_subcategory_id IS NOT NULL) DESC');
    expect(variantAttributeQuery).toContain('r.is_variant_defining IS TRUE');
  });

  it('keeps variant-defining attributes out of the parent product projection', async () => {
    const response = await handler(makeRequest());
    expect(response.status).toBe(200);
    const parentAttributeQuery = mocks.poolQuery.mock.calls[2][0] as string;
    const variantAttributeQuery = mocks.poolQuery.mock.calls[3][0] as string;
    expect(parentAttributeQuery).toContain('visibility.is_variant_defining IS NOT TRUE');
    expect(variantAttributeQuery).toContain('r.is_variant_defining IS TRUE');
  });

  it('shows synthetic products to Beta admins only', async () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', 'preview');
    mocks.requireAdmin.mockResolvedValue({ id: 'admin-id', role: 'super_admin', is_active: true });
    const response = await handler(makeRequest('?scope=admin'));
    expect(response.status).toBe(200);
    const query = mocks.poolQuery.mock.calls[0][0] as string;
    expect(query).toContain('WHERE TRUE');
    expect(query).not.toContain('mp.is_test_data IS NOT TRUE');
  });

  it('hides synthetic products from the Production admin catalogue', async () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'production');
    vi.stubEnv('VERCEL_ENV', 'production');
    mocks.requireAdmin.mockResolvedValue({ id: 'admin-id', role: 'super_admin', is_active: true });
    const response = await handler(makeRequest('?scope=admin'));
    expect(response.status).toBe(200);
    const query = mocks.poolQuery.mock.calls[0][0] as string;
    expect(query).toContain('mp.is_test_data IS NOT TRUE');
    expect(query).toContain('mp.test_batch_id IS NULL');
  });

  it('exposes the synthetic product batch to public Beta discovery only with simulated payments enabled', async () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', 'preview');
    vi.stubEnv('MARKETPLACE_PAYMENT_PROVIDER', 'simulated');
    vi.stubEnv('MARKETPLACE_ALLOW_SIMULATED_PAYMENTS', 'true');
    const response = await handler(makeRequest());
    expect(response.status).toBe(200);
    const query = mocks.poolQuery.mock.calls[0][0] as string;
    expect(query).toContain('mp.test_batch_id = $2');
    expect(query).toContain('o.test_batch_id = $2');
    expect(query).toContain('CASE WHEN mp.is_test_data IS TRUE THEN TRUE ELSE mp.marketplace_visible END AS marketplace_visible');
    expect(mocks.poolQuery.mock.calls[0][1]).toEqual([true, 'marketplace-payment-simulation']);
    expect(query).not.toContain('SELECT mp.is_test_data');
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


describe('marketplace products API: governed attribute definitions', () => {
  it('returns only active system attributes assigned to the selected category and subcategory', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'admin-id',
      role: 'super_admin',
      is_active: true,
    });
    mocks.poolQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ attribute_key: 'brand', label: 'Brand', data_type: 'text', is_required: true }],
    });

    const response = await handler(makeRequest(
      '?scope=attributes&category=pharmaceuticals&subcategory_id=123e4567-e89b-42d3-a456-426614174000',
    ));
    const payload = await response.json();
    const query = mocks.poolQuery.mock.calls[0][0] as string;

    expect(response.status).toBe(200);
    expect(payload.attributes).toEqual([
      expect.objectContaining({ attribute_key: 'brand', data_type: 'text' }),
    ]);
    expect(query).toContain('public.marketplace_attribute_rules');
    expect(query).toContain("d.scope = 'system'");
    expect(query).toContain('r.is_active IS TRUE');
    expect(query).toContain('r.is_variant_defining');
    expect(query).toContain('d.is_active IS TRUE');
    expect(mocks.poolQuery.mock.calls[0][1]).toEqual([
      'pharmaceuticals',
      '123e4567-e89b-42d3-a456-426614174000',
    ]);
  });

  it('requires super-admin access to read attribute definitions', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: 'store-admin-id',
      role: 'store_admin',
      is_active: true,
    });

    const response = await handler(makeRequest(
      '?scope=attributes&category=pharmaceuticals&subcategory_id=123e4567-e89b-42d3-a456-426614174000',
    ));

    expect(response.status).toBe(403);
    expect(mocks.poolQuery).not.toHaveBeenCalled();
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
  it('validates verified-only values while leaving publication to the verification audit', () => {
    expect(isValidSystemAttributeValue({
      data_type: 'text',
      validation: { verifiedOnly: true, maxLength: 120 },
    }, 'unverified supplier text')).toBe(true);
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

  it('enforces integer, range, unit, and multi-select constraints from definitions', () => {
    expect(isValidSystemAttributeValue({
      data_type: 'number',
      validation: { integer: true, minimum: 0, maximum: 120 },
    }, 18)).toBe(true);
    expect(isValidSystemAttributeValue({
      data_type: 'number',
      validation: { integer: true, minimum: 0, maximum: 120 },
    }, 18.5)).toBe(false);
    expect(isValidSystemAttributeValue({
      data_type: 'measurement',
      validation: { allowUnits: ['ml', 'g'] },
    }, '400 ml')).toBe(true);
    expect(isValidSystemAttributeValue({
      data_type: 'measurement',
      validation: { allowUnits: ['ml', 'g'] },
    }, '400 pieces')).toBe(false);
    expect(isValidSystemAttributeValue({
      data_type: 'measurement',
      validation: { allowUnits: ['tablets', 'capsules', 'packs'] },
    }, '20 tablets')).toBe(true);
    expect(isValidSystemAttributeValue({
      data_type: 'measurement',
      validation: { allowUnits: ['tablets', 'capsules', 'packs'] },
    }, '20 bananas')).toBe(false);
    expect(isValidSystemAttributeValue({
      data_type: 'multi_select',
      validation: { values: ['dry', 'oily'] },
    }, ['dry', 'oily'])).toBe(true);
    expect(isValidSystemAttributeValue({
      data_type: 'multi_select',
      validation: { values: ['dry', 'oily'] },
    }, ['dry', 'unknown'])).toBe(false);
  });

  it('rejects empty and duplicate multi-select values', () => {
    const definition = { data_type: 'multi_select', validation: {} };
    expect(isValidSystemAttributeValue(definition, [])).toBe(true);
    expect(isValidSystemAttributeValue(definition, ['dry', 'dry'])).toBe(false);
    expect(isValidSystemAttributeValue(definition, [''])).toBe(false);
  });
});

describe('marketplace products API: verified attribute audit', () => {
  it('records the current parent value, verifier identity and evidence in an append-only decision', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: '123e4567-e89b-42d3-a456-426614174111',
      email: 'reviewer@example.test',
      role: 'super_admin',
      is_active: true,
    });
    const query = vi.fn(async (sql: string, _params?: unknown[]) => {
      if (sql === 'BEGIN' || sql === 'COMMIT') return { rowCount: 0, rows: [] };
      if (sql.includes('SELECT marketplace_category_id')) {
        return { rowCount: 1, rows: [{ marketplace_category_id: 'category-id', marketplace_subcategory_id: 'subcategory-id' }] };
      }
      if (sql.includes('SELECT d.id, d.validation')) {
        return { rowCount: 1, rows: [{ id: '123e4567-e89b-42d3-a456-426614174222', validation: { verifiedOnly: true }, validation_override: {}, is_variant_defining: false }] };
      }
      if (sql.includes('SELECT value FROM public.marketplace_product_attribute_values')) {
        return { rowCount: 1, rows: [{ value: 'Registration-123' }] };
      }
      if (sql.includes('INSERT INTO public.marketplace_attribute_verification_events')) {
        return { rowCount: 1, rows: [{ decision: 'verified', verifier_id: '123e4567-e89b-42d3-a456-426614174111', verifier_email: 'reviewer@example.test', created_at: '2026-12-11T12:00:00.000Z', evidence_reference: 'https://evidence.example.test/registration', value_snapshot: 'Registration-123' }] };
      }
      throw new Error('Unexpected verification query: ' + sql);
    });
    mocks.connect.mockResolvedValue({ query, release: vi.fn() });

    const response = await handler(new Request(
      'https://example.test/.netlify/functions/marketplace-products',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-token' },
        body: JSON.stringify({
          action: 'verify-attribute',
          product_id: productId,
          attribute_key: 'regulatory_registration',
          decision: 'verified',
          evidence_reference: 'https://evidence.example.test/registration',
          notes: 'Checked against supplied regulatory evidence',
        }),
      },
    ));
    const payload = await response.json();
    const insert = query.mock.calls.find(([sql]) => sql.includes('INSERT INTO public.marketplace_attribute_verification_events'));

    expect(response.status).toBe(200);
    expect(payload.verification).toMatchObject({
      decision: 'verified',
      verifier_id: '123e4567-e89b-42d3-a456-426614174111',
      verifier_email: 'reviewer@example.test',
      value_snapshot: 'Registration-123',
    });
    expect(insert?.[1]?.[4]).toBe('"Registration-123"');
    expect(insert?.[1]?.[8]).toBe('https://evidence.example.test/registration');
    expect(query).toHaveBeenCalledWith('COMMIT');
  });
});
