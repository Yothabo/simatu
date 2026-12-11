import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_009_pharmaceutical_hair_scalp_attributes.sql'),
  'utf8',
);

describe('pharmaceutical hair and scalp catalogue migration', () => {
  it('adds public hair product type and care focus attributes', () => {
    expect(migration).toContain("'hair_product_type'");
    expect(migration).toContain("'hair_care_focus'");
    expect(migration).toContain("'dosage_form'");
  });

  it('adds sourced descriptions for the four real hair-care products', () => {
    for (const sku of [
      'SIM-PHARM-20261209-028','SIM-PHARM-20261209-027',
      'SIM-PHARM-20261209-026','SIM-PHARM-INVOICE-XP101260',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('2.5 g selenium sulphide per 100 ml');
    expect(migration).toContain('Ginseng and Almond Oil Anti Hair Loss Shampoo');
  });

  it('labels synthetic entries and maps pack sizes to variants', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-BETA-HAIR-SCALP-TREATMENTS-05','250 ml'");
  });

  it('keeps selenium sulphide claims and instructions verification-gated', () => {
    expect(migration).toContain("'SIM-PHARM-INVOICE-XP101260','active_ingredients'");
    expect(migration).toContain("'SIM-PHARM-INVOICE-XP101260','directions_for_use'");
    expect(migration).toContain("'SIM-PHARM-INVOICE-XP101260','warnings'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
