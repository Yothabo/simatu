export function canViewMarketplaceTestFixtures() {
  const explicitlyEnabledForTesting = (
    process.env.MARKETPLACE_ENVIRONMENT === 'testing'
    && (
      process.env.MARKETPLACE_TEST_FIXTURES_ENABLED === 'true'
      || process.env.MARKETPLACE_TEST_MODE === 'true'
    )
  ) || (
    process.env.MARKETPLACE_ENVIRONMENT === 'beta'
    && process.env.MARKETPLACE_BETA_FIXTURES_ENABLED === 'true'
    && process.env.MARKETPLACE_TEST_MODE === 'true'
  );

  // Production hosting contexts are always denied, regardless of application
  // flags. Test catalogues require explicit testing or Beta-test-mode opt-in.
  const isProduction = process.env.VERCEL_ENV === 'production'
    || process.env.CONTEXT === 'production';

  return explicitlyEnabledForTesting && !isProduction;
}
