import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: vi.fn() };
    }
  },
}));

import { createVisitorKey, getClientIp } from '../../server/functions/marketplace-discovery-event.mjs';

describe('server-derived discovery visitor identity', () => {
  afterEach(() => vi.useRealTimers());

  beforeEach(() => {
    vi.stubEnv('DISCOVERY_EVENT_HMAC_SECRET', 'test-discovery-secret');
    vi.stubEnv('SUPABASE_DB_RUNTIME_URL', 'postgres://test');
  });

  it('prefers Vercel x-real-ip over forwarded client-supplied values', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: {
        'x-real-ip': '203.0.113.10',
        'x-forwarded-for': '198.51.100.22, 203.0.113.99',
      },
    });
    expect(getClientIp(request)).toBe('203.0.113.10');
  });

  it('uses the right-most valid forwarded IP when x-real-ip is unavailable', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'x-forwarded-for': '198.51.100.22, invalid, 203.0.113.11' },
    });
    expect(getClientIp(request)).toBe('203.0.113.11');
  });

  it('is stable for the same client IP and user agent', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Simatu test browser' },
    });
    const trustedRequest = new Request(request.url, { headers: { 'user-agent': 'Simatu test browser', 'x-real-ip': '203.0.113.10' } });

    expect(createVisitorKey(trustedRequest)).toBe(createVisitorKey(trustedRequest));
  });

  it('changes when the trusted client IP or user agent changes', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Simatu test browser' },
    });
    const differentAgent = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Different browser' },
    });

    const baseline = createVisitorKey(new Request(request.url, { headers: { 'user-agent': 'Simatu test browser', 'x-real-ip': '203.0.113.10' } }));
    expect(createVisitorKey(new Request(request.url, { headers: { 'user-agent': 'Simatu test browser', 'x-real-ip': '203.0.113.11' } }))).not.toBe(baseline);
    expect(createVisitorKey(new Request(differentAgent.url, { headers: { 'user-agent': 'Different browser', 'x-real-ip': '203.0.113.10' } }))).not.toBe(baseline);
  });

  it('rotates the pseudonymous visitor fingerprint each UTC day', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Simatu test browser' },
    });
    const trustedRequest = new Request(request.url, { headers: { 'user-agent': 'Simatu test browser', 'x-real-ip': '203.0.113.10' } });
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T12:00:00.000Z'));
    const firstDay = createVisitorKey(trustedRequest);
    vi.setSystemTime(new Date('2026-12-05T12:00:00.000Z'));
    const secondDay = createVisitorKey(trustedRequest);
    expect(secondDay).not.toBe(firstDay);
  });

  it('rejects missing or invalid trusted proxy IP headers', () => {
    const missing = new Request('https://simatu.example/api/marketplace-discovery-event');
    const invalid = new Request(missing.url, { headers: { 'x-real-ip': 'not-an-ip', 'x-forwarded-for': 'also-invalid' } });
    expect(createVisitorKey(missing)).toBeNull();
    expect(createVisitorKey(invalid)).toBeNull();
  });

  it('does not depend on a caller-supplied session key', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Simatu test browser' },
    });
    const trustedRequest = new Request(request.url, { headers: { 'user-agent': 'Simatu test browser', 'x-real-ip': '203.0.113.10' } });
    const key = createVisitorKey(trustedRequest);
    const forgedKey = 'attacker-created-session-00000001';

    expect(key).not.toBe(forgedKey);
    expect(key).toMatch(/^[a-f0-9]{64}$/);
  });
});
