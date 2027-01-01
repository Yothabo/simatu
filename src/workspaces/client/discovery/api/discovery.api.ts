import type {
  ClientDiscoveryInput,
  DiscoveryProvidersPageInput,
  DiscoveryProvidersResponse,
  DiscoverySummaryResponse,
} from './discovery.types';

export class ServiceDiscoveryApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ServiceDiscoveryApiError';
    this.status = status;
  }
}

type DiscoveryFetch = typeof fetch;

async function postDiscoveryJson<T>(
  endpoint: string,
  body: unknown,
  fetcher: DiscoveryFetch,
): Promise<T> {
  let response: Response;
  try {
    response = await fetcher(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new ServiceDiscoveryApiError('Discovery is temporarily unavailable. Check your connection and try again.', 0);
  }

  const payload = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (!response.ok) {
    const message = typeof payload?.error === 'string'
      ? payload.error
      : 'Discovery is temporarily unavailable. Please try again.';
    throw new ServiceDiscoveryApiError(message, response.status);
  }
  if (!payload || typeof payload !== 'object') {
    throw new ServiceDiscoveryApiError('Discovery returned an invalid response. Please try again.', response.status);
  }
  return payload as T;
}

/** Starts an aggregate-only discovery session. Provider identities are fetched separately. */
export function fetchDiscoverySummary(
  input: ClientDiscoveryInput,
  fetcher: DiscoveryFetch = fetch,
): Promise<DiscoverySummaryResponse> {
  return postDiscoveryJson<DiscoverySummaryResponse>('/api/discovery-summary', input, fetcher);
}

/** Fetches identified provider cards using the short-lived token from the summary response. */
export function fetchDiscoveryProviders(
  input: DiscoveryProvidersPageInput,
  fetcher: DiscoveryFetch = fetch,
): Promise<DiscoveryProvidersResponse> {
  return postDiscoveryJson<DiscoveryProvidersResponse>('/api/discovery-providers', {
    token: input.token,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  }, fetcher);
}
