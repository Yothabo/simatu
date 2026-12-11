import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_014_correct_pharmaceutical_supplement_product_mapping.sql'),
  'utf8',
);

describe('pharmaceutical supplement SKU mapping correction', () => {
  it('maps each supplier SKU to its actual product description', () => {
    expect(migration).toContain("'SIM-PHARM-20261209-015','100 pieces'");
    expect(migration).toContain("'SIM-PHARM-20261209-016','60 pieces'");
    expect(migration).toContain("'SIM-PHARM-20261209-017','300 pieces'");
    expect(migration).toContain("'SIM-PHARM-20261209-018','30 pieces'");
    expect(migration).toContain("'SIM-PHARM-20261209-019','300 pieces'");
    expect(migration).toContain('Clicks Vitamin C 500 mg Tablets');
    expect(migration).toContain('Clicks Calcium and Magnesium Chewable Tablets');
    expect(migration).toContain('Clicks Multivitamin with Ginseng Softgels');
  });

  it('corrects supplement form, type, serving counts and ingredient profiles', () => {
    expect(migration).toContain("'SIM-PHARM-20261209-015','supplement_type','\"single_vitamin\"'");
    expect(migration).toContain("'SIM-PHARM-20261209-016','supplement_form','\"chewable_tablet\"'");
    expect(migration).toContain("'SIM-PHARM-20261209-018','supplement_type','\"multivitamin\"'");
    expect(migration).toContain("'SIM-PHARM-20261209-019','nutrient_profile'");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
  });
});
