import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_008_pharmaceutical_first_aid_attributes.sql'),
  'utf8',
);

describe('pharmaceutical first-aid catalogue migration', () => {
  it('adds first-aid product type, pack count, dimensions and gated sterility fields', () => {
    for (const key of ['wound_product_type','pack_count','dimensions','sterility_status','single_use']) {
      expect(migration).toContain(`'${key}'`);
    }
    expect(migration).toContain('"verifiedOnly":true');
  });

  it('adds sourced descriptions for the six Clicks first-aid products', () => {
    for (const sku of [
      'SIM-PHARM-20261209-032','SIM-PHARM-20261209-030',
      'SIM-PHARM-20261209-029','SIM-PHARM-20261209-033',
      'SIM-PHARM-20261209-031','SIM-PHARM-20261209-034',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('Polyurethane film');
    expect(migration).toContain('Nitrile Examination Gloves');
  });

  it('labels synthetic fixtures and maps package counts to variants', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-20261209-029','20 pieces'");
  });

  it('keeps sterility and single-use assertions verification-gated', () => {
    expect(migration).toContain("'SIM-PHARM-20261209-029','sterility_status'");
    expect(migration).toContain("'SIM-PHARM-20261209-033','single_use'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
