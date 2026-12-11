import test from 'node:test';
import assert from 'node:assert/strict';
import { findMarketplaceOwnershipViolations } from '../../scripts/marketplace-ownership-guard.mjs';

test('allows the preserved deferred SQL outside the active Supabase migration path', () => {
  const violations = findMarketplaceOwnershipViolations({
    migrationFiles: [{
      path: 'database/migrations/20261127_006_store_product_listings_foundation.sql',
      source: 'CREATE TABLE public.store_product_listings (id uuid primary key);',
    }],
  });
  assert.deepEqual(violations, []);
});

test('rejects creation of store-owned product listings in active Supabase migrations', () => {
  const violations = findMarketplaceOwnershipViolations({
    migrationFiles: [{
      path: 'supabase/migrations/20261212_create_store_listings.sql',
      source: 'CREATE TABLE IF NOT EXISTS public.store_product_listings (id uuid primary key);',
    }],
  });
  assert.equal(violations.length, 1);
  assert.match(violations[0], /store_product_listings/);
});

test('rejects application dependencies on store-owned product listings', () => {
  const violations = findMarketplaceOwnershipViolations({
    applicationFiles: [{
      path: 'netlify/functions/marketplace-products.mjs',
      source: 'select * from public.store_product_listings where store_id = $1',
    }],
  });
  assert.equal(violations.length, 1);
  assert.match(violations[0], /platform-central/);
});

test('does not flag provider service ownership or booking workflows', () => {
  const violations = findMarketplaceOwnershipViolations({
    applicationFiles: [
      { path: 'netlify/functions/provider-services.mjs', source: 'select * from public.provider_services where store_id = $1' },
      { path: 'src/features/provider/bookings.ts', source: 'type Booking = { store_id: string }' },
    ],
  });
  assert.deepEqual(violations, []);
});
