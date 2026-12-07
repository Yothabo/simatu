import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (typeof sessionStorage !== 'undefined') sessionStorage.clear();
  vi.resetModules();
});

describe('discovery impression client', () => {
  it('batches impressions and suppresses repeated tile events for the active day', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const { trackDiscoveryImpressions } = await import('../../src/systems/homepage/discover/discovery-event-client');

    trackDiscoveryImpressions([
      { category_slug: 'fashion', subcategory_slug: '' },
      { category_slug: 'fashion', subcategory_slug: 'clothing' },
    ]);
    trackDiscoveryImpressions([
      { category_slug: 'fashion', subcategory_slug: 'clothing' },
      { category_slug: 'home-living', subcategory_slug: '' },
    ]);

    await vi.advanceTimersByTimeAsync(500);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(payload.events).toEqual([
      { event_type: 'impression', category_slug: 'fashion', subcategory_slug: '' },
      { event_type: 'impression', category_slug: 'fashion', subcategory_slug: 'clothing' },
      { event_type: 'impression', category_slug: 'home-living', subcategory_slug: '' },
    ]);
  });

  it('persists daily impression dedupe across a component module reload in the same tab', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const firstClient = await import('../../src/systems/homepage/discover/discovery-event-client');
    firstClient.trackDiscoveryImpressions([{ category_slug: 'fashion', subcategory_slug: '' }]);
    await vi.advanceTimersByTimeAsync(500);

    vi.resetModules();
    const secondClient = await import('../../src/systems/homepage/discover/discovery-event-client');
    secondClient.trackDiscoveryImpressions([{ category_slug: 'fashion', subcategory_slug: '' }]);
    await vi.advanceTimersByTimeAsync(500);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a failed impression batch once and then releases the queue', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('temporary network failure'))
      .mockResolvedValueOnce({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const { trackDiscoveryImpressions } = await import('../../src/systems/homepage/discover/discovery-event-client');

    trackDiscoveryImpressions([{ category_slug: 'fashion', subcategory_slug: '' }]);
    await vi.advanceTimersByTimeAsync(500);
    await vi.advanceTimersByTimeAsync(400);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
