import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_002_pharmaceutical_skincare_catalogue_content.sql'),
  'utf8',
);

describe('pharmaceutical skincare catalogue content migration', () => {
  it('adds public product copy for the named skincare products', () => {
    for (const sku of [
      'SIM-PHARM-INVOICE-FR54','SIM-PHARM-INVOICE-BI030B',
      'SIM-PHARM-20261209-001','SIM-PHARM-20261209-003',
      'SIM-PHARM-20261209-002','SIM-PHARM-INVOICE-OXY02',
      'SIM-PHARM-INVOICE-9465200','SIM-PHARM-INVOICE-1000002',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('SET public_description=x.public_description');
  });

  it('uses explicit sample-data copy for synthetic demonstration products', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('not for real-world sale or fulfilment');
  });

  it('maps package sizes and structured specifications to the correct owners', () => {
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain('marketplace_product_attribute_values');
    expect(migration).toContain('jsonb_build_object');
    expect(migration).toContain("'sun_protection_factor'");
    expect(migration).toContain("'dosage_form'");
    expect(migration).toContain("'skin_formulation'");
  });

  it('keeps OXY 5 regulatory and safety details verification-gated', () => {
    expect(migration).toContain("'SIM-PHARM-INVOICE-9465200','medicine_schedule'");
    expect(migration).toContain("'SIM-PHARM-INVOICE-9465200','regulatory_registration'");
    expect(migration).toContain("'SIM-PHARM-INVOICE-9465200','warnings'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
