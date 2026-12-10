export function canViewMarketplaceTestFixtures() {
  return process.env.MARKETPLACE_ENVIRONMENT === 'beta'
    && process.env.VERCEL_ENV !== 'production';
}
