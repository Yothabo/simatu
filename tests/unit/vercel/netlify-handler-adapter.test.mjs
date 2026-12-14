import { describe, expect, it, vi } from 'vitest';
import { withVercelRequest } from '../../../vercel/_shared/netlify-handler-adapter.mjs';

function createNodeResponse() {
  return {
    headers: {},
    statusCode: 200,
    body: undefined,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    end(value) { this.body = value; },
    destroy(error) { this.error = error; },
    get headersSent() { return false; },
  };
}

describe('Vercel Web Request adapter', () => {
  it('translates an incoming request and writes the handler response', async () => {
    const handler = vi.fn(async (request) => {
      expect(request).toBeInstanceOf(Request);
      expect(request.url).toBe('https://simatu.example/api/marketplace-products?category=health');
      expect(request.headers.get('authorization')).toBe('Bearer test-session');
      return Response.json({ ok: true }, {
        status: 202,
        headers: { 'cache-control': 'no-store' },
      });
    });
    const response = createNodeResponse();

    await withVercelRequest(handler)({
      method: 'GET',
      url: '/api/marketplace-products?category=health',
      headers: {
        host: 'simatu.example',
        'x-forwarded-proto': 'https',
        authorization: 'Bearer test-session',
      },
    }, response);

    expect(handler).toHaveBeenCalledOnce();
    expect(response.statusCode).toBe(202);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(response.body.toString())).toEqual({ ok: true });
  });

  it('forwards Vercel-parsed JSON bodies to existing Web Request handlers', async () => {
    const handler = vi.fn(async (request) => {
      expect(request.method).toBe('POST');
      expect(await request.json()).toEqual({ productId: 'product-1' });
      return new Response(null, { status: 204 });
    });
    const response = createNodeResponse();

    await withVercelRequest(handler)({
      method: 'POST',
      url: '/api/marketplace-orders',
      headers: {
        host: 'simatu.example',
        'x-forwarded-proto': 'https',
        'content-type': 'application/json',
      },
      body: { productId: 'product-1' },
    }, response);

    expect(handler).toHaveBeenCalledOnce();
    expect(response.statusCode).toBe(204);
    expect(response.body).toBeUndefined();
  });
});
