import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: vi.fn() };
    }
  },
}));

import { config as discoveryConfig, createVisitorKey } from '../../netlify/functions/marketplace-discovery-event.mjs';

describe('server-derived discovery visitor identity', () => {
  afterEach(() => vi.useRealTimers());

  beforeEach(() => {
    vi.stubEnv('DISCOVERY_EVENT_HMAC_SECRET', 'test-discovery-secret');
    vi.stubEnv('SUPABASE_DB_URL', 'postgres://test');
  });

  it('binds its IP rate limit to the public API path', () => {
    expect(discoveryConfig.path).toBe('/api/marketplace-discovery-event');
    expect(discoveryConfig.rateLimit).toMatchObject({ aggregateBy: 'ip', windowSize: 60, windowLimit: 60 });
  });

  it('is stable for the same client IP and user agent', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Simatu test browser' },
    });
    const context = { ip: '203.0.113.10' };

    expect(createVisitorKey(request, context)).toBe(createVisitorKey(request, context));
  });

  it('changes when the trusted client IP or user agent changes', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Simatu test browser' },
    });
    const differentAgent = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Different browser' },
    });

    const baseline = createVisitorKey(request, { ip: '203.0.113.10' });
    expect(createVisitorKey(request, { ip: '203.0.113.11' })).not.toBe(baseline);
    expect(createVisitorKey(differentAgent, { ip: '203.0.113.10' })).not.toBe(baseline);
  });

  it('rotates the pseudonymous visitor fingerprint each UTC day', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Simatu test browser' },
    });
    const context = { ip: '203.0.113.10' };
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T12:00:00.000Z'));
    const firstDay = createVisitorKey(request, context);
    vi.setSystemTime(new Date('2026-12-05T12:00:00.000Z'));
    const secondDay = createVisitorKey(request, context);
    expect(secondDay).not.toBe(firstDay);
  });

  it('rejects missing or invalid trusted IP context', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event');
    expect(createVisitorKey(request, undefined)).toBeNull();
    expect(createVisitorKey(request, { ip: 'not-an-ip' })).toBeNull();
  });

  it('does not depend on a caller-supplied session key', () => {
    const request = new Request('https://simatu.example/api/marketplace-discovery-event', {
      headers: { 'user-agent': 'Simatu test browser' },
    });
    const context = { ip: '203.0.113.10' };
    const key = createVisitorKey(request, context);
    const forgedKey = 'attacker-created-session-00000001';

    expect(key).not.toBe(forgedKey);
    expect(key).toMatch(/^[a-f0-9]{64}$/);
  });
});
