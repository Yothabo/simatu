export type MarketplaceSubcategoryRecord = {
  id: string;
  slug: string;
  name: string;
  category_slug: string;
  category_name: string;
};

export type MarketplaceTaxonomy = { subcategories: MarketplaceSubcategoryRecord[] };

type CacheEntry = { value: MarketplaceTaxonomy; expiresAt: number; staleUntil: number };

const FRESH_TTL_MS = 60_000;
const STALE_IF_ERROR_MS = 5 * 60_000;
const RETRY_DELAY_MS = 200;

let cache: CacheEntry | null = null;
let inFlight: Promise<MarketplaceTaxonomy> | null = null;
let cacheGeneration = 0;

const isTransientError = (error: unknown) => {
  if (error instanceof TypeError) return true;
  const status = (error as { status?: number } | null)?.status;
  return status === 429 || (typeof status === 'number' && status >= 500);
};

const fetchMarketplaceTaxonomy = async (): Promise<MarketplaceTaxonomy> => {
  const response = await fetch('/api/marketplace-subcategories', {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Marketplace taxonomy unavailable.');
    Object.assign(error, { status: response.status });
    throw error;
  }
  if (!Array.isArray(data.subcategories)) throw new Error('Marketplace taxonomy response is invalid.');
  return { subcategories: data.subcategories as MarketplaceSubcategoryRecord[] };
};

export type MarketplaceTaxonomyAuthSource = {
  onAuthStateChange: (callback: (event: string, session: unknown) => void) => {
    data: { subscription: { unsubscribe: () => void } };
  };
};

export const subscribeMarketplaceTaxonomyAuthChanges = (auth: MarketplaceTaxonomyAuthSource) => {
  const { data: { subscription } } = auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
      invalidateMarketplaceTaxonomyCache();
    }
  });
  return () => subscription.unsubscribe();
};

export const invalidateMarketplaceTaxonomyCache = () => {
  cacheGeneration += 1;
  cache = null;
  inFlight = null;
};

export const getMarketplaceTaxonomy = async (): Promise<MarketplaceTaxonomy> => {
  const now = Date.now();
  if (cache && cache.expiresAt > now) return cache.value;
  if (inFlight) return inFlight;

  const generation = cacheGeneration;
  const request = (async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const value = await fetchMarketplaceTaxonomy();
        if (generation === cacheGeneration) {
          const storedAt = Date.now();
          cache = {
            value,
            expiresAt: storedAt + FRESH_TTL_MS,
            staleUntil: storedAt + STALE_IF_ERROR_MS,
          };
        }
        return value;
      } catch (error) {
        lastError = error;
        if (attempt === 0 && isTransientError(error)) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
          continue;
        }
        break;
      }
    }

    if (cache && cache.staleUntil > Date.now()) return cache.value;
    throw lastError instanceof Error ? lastError : new Error('Marketplace taxonomy unavailable.');
  })();

  inFlight = request;
  try {
    return await request;
  } finally {
    if (inFlight === request) inFlight = null;
  }
};
