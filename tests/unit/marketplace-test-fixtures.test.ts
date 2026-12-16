import { afterEach, describe, expect, it, vi } from 'vitest';
import { canViewMarketplaceTestFixtures } from '../../server/functions/_shared/marketplace-test-fixtures.mjs';

afterEach(() => vi.unstubAllEnvs());

describe('marketplace test fixture visibility', () => {
  it('requires explicit testing fixture enablement for preview screens', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', 'preview');
    vi.stubEnv('CONTEXT', '');
    expect(canViewMarketplaceTestFixtures()).toBe(true);
  });

  it('hides fixtures when the explicit enable flag is absent', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', '');
    vi.stubEnv('MARKETPLACE_TEST_MODE', '');
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(canViewMarketplaceTestFixtures()).toBe(false);
  });

  it('hides fixtures on Vercel Production even if explicitly enabled', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(canViewMarketplaceTestFixtures()).toBe(false);
  });

  it('denies fixtures when the hosting platform labels the deploy context as production', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'testing');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    vi.stubEnv('VERCEL_ENV', '');
    vi.stubEnv('CONTEXT', 'production');
    expect(canViewMarketplaceTestFixtures()).toBe(false);
  });

  it('defaults to hiding fixtures when environment is not explicitly testing', () => {
    vi.stubEnv('MARKETPLACE_ENVIRONMENT', 'production');
    vi.stubEnv('MARKETPLACE_TEST_FIXTURES_ENABLED', 'true');
    expect(canViewMarketplaceTestFixtures()).toBe(false);
  });
});
