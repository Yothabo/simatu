import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { supabaseRestGet } from '../../netlify/functions/_shared/supabase-rest-read.mjs';

const previousEnv = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
};

beforeEach(() => {
  process.env.SUPABASE_URL = 'https://project-ref.supabase.co';
  delete process.env.VITE_SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'server-only-test-key';
  delete process.env.SUPABASE_SECRET_KEY;
});

afterEach(() => {
  for (const [key, value] of Object.entries(previousEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.unstubAllGlobals();
});

describe('supabaseRestGet', () => {
  it('uses the HTTPS Data API and server-side key headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ id: 'category-1' }]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    const rows = await supabaseRestGet('marketplace_categories', {
      select: 'id,name',
      is_active: 'eq.true',
    });

    expect(rows).toEqual([{ id: 'category-1' }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBeInstanceOf(URL);
    expect(url.origin).toBe('https://project-ref.supabase.co');
    expect(url.pathname).toBe('/rest/v1/marketplace_categories');
    expect(url.searchParams.get('select')).toBe('id,name');
    expect(url.searchParams.get('is_active')).toBe('eq.true');
    expect(options.headers.apikey).toBe('server-only-test-key');
    expect(options.headers.Authorization).toBe('Bearer server-only-test-key');
    expect(options.method).toBe('GET');
  });

  it('prefers the server service-role key and accepts the server secret-key fallback', async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_SECRET_KEY = 'server-secret-test-key';
    const fetchMock = vi.fn().mockResolvedValue(new Response('[]', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await supabaseRestGet('marketplace_categories');

    expect(fetchMock.mock.calls[0][1].headers.apikey).toBe('server-secret-test-key');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('rejects table names that could alter the REST path', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(supabaseRestGet('marketplace_categories;drop table')).rejects.toThrow(/Invalid Supabase REST table name/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires HTTPS for non-local Supabase URLs', async () => {
    process.env.SUPABASE_URL = 'http://project-ref.supabase.co';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(supabaseRestGet('marketplace_categories')).rejects.toThrow(/must use HTTPS/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns a clear error when server Data API configuration is missing', async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_SECRET_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(supabaseRestGet('marketplace_categories')).rejects.toThrow(/configuration is missing/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('propagates the HTTP status without leaking request credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 'PGRST205', message: 'table missing' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(supabaseRestGet('marketplace_categories')).rejects.toMatchObject({
      status: 404,
      message: expect.stringContaining('PGRST205'),
    });
  });
});
