import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_010_pharmaceutical_medical_device_attributes.sql'),
  'utf8',
);

describe('pharmaceutical medical-device catalogue migration', () => {
  it('adds structured device type, function, power and accessory attributes', () => {
    for (const key of [
      'device_type','measurement_type','power_source','included_accessories',
      'device_measurement_features','cuff_range','device_warranty','device_warnings',
    ]) expect(migration).toContain(`'${key}'`);
  });

  it('adds sourced descriptions for the six real devices', () => {
    for (const sku of [
      'SIM-PHARM-20261209-049','SIM-PHARM-20261209-045',
      'SIM-PHARM-20261209-046','SIM-PHARM-20261209-050',
      'SIM-PHARM-20261209-047','SIM-PHARM-20261209-048',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('22–42 cm');
    expect(migration).toContain('13.5–21.5 cm');
    expect(migration).toContain('Second-Chance Sampling');
  });

  it('labels synthetic devices and maps all package sizes to variants', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-20261209-045','1 pack'");
  });

  it('keeps device warnings evidence-gated', () => {
    expect(migration).toContain('"verifiedOnly":true');
    expect(migration).toContain("'SIM-PHARM-20261209-046','device_warnings'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
