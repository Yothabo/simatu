import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  query: vi.fn(),
  connect: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: mocks.query, connect: mocks.connect };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import handler from '../../netlify/functions/products.mjs';

function makeRequest(method: string, body?: unknown) {
  const hasBody = body !== undefined && !['GET', 'HEAD'].includes(method.toUpperCase());
  return new Request('https://example.test/.netlify/functions/products', {
    method,
    headers: hasBody ? { 'content-type': 'application/json' } : undefined,
    body: hasBody ? JSON.stringify(body) : undefined,
  });
}

async function readResponse(response: Response) {
  return { status: response.status, body: await response.json() };
}

describe('legacy provider product API retirement', () => {
  it.each(['GET', 'POST', 'PATCH', 'DELETE'])(
    'returns HTTP 410 for %s requests',
    async (method) => {
      const result = await readResponse(
        await handler(makeRequest(method, { id: '123e4567-e89b-42d3-a456-426614174000' })),
      );

      expect(result.status).toBe(410);
      expect(result.body.error).toContain('provider storefront product catalogue is retired');
      expect(result.body.error).toContain('Simatu Marketplace');
      expect(mocks.requireAdmin).not.toHaveBeenCalled();
      expect(mocks.query).not.toHaveBeenCalled();
      expect(mocks.connect).not.toHaveBeenCalled();
    },
  );

  it('rejects unsupported methods', async () => {
    const result = await readResponse(await handler(makeRequest('PUT')));

    expect(result.status).toBe(405);
    expect(result.body).toEqual({ error: 'Method not allowed.' });
  });

  it('does not cache retirement responses', async () => {
    const response = await handler(makeRequest('GET'));

    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});
