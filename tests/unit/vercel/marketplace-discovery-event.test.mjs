import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('pg', () => ({ Pool: vi.fn() }));
import { Pool } from 'pg';
import {
  consumeDiscoveryEventRateLimit,
  createDiscoveryEventRateLimitKey,
  createVisitorKey,
  getClientIp,
} from '../../../server/functions/marketplace-discovery-event.mjs';
import discoveryEventHandler from '../../../server/functions/marketplace-discovery-event.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const handlerSource = readFileSync(resolve(root, 'server/functions/marketplace-discovery-event.mjs'), 'utf8');
const limiterSql = readFileSync(resolve(root, 'supabase/operations/marketplace-discovery-event-rate-limit.sql'), 'utf8');

const originalSecret = process.env.DISCOVERY_EVENT_HMAC_SECRET;
const originalRuntimeUrl = process.env.SUPABASE_DB_RUNTIME_URL;
let databaseQuery = vi.fn();
afterEach(() => {
  if (originalSecret === undefined) delete process.env.DISCOVERY_EVENT_HMAC_SECRET;
  else process.env.DISCOVERY_EVENT_HMAC_SECRET = originalSecret;
  if (originalRuntimeUrl === undefined) delete process.env.SUPABASE_DB_RUNTIME_URL;
  else process.env.SUPABASE_DB_RUNTIME_URL = originalRuntimeUrl;
});

describe('Vercel discovery event client identity', () => {
  it('prefers the trusted x-real-ip proxy header', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: {
        'x-real-ip': '203.0.113.12',
        'x-forwarded-for': '198.51.100.7, 203.0.113.99',
      },
    });
    expect(getClientIp(request)).toBe('203.0.113.12');
  });

  it('uses the right-most valid forwarded address when x-real-ip is absent', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'x-forwarded-for': '198.51.100.7, 203.0.113.99' },
    });
    expect(getClientIp(request)).toBe('203.0.113.99');
  });

  it('does not trust malformed client address headers', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'x-real-ip': 'not-an-ip', 'x-forwarded-for': 'also-invalid' },
    });
    expect(getClientIp(request)).toBe('');
    expect(createVisitorKey(request)).toBeNull();
  });

  it('creates a daily pseudonymous visitor fingerprint from Vercel request headers', () => {
    process.env.DISCOVERY_EVENT_HMAC_SECRET = 'test-hmac-secret';
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: {
        'x-real-ip': '203.0.113.12',
        'user-agent': 'Simatu test browser',
      },
    });
    expect(createVisitorKey(request)).toMatch(/^[a-f0-9]{64}$/);
  });
});


describe('Vercel discovery event rate limiting', () => {
  const fixedDate = new Date('2026-12-16T10:15:30.000Z');

  it('creates a purpose-separated daily HMAC fingerprint without exposing the client IP', () => {
    process.env.DISCOVERY_EVENT_HMAC_SECRET = 'test-hmac-secret';
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: {
        'x-real-ip': '203.0.113.12',
        'user-agent': 'Simatu test browser',
      },
    });
    const key = createDiscoveryEventRateLimitKey(request, fixedDate);
    expect(key).toMatch(/^[a-f0-9]{64}$/);
    expect(key).not.toContain('203.0.113.12');
    expect(key).not.toBe(createVisitorKey(request, fixedDate));
    expect(createDiscoveryEventRateLimitKey(request, new Date('2026-12-17T00:00:00.000Z'))).not.toBe(key);
  });

  it('groups requests by trusted IP rather than user-agent', () => {
    process.env.DISCOVERY_EVENT_HMAC_SECRET = 'test-hmac-secret';
    const first = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'x-real-ip': '203.0.113.12', 'user-agent': 'Browser A' },
    });
    const second = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'x-real-ip': '203.0.113.12', 'user-agent': 'Browser B' },
    });
    expect(createDiscoveryEventRateLimitKey(first, fixedDate))
      .toBe(createDiscoveryEventRateLimitKey(second, fixedDate));
  });

  it('does not create a rate-limit key without a trusted IP or server secret', () => {
    process.env.DISCOVERY_EVENT_HMAC_SECRET = 'test-hmac-secret';
    const noIp = new Request('https://simatu.example/api/marketplace-discovery-event');
    expect(createDiscoveryEventRateLimitKey(noIp, fixedDate)).toBeNull();
    delete process.env.DISCOVERY_EVENT_HMAC_SECRET;
    delete process.env.SUPABASE_DB_RUNTIME_URL;
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'x-real-ip': '203.0.113.12' },
    });
    expect(createDiscoveryEventRateLimitKey(request, fixedDate)).toBeNull();
  });

  it('calls the atomic database limiter and normalizes its decision', async () => {
    const query = vi.fn().mockResolvedValue({
      rows: [{ allowed: false, remaining: 0, reset_at: '2026-12-16T10:16:00.000Z' }],
    });
    const result = await consumeDiscoveryEventRateLimit(query, 'a'.repeat(64));
    expect(query).toHaveBeenCalledWith(
      'SELECT allowed, remaining, reset_at FROM private.consume_marketplace_discovery_event_rate_limit($1)',
      ['a'.repeat(64)],
    );
    expect(result).toEqual({
      allowed: false,
      remaining: 0,
      resetAt: new Date('2026-12-16T10:16:00.000Z'),
    });
  });

  it('fails closed when the database limiter returns an invalid result', async () => {
    await expect(consumeDiscoveryEventRateLimit(async () => ({ rows: [] }), 'a'.repeat(64)))
      .rejects.toThrow('Discovery event rate-limit function returned an invalid result.');
  });

  it('rejects malformed database reset timestamps and remaining counts', async () => {
    await expect(consumeDiscoveryEventRateLimit(async () => ({
      rows: [{ allowed: true, remaining: 59, reset_at: 'not-a-date' }],
    }), 'a'.repeat(64))).rejects.toThrow('Discovery event rate-limit function returned an invalid result.');
    await expect(consumeDiscoveryEventRateLimit(async () => ({
      rows: [{ allowed: true, remaining: 'many', reset_at: '2026-12-16T10:16:00.000Z' }],
    }), 'a'.repeat(64))).rejects.toThrow('Discovery event rate-limit function returned an invalid result.');
  });
});


describe('Vercel discovery event rate-limit integration contract', () => {
  it('enforces the shared database limit before parsing or writing event payloads', () => {
    expect(handlerSource.indexOf('consumeDiscoveryEventRateLimit(pool.query.bind(pool)'))
      .toBeLessThan(handlerSource.indexOf('request.json()'));
    expect(handlerSource).toContain("},429,'',{ 'Retry-After'");
    expect(handlerSource).toContain('protection is temporarily unavailable.');
    expect(handlerSource).toContain('createDiscoveryEventRateLimitKey(request)');
  });

  it('defines an atomic 60-per-minute database counter with private access', () => {
    expect(limiterSql).toContain('private.marketplace_discovery_event_rate_limits');
    expect(limiterSql).toContain('private.consume_marketplace_discovery_event_rate_limit');
    expect(limiterSql).toMatch(/where current_bucket\.request_count < 60/i);
    expect(limiterSql).toContain("date_trunc('minute', v_now)");
    expect(limiterSql).toContain('enable row level security');
    expect(limiterSql).toContain('security invoker');
    expect(limiterSql).toContain('revoke all on schema private');
    expect(limiterSql).not.toContain('security definer');
    expect(limiterSql).toContain('from public, anon, authenticated, service_role');
    expect(limiterSql).toContain('to postgres');
    expect(limiterSql).not.toMatch(/203\.0\.113\.12|x-forwarded-for/i);
  });
});


describe('Vercel discovery event HTTP rate-limit enforcement', () => {
  beforeEach(() => {
    process.env.DISCOVERY_EVENT_HMAC_SECRET = 'test-hmac-secret';
    process.env.SUPABASE_DB_RUNTIME_URL = 'postgresql://postgres:secret@db.example.test:6543/postgres';
    databaseQuery.mockReset();
    Pool.mockImplementation(() => ({ query: databaseQuery }));
  });

  it('returns 429 and Retry-After before parsing a request that exceeds the limit', async () => {
    databaseQuery.mockResolvedValue({
      rows: [{ allowed: false, remaining: 0, reset_at: new Date(Date.now() + 30000).toISOString() }],
    });
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      method: 'POST',
      headers: { 'x-real-ip': '203.0.113.12', 'user-agent': 'Simatu test browser' },
      body: 'not-json',
    });
    const response = await discoveryEventHandler(request);
    expect(response.status).toBe(429);
    expect(Number(response.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(response.headers.get('RateLimit-Limit')).toBe('60');
    expect(databaseQuery).toHaveBeenCalledTimes(1);
    expect(databaseQuery.mock.calls[0][0]).toContain('consume_marketplace_discovery_event_rate_limit');
  });

  it('returns 503 instead of accepting events when the database limiter is unavailable', async () => {
    databaseQuery.mockRejectedValue(new Error('database unavailable'));
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      method: 'POST',
      headers: { 'x-real-ip': '203.0.113.12', 'user-agent': 'Simatu test browser' },
      body: JSON.stringify({ event_type: 'impression', category_slug: 'beauty' }),
    });
    const response = await discoveryEventHandler(request);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: 'Discovery event protection is temporarily unavailable.',
    });
    expect(databaseQuery).toHaveBeenCalledTimes(1);
  });
});
