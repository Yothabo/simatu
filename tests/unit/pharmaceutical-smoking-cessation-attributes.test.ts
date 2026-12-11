import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_012_pharmaceutical_smoking_cessation_attributes.sql'),
  'utf8',
);

describe('pharmaceutical smoking-cessation catalogue migration', () => {
  it('adds public nicotine gum flavour and pack-count attributes', () => {
    expect(migration).toContain("'nicotine_flavour'");
    expect(migration).toContain("'pack_count'");
  });

  it('adds sourced Nicorette product descriptions and approved pack facts', () => {
    for (const sku of ['SIM-PHARM-20261209-043','SIM-PHARM-20261209-042','SIM-PHARM-20261209-044']) {
      expect(migration).toContain(sku);
    }
    expect(migration).toContain('2 mg nicotine per piece');
    expect(migration).toContain('4 mg nicotine per piece');
    expect(migration).toContain('30 pieces');
  });

  it('keeps the unidentified supplier product hidden until verified', () => {
    expect(migration).toContain('SIM-PHARM-INVOICE-11273301');
    expect(migration).toContain('marketplace_visible=CASE');
    expect(migration).toContain('undergoing product-identity and regulatory verification');
  });

  it('labels synthetic wellness fixtures and maps pack sizes to variants', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
  });

  it('stores nicotine medicine details for admin verification', () => {
    for (const key of ['active_ingredients','strength','medicine_schedule','prescription_required','minimum_purchase_age','warnings','directions_for_use','regulatory_registration']) {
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
