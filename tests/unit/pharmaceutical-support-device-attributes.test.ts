import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_003_pharmaceutical_support_device_attributes.sql'),
  'utf8',
);

describe('pharmaceutical support-device attributes migration', () => {
  it('adds public support area, size and material fields plus evidence-gated details', () => {
    for (const key of ['support_area','support_size','material','fit_measurements','care_instructions','device_indications']) {
      expect(migration).toContain(`'${key}'`);
    }
    expect(migration).toContain('"verifiedOnly":true');
  });

  it('adds product copy for the four sourced Clicks supports', () => {
    for (const sku of [
      'SIM-PHARM-20261209-004','SIM-PHARM-20261209-005',
      'SIM-PHARM-20261209-007','SIM-PHARM-20261209-006',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('Neoprene (polychloroprene)');
    expect(migration).toContain('33–36 cm');
    expect(migration).toContain('36–39 cm');
  });

  it('labels synthetic devices and medicine fixtures as test-only content', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('SIM-014 synthetic QA fixture only.');
    expect(migration).toContain('not for real-world sale or fulfilment');
  });

  it('keeps measurement, care and indication records verification-gated', () => {
    expect(migration).toContain("'fit_measurements'");
    expect(migration).toContain("'care_instructions'");
    expect(migration).toContain("'device_indications'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
