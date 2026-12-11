import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_015_pharmaceutical_womens_reproductive_attributes.sql'),
  'utf8',
);

describe('pharmaceutical women's reproductive-health catalogue migration', () => {
  it('adds pregnancy-test and intimate-lubricant customer attributes', () => {
    for (const key of ['reproductive_product_type','test_format','hcg_sensitivity','test_result_time','lubricant_flavour','lubricant_compatibility']) {
      expect(migration).toContain(`'${key}'`);
    }
  });

  it('adds sourced public descriptions for all four real products', () => {
    for (const sku of [
      'SIM-PHARM-20261209-037','SIM-PHARM-20261209-036',
      'SIM-PHARM-20261209-038','SIM-PHARM-20261209-035',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('20 mIU/ml');
    expect(migration).toContain('Luscious cherry');
  });

  it('labels synthetic women’s-health fixtures and maps pack sizes to variants', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-BETA-WOMENS-REPRODUCTIVE-HEALTH-05','30 pieces'");
  });

  it('keeps diagnostic instructions and lubricant warnings behind verification', () => {
    expect(migration).toContain("'SIM-PHARM-20261209-036','directions_for_use'");
    expect(migration).toContain("'SIM-PHARM-20261209-038','warnings'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
