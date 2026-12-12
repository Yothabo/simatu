import { afterEach, describe, expect, it, vi } from 'vitest';

const response = (products: unknown[], status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => ({ products }),
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('shared marketplace product cache', () => {
  it('deduplicates concurrent catalogue requests and reuses the fresh response', async () => {
    const rows = [{ id: 'product-1', name: 'Test product', price: 10 }];
    const fetchMock = vi.fn().mockResolvedValue(response(rows));
    vi.stubGlobal('fetch', fetchMock);
    const { getMarketplaceProducts } = await import('../../src/shared/marketplace/marketplaceProducts');

    const [first, second] = await Promise.all([getMarketplaceProducts(), getMarketplaceProducts()]);
    const third = await getMarketplaceProducts();

    expect(first).toEqual(rows);
    expect(second).toBe(first);
    expect(third).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('hydrates product detail from the already-loaded catalogue without waiting for another request', async () => {
    const rows = [{
      id: 'product-1',
      name: 'Test product',
      price: 10,
      is_active: true,
      marketplace_visible: true,
      variants: [{ id: 'variant-1', price: 10 }],
      attributes: [{ attribute_key: 'brand', value: 'Simatu' }],
    }];
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response(rows))
      .mockResolvedValueOnce(response(rows));
    vi.stubGlobal('fetch', fetchMock);
    const { getMarketplaceProducts, getMarketplaceProduct } = await import('../../src/shared/marketplace/marketplaceProducts');

    await getMarketplaceProducts();
    const detail = await getMarketplaceProduct('product-1');

    expect(detail).toEqual(rows[0]);
    expect(detail?.variants).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not cache failed catalogue responses', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response([], 503))
      .mockResolvedValueOnce(response([{ id: 'product-2', name: 'Recovered', price: 20 }]));
    vi.stubGlobal('fetch', fetchMock);
    const { getMarketplaceProducts } = await import('../../src/shared/marketplace/marketplaceProducts');

    await expect(getMarketplaceProducts()).rejects.toThrow('Marketplace catalogue unavailable.');
    await expect(getMarketplaceProducts()).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
