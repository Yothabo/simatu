import { afterEach, describe, expect, it, vi } from 'vitest';
import { canViewMarketplaceTestFixtures } from '../../netlify/functions/_shared/marketplace-test-fixtures.mjs';

afterEach(() => vi.unstubAllEnvs());

describe('marketplace test fixture visibility', () => {
  it('allows Beta and non-production preview screens to inspect fixtures', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'beta');
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(canViewMarketplaceTestFixtures()).toBe(true);
  });

  it('allows the Netlify Beta site when Vercel environment is absent', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'beta');
    vi.stubEnv('VERCEL_ENV', '');
    expect(canViewMarketplaceTestFixtures()).toBe(true);
  });

  it('never exposes fixtures on Vercel Production', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'beta');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(canViewMarketplaceTestFixtures()).toBe(false);
  });

  it('defaults to hiding fixtures when the environment is not explicitly Beta', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'production');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(canViewMarketplaceTestFixtures()).toBe(false);
  });
});
