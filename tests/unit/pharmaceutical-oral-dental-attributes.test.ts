import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_011_pharmaceutical_oral_dental_attributes.sql'),
  'utf8',
);

describe('pharmaceutical oral and dental catalogue migration', () => {
  it('adds structured oral-care product type and mouthwash specifications', () => {
    for (const key of ['oral_care_product_type','mouthwash_flavour','fluoride_concentration','alcohol_free','oral_application']) {
      expect(migration).toContain(`'${key}'`);
    }
  });

  it('adds sourced descriptions for Listerine and Teejel products', () => {
    for (const sku of [
      'SIM-PHARM-20261209-022','SIM-PHARM-20261209-020',
      'SIM-PHARM-20261209-021','SIM-PHARM-INVOICE-145693',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('87.1 mg/g choline salicylate');
    expect(migration).toContain('Mild Berry');
  });

  it('labels synthetic oral-care fixtures and assigns pack sizes to variants', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-BETA-ORAL-DENTAL-CARE-03','1 pack'");
    expect(migration).toContain("'floss_length'");
  });

  it('keeps medicine directions and warnings verification-gated', () => {
    expect(migration).toContain("'SIM-PHARM-INVOICE-145693','directions_for_use'");
    expect(migration).toContain("'SIM-PHARM-INVOICE-145693','warnings'");
    expect(migration).toContain('patient information leaflet');
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
