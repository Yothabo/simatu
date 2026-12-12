export type MarketplaceProductAttribute = {
  label?: string;
  attribute_key?: string;
  data_type?: string;
  unit?: string | null;
  value: unknown;
  validation?: Record<string, unknown>;
};

export type MarketplaceProductRecord = {
  id: string;
  name: string;
  price: number | string;
  image_url?: string | null;
  is_active?: boolean;
  marketplace_visible?: boolean;
  variants?: Array<{ id: string; name?: string; price: number | string; attributes?: MarketplaceProductAttribute[]; [key: string]: unknown }>;
  attributes?: MarketplaceProductAttribute[];
  [key: string]: unknown;
};

type CatalogueResponse = { products: MarketplaceProductRecord[] };
type CacheEntry = { products: MarketplaceProductRecord[]; expiresAt: number };

const CACHE_TTL_MS = 30_000;
const catalogueCache = new Map<string, CacheEntry>();
const requests = new Map<string, Promise<MarketplaceProductRecord[]>>();

function requestKey(url: string) {
  const parsed = new URL(url, 'https://simatu.local');
  return parsed.pathname + parsed.search;
}

function requestProducts(url: string): Promise<MarketplaceProductRecord[]> {
  const key = requestKey(url);
  const pending = requests.get(key);
  if (pending) return pending;

  const request = fetch(url, { headers: { Accept: 'application/json' } })
    .then(async (response) => {
      const data = await response.json() as CatalogueResponse & { error?: string };
      if (!response.ok || !Array.isArray(data.products)) {
        throw new Error(data.error || 'Marketplace catalogue unavailable.');
      }
      const products = data.products;
      catalogueCache.set(key, { products, expiresAt: Date.now() + CACHE_TTL_MS });
      return products;
    })
    .finally(() => requests.delete(key));

  requests.set(key, request);
  return request;
}

/** Shared public catalogue request with in-flight deduplication and short-lived memory caching. */
export function getMarketplaceProducts(url = '/api/marketplace-products'): Promise<MarketplaceProductRecord[]> {
  const key = requestKey(url);
  const cached = catalogueCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.products);
  if (cached) {
    void requestProducts(url).catch(() => undefined);
    return Promise.resolve(cached.products);
  }
  return requestProducts(url);
}

/** Reuse the already-loaded full catalogue for instant detail hydration; fetch by ID on direct entry. */
export async function getMarketplaceProduct(productId: string): Promise<MarketplaceProductRecord | null> {
  const cachedEntry = [...catalogueCache.values()]
    .find((entry) => entry.products.some((product) => product.id === productId));

  if (cachedEntry) {
    if (cachedEntry.expiresAt <= Date.now()) {
      void requestProducts('/api/marketplace-products').catch(() => undefined);
    }
    return cachedEntry.products.find((product) => product.id === productId) || null;
  }

  const detailUrl = '/api/marketplace-products?id=' + encodeURIComponent(productId);
  const products = await requestProducts(detailUrl);
  return products.find((product) => product.id === productId) || null;
}

/** Call after a successful public product mutation so stale catalogue data is never reused. */
export function invalidateMarketplaceProductCache(productId?: string) {
  if (!productId) {
    catalogueCache.clear();
    return;
  }
  for (const [key, entry] of catalogueCache) {
    const filtered = entry.products.filter((product) => product.id !== productId);
    if (filtered.length !== entry.products.length) catalogueCache.set(key, { ...entry, products: filtered });
  }
}
