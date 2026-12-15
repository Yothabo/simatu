import { afterEach, describe, expect, it } from 'vitest';
import { createVisitorKey, getClientIp } from '../../../server/functions/marketplace-discovery-event.mjs';

const originalSecret = process.env.DISCOVERY_EVENT_HMAC_SECRET;
afterEach(() => {
  if (originalSecret === undefined) delete process.env.DISCOVERY_EVENT_HMAC_SECRET;
  else process.env.DISCOVERY_EVENT_HMAC_SECRET = originalSecret;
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
