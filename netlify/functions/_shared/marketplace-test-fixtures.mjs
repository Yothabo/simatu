export function canViewMarketplaceTestFixtures() {
  const isExplicitBeta = process.env.MARKETPLACE_ENVIRONMENT === 'beta'
    && process.env.MARKETPLACE_BETA_FIXTURES_ENABLED === 'true';
  // Netlify may label the dedicated Beta deployment as its production context.
  // The explicit MARKETPLACE_ENVIRONMENT marker distinguishes that Beta site
  // from the actual production environment; Vercel production remains blocked.
  const isProduction = process.env.VERCEL_ENV === 'production'
    || (process.env.CONTEXT === 'production' && process.env.MARKETPLACE_ENVIRONMENT !== 'beta');

  return isExplicitBeta && !isProduction;
}
