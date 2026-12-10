export function canViewMarketplaceTestFixtures() {
  const isExplicitBeta = process.env.MARKETPLACE_ENVIRONMENT === 'beta'
    && process.env.MARKETPLACE_BETA_FIXTURES_ENABLED === 'true';
  const isProduction = process.env.VERCEL_ENV === 'production'
    || process.env.CONTEXT === 'production'
    || process.env.NODE_ENV === 'production';

  return isExplicitBeta && !isProduction;
}
