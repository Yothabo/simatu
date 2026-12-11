import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_005_pharmaceutical_baby_care_attributes.sql'),
  'utf8',
);

describe('pharmaceutical baby-care catalogue migration', () => {
  it('adds customer-facing baby-care type and area attributes', () => {
    expect(migration).toContain("'baby_product_type'");
    expect(migration).toContain("'baby_care_area'");
    expect(migration).toContain("'dosage_form'");
  });

  it('adds sourced public descriptions for the three real Himalaya products', () => {
    for (const sku of ['SIM-PHARM-20261209-041','SIM-PHARM-20261209-040','SIM-PHARM-20261209-039']) {
      expect(migration).toContain(sku);
    }
    expect(migration).toContain('SET public_description=x.public_description');
    expect(migration).toContain('Himalaya Baby Diaper Rash Cream');
    expect(migration).toContain('Himalaya Baby Shampoo');
  });

  it('labels synthetic products and maps all pack sizes to variants', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-BETA-BABY-CHILDRENS-HEALTH-04','80 pieces'");
  });

  it('keeps ingredients, age suitability and directions verification-gated', () => {
    expect(migration).toContain("'active_ingredients'");
    expect(migration).toContain("'age_suitability'");
    expect(migration).toContain("'directions_for_use'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
