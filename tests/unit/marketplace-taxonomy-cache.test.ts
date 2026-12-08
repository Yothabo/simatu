import { afterEach, describe, expect, it, vi } from 'vitest';

const response = (subcategories: unknown[], status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => ({ subcategories }),
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('marketplace taxonomy cache', () => {
  it('shares in-flight requests and serves fresh data without another API call', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response([{ id: '1', slug: 'clothing' }]));
    vi.stubGlobal('fetch', fetchMock);
    const { getMarketplaceTaxonomy } = await import('../../src/shared/api/marketplace-taxonomy-cache');

    const [first, second] = await Promise.all([getMarketplaceTaxonomy(), getMarketplaceTaxonomy()]);
    const third = await getMarketplaceTaxonomy();

    expect(first).toEqual(second);
    expect(third).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a transient failure once and serves bounded stale data if both attempts fail', async () => {
    vi.useFakeTimers();
    const cachedRows = [{ id: '1', slug: 'clothing' }];
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response(cachedRows))
      .mockRejectedValueOnce(new TypeError('network unavailable'))
      .mockRejectedValueOnce(new TypeError('network unavailable'));
    vi.stubGlobal('fetch', fetchMock);
    const { getMarketplaceTaxonomy } = await import('../../src/shared/api/marketplace-taxonomy-cache');

    await getMarketplaceTaxonomy();
    await vi.advanceTimersByTimeAsync(60_001);
    const staleRequest = getMarketplaceTaxonomy();
    await vi.advanceTimersByTimeAsync(200);
    const stale = await staleRequest;

    expect(stale.subcategories).toEqual(cachedRows);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('invalidates cached taxonomy on sign-in/sign-out/user changes and releases the auth subscription', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response([{ id: '1', slug: 'clothing' }]));
    vi.stubGlobal('fetch', fetchMock);
    let authCallback: ((event: string, session: unknown) => void) | null = null;
    const unsubscribe = vi.fn();
    const auth = {
      onAuthStateChange: vi.fn((callback: (event: string, session: unknown) => void) => {
        authCallback = callback;
        return { data: { subscription: { unsubscribe } } };
      }),
    };
    const { getMarketplaceTaxonomy, subscribeMarketplaceTaxonomyAuthChanges } = await import('../../src/shared/api/marketplace-taxonomy-cache');
    const cleanup = subscribeMarketplaceTaxonomyAuthChanges(auth);

    await getMarketplaceTaxonomy();
    authCallback?.('SIGNED_OUT', null);
    await getMarketplaceTaxonomy();
    cleanup();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(auth.onAuthStateChange).toHaveBeenCalledTimes(1);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('invalidates after taxonomy mutations without allowing an older request to repopulate the cache', async () => {
    let resolveFirst: ((value: ReturnType<typeof response>) => void) | undefined;
    const fetchMock = vi.fn()
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(response([{ id: '2', slug: 'streetwear' }]));
    vi.stubGlobal('fetch', fetchMock);
    const { getMarketplaceTaxonomy, invalidateMarketplaceTaxonomyCache } = await import('../../src/shared/api/marketplace-taxonomy-cache');

    const oldRequest = getMarketplaceTaxonomy();
    invalidateMarketplaceTaxonomyCache();
    const fresh = await getMarketplaceTaxonomy();
    resolveFirst?.(response([{ id: '1', slug: 'clothing' }]));
    await oldRequest;
    const cached = await getMarketplaceTaxonomy();

    expect(fresh.subcategories[0].slug).toBe('streetwear');
    expect(cached.subcategories[0].slug).toBe('streetwear');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
