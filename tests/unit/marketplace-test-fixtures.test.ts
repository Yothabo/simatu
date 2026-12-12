import { afterEach, describe, expect, it, vi } from 'vitest';
import { canViewMarketplaceTestFixtures } from '../../netlify/functions/_shared/marketplace-test-fixtures.mjs';

afterEach(() => vi.unstubAllEnvs());

describe('marketplace test fixture visibility', () => {
  it('requires explicit Beta fixture enablement for preview screens', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'beta');
    vi.stubEnv('MARKETPLACE_BETA_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', 'preview');
    vi.stubEnv('CONTEXT', '');
    expect(canViewMarketplaceTestFixtures()).toBe(true);
  });

  it('hides fixtures when the explicit enable flag is absent', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'beta');
    vi.stubEnv('MARKETPLACE_BETA_FIXTURES_ENABLED', '');
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(canViewMarketplaceTestFixtures()).toBe(false);
  });

  it('hides fixtures on Vercel Production even if explicitly enabled', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'beta');
    vi.stubEnv('MARKETPLACE_BETA_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(canViewMarketplaceTestFixtures()).toBe(false);
  });

  it('allows the explicitly marked Beta site when Netlify labels its deploy context as production', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'beta');
    vi.stubEnv('MARKETPLACE_BETA_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', '');
    vi.stubEnv('CONTEXT', 'production');
    expect(canViewMarketplaceTestFixtures()).toBe(true);
  });

  it('defaults to hiding fixtures when environment is not explicitly Beta', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'production');
    vi.stubEnv('MARKETPLACE_BETA_FIXTURES_ENABLED', 'true');
    expect(canViewMarketplaceTestFixtures()).toBe(false);
  });
});
