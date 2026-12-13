export function canViewMarketplaceTestFixtures() {
  const explicitlyEnabledForTesting = process.env.MARKETPLACE_ENVIRONMENT === 'testing'
    && process.env.MARKETPLACE_TEST_FIXTURES_ENABLED === 'true';

  // Hosting production contexts are always denied, regardless of application
  // flags. Pilot fixtures must run only in an explicitly designated testing
  // environment, never because a deployment is labelled "Beta".
  const isProduction = process.env.VERCEL_ENV === 'production'
    || process.env.CONTEXT === 'production';

  return explicitlyEnabledForTesting && !isProduction;
}
