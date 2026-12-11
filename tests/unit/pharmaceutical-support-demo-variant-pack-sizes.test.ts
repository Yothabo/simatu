import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_016_pharmaceutical_support_demo_variant_pack_sizes.sql'),
  'utf8',
);

describe('pharmaceutical support demo variant package sizes', () => {
  it('assigns a package-size value to all eleven support-device demo variants', () => {
    for (const sku of [
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-03',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-08',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-05',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-11',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-02',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-07',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-04',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-01',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-06',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-09',
      'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-10',
    ]) expect(migration).toContain(sku);
  });

  it('writes the pack size to the variant-owned attribute table', () => {
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-BETA-PAIN-FEVER-RELIEF-05','1 pack'");
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
  });
});
