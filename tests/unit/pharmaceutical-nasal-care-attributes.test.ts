import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_004_pharmaceutical_nasal_care_attributes.sql'),
  'utf8',
);

describe('pharmaceutical nasal-care catalogue migration', () => {
  it('adds nasal delivery format and uses existing governed medicine attributes', () => {
    expect(migration).toContain("'nasal_delivery'");
    for (const key of ['dosage_form','strength','active_ingredients','route_of_administration','intended_use','age_suitability','warnings']) {
      expect(migration).toContain(`'${key}'`);
    }
  });

  it('adds public descriptions for Salex products and explicit QA copy for demos', () => {
    for (const sku of [
      'SIM-PHARM-20261209-008','SIM-PHARM-20261209-011',
      'SIM-PHARM-20261209-009','SIM-PHARM-20261209-010',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('0.72% buffered, isotonic');
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
  });

  it('moves all nasal pack sizes to purchasable variants', () => {
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-20261209-008','30 ml'");
    expect(migration).toContain("'SIM-PHARM-BETA-COLD-FLU-ALLERGY-08','10 pieces'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
