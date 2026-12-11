import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_013_pharmaceutical_supplement_attributes.sql'),
  'utf8',
);

describe('pharmaceutical supplement catalogue migration', () => {
  it('adds supplement type, format, serving and nutrient attributes', () => {
    for (const key of ['supplement_type','supplement_form','servings_per_pack','serving_size','nutrient_profile','allergen_information']) {
      expect(migration).toContain(`'${key}'`);
    }
  });

  it('adds sourced descriptions for all five named Clicks supplements', () => {
    for (const sku of [
      'SIM-PHARM-20261209-018','SIM-PHARM-20261209-016',
      'SIM-PHARM-20261209-015','SIM-PHARM-20261209-017',
      'SIM-PHARM-20261209-019',
    ]) expect(migration).toContain(sku);
    expect(migration).toContain('Panax ginseng');
    expect(migration).toContain('cold-pressed salmon oil');
  });

  it('labels synthetic supplement fixtures and assigns variant pack sizes', () => {
    expect(migration).toContain('Sample catalogue item for SIM-014 interface testing.');
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'SIM-PHARM-BETA-VITAMINS-SUPPLEMENTS-09','1 kg'");
  });

  it('keeps nutrient composition, serving size, allergens and warnings gated', () => {
    expect(migration).toContain('"verifiedOnly":true');
    expect(migration).toContain("'SIM-PHARM-20261209-015','nutrient_profile'");
    expect(migration).toContain("'SIM-PHARM-20261209-016','allergen_information'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
