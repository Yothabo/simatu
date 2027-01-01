import { describe, expect, it, vi } from 'vitest';
import {
  fetchDiscoveryProviders,
  fetchDiscoverySummary,
  ServiceDiscoveryApiError,
} from '../../src/workspaces/client/discovery/api/discovery.api';

describe('client service discovery API', () => {
  it('starts an aggregate summary with a POST body and no URL query parameters', async () => {
    const response = {
      discoveryToken: 'signed-token',
      expiresInSeconds: 600,
      search: {
        categorySlug: 'home-property',
        subcategorySlug: 'plumbing',
        preferredRadiusKm: 20,
        locationProvided: true,
        appointmentMode: 'client_location',
      },
      market: {
        eligibleSpecialists: 4,
        eligibleServices: 6,
        quoteRequiredServices: 2,
        missingPriceServices: 0,
        providersWithPublishedSchedules: 3,
        appointmentModes: [{ mode: 'client_location', providerCount: 4 }],
        servicePriceRanges: [],
        travelFeeRanges: [],
        travelFees: { quoteRequired: 2, noTravelFee: 1, notSpecified: 3 },
        availabilityLabel: 'Published schedule indicator only.',
      },
    };
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(response), { status: 200 }));
    await expect(fetchDiscoverySummary({
      categorySlug: 'home-property',
      subcategorySlug: 'plumbing',
      latitude: -26.2,
      longitude: 28.05,
      radiusKm: 20,
      mode: 'client_location',
    }, fetcher)).resolves.toEqual(response);

    expect(fetcher).toHaveBeenCalledWith('/api/discovery-summary', expect.objectContaining({
      method: 'POST',
      cache: 'no-store',
      headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        categorySlug: 'home-property',
        subcategorySlug: 'plumbing',
        latitude: -26.2,
        longitude: 28.05,
        radiusKm: 20,
        mode: 'client_location',
      }),
    }));
  });

  it('loads provider identities separately using the signed discovery token', async () => {
    const response = {
      page: 2,
      pageSize: 10,
      totalProviders: 12,
      hasMore: false,
      sortMode: 'alphabetical_unranked',
      providers: [],
    };
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(response), { status: 200 }));
    await expect(fetchDiscoveryProviders({ token: 'signed-token', page: 2, pageSize: 10 }, fetcher)).resolves.toEqual(response);
    expect(fetcher).toHaveBeenCalledWith('/api/discovery-providers', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ token: 'signed-token', page: 2, pageSize: 10 }),
    }));
  });

  it('uses the server error message and preserves its HTTP status', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: 'This discovery session has expired. Search again to refresh the results.',
    }), { status: 410 }));
    await expect(fetchDiscoveryProviders({ token: 'expired' }, fetcher)).rejects.toMatchObject({
      name: 'ServiceDiscoveryApiError',
      status: 410,
      message: 'This discovery session has expired. Search again to refresh the results.',
    });
  });

  it('maps network failures to a safe discovery error', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('socket details'));
    await expect(fetchDiscoverySummary({
      categorySlug: 'home-property',
      subcategorySlug: 'plumbing',
    }, fetcher)).rejects.toBeInstanceOf(ServiceDiscoveryApiError);
    await expect(fetchDiscoverySummary({
      categorySlug: 'home-property',
      subcategorySlug: 'plumbing',
    }, fetcher)).rejects.toMatchObject({ status: 0 });
  });

  it('rejects an invalid successful response payload', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('null', { status: 200 }));
    await expect(fetchDiscoverySummary({
      categorySlug: 'home-property',
      subcategorySlug: 'plumbing',
    }, fetcher)).rejects.toMatchObject({ status: 200 });
  });
});
