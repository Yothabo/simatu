import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_006_pharmaceutical_digestive_product_attributes.sql'),
  'utf8',
);

describe('pharmaceutical digestive-product catalogue migration', () => {
  it('adds sourced public descriptions for all named non-demo products', () => {
    for (const sku of [
      'SIM-PHARM-INVOICE-XP100102','SIM-PHARM-INVOICE-XP100103',
      'SIM-PHARM-20261209-013','SIM-PHARM-20261209-012','SIM-PHARM-20261209-014',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('SET public_description=x.public_description');
  });

  it('labels synthetic demo products and gives every listing a pack-size variant', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-BETA-DIGESTIVE-GUT-HEALTH-02','750 ml'");
  });

  it('stores ingredient, strength, route and safety information behind verification', () => {
    for (const key of ['active_ingredients','strength','route_of_administration','warnings','directions_for_use']) {
      expect(migration).toContain(`'${key}'`);
    }
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
