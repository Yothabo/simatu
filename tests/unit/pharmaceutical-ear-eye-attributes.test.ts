import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_007_pharmaceutical_ear_eye_attributes.sql'),
  'utf8',
);

describe('pharmaceutical ear and eye-care catalogue migration', () => {
  it('adds public preservative and contact-lens specifications', () => {
    expect(migration).toContain("'preservative_status'");
    expect(migration).toContain("'contact_lens_guidance'");
    expect(migration).toContain("'dosage_form'");
  });

  it('adds sourced customer descriptions for the four real products', () => {
    for (const sku of [
      'SIM-PHARM-20261209-025','SIM-PHARM-20261209-023',
      'SIM-PHARM-INVOICE-XP101522','SIM-PHARM-20261209-024',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('0.32% hypromellose');
    expect(migration).toContain('0.5% docusate sodium');
    expect(migration).toContain('preservative-free lubricating eye drops');
  });

  it('labels synthetic fixtures and maps pack sizes to variants', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-20261209-024','30 units'");
  });

  it('keeps active ingredients, routes, age suitability and warnings gated', () => {
    for (const key of ['active_ingredients','route_of_administration','age_suitability','warnings']) {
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
