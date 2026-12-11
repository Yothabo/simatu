import { describe, expect, it } from 'vitest';
import { findMarketplaceOwnershipViolations } from '../../scripts/marketplace-ownership-guard.mjs';

describe('marketplace product ownership guard', () => {
  it('allows the preserved deferred SQL outside the active Supabase migration path', () => {
    expect(findMarketplaceOwnershipViolations({
      migrationFiles: [{
        path: 'database/migrations/20261127_006_store_product_listings_foundation.sql',
        source: 'CREATE TABLE public.store_product_listings (id uuid primary key);',
      }],
    })).toEqual([]);
  });

  it('rejects creation of store-owned product listings in active Supabase migrations', () => {
    const violations = findMarketplaceOwnershipViolations({
      migrationFiles: [{
        path: 'supabase/migrations/20261212_create_store_listings.sql',
        source: 'CREATE TABLE IF NOT EXISTS public.store_product_listings (id uuid primary key);',
      }],
    });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain('store_product_listings');
  });

  it('rejects application dependencies on store-owned product listings', () => {
    const violations = findMarketplaceOwnershipViolations({
      applicationFiles: [{
        path: 'netlify/functions/marketplace-products.mjs',
        source: 'select * from public.store_product_listings where store_id = $1',
      }],
    });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain('platform-central');
  });

  it('preserves provider service ownership and booking workflows', () => {
    expect(findMarketplaceOwnershipViolations({
      applicationFiles: [
        { path: 'netlify/functions/provider-services.mjs', source: 'select * from public.provider_services where store_id = $1' },
        { path: 'src/features/provider/bookings.ts', source: 'type Booking = { store_id: string }' },
      ],
    })).toEqual([]);
  });
});
