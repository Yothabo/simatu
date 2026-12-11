const LISTING_TABLE = /\\bstore_product_listings\\b/i;
const CREATE_LISTING_TABLE = /\\bcreate\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?(?:public\\s*\\.\\s*)?store_product_listings\\b/i;

/**
 * Enforce the current ownership boundary without treating the preserved,
 * deferred SQL archive under database/migrations as an active migration.
 */
export function findMarketplaceOwnershipViolations({ migrationFiles = [], applicationFiles = [] }) {
  const violations = [];

  for (const file of migrationFiles) {
    const normalizedPath = file.path.replaceAll('\\\\', '/');
    if (!normalizedPath.startsWith('supabase/migrations/')) continue;
    if (CREATE_LISTING_TABLE.test(file.source)) {
      violations.push(
        normalizedPath + ' creates public.store_product_listings; store-owned product listings are deferred'
      );
    }
  }

  for (const file of applicationFiles) {
    const normalizedPath = file.path.replaceAll('\\\\', '/');
    if (!/^(?:src|netlify\\/functions)\\//.test(normalizedPath)) continue;
    if (LISTING_TABLE.test(file.source)) {
      violations.push(
        normalizedPath + ' depends on store_product_listings; current product ownership is platform-central'
      );
    }
  }

  return violations;
}
