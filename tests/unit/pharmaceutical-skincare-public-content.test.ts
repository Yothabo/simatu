import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261212_001_pharmaceutical_skincare_public_content.sql'),
  'utf8',
);

describe('pharmaceutical skincare public content migration', () => {
  it('adds structured skincare specifications and evidence-gated content fields', () => {
    expect(migration).toContain("'sun_protection_factor'");
    expect(migration).toContain("'directions_for_use'");
    expect(migration).toContain("'full_ingredients'");
    expect(migration).toContain('"verifiedOnly":true');
  });

  it('enriches only the isolated OXY test fixture without exposing supplier notes', () => {
    expect(migration).toContain("sku='SIM-PHARM-INVOICE-443600'");
    expect(migration).toContain("is_test_data IS TRUE");
    expect(migration).toContain("test_batch_id='marketplace-payment-simulation'");
    expect(migration).toContain('SET public_description =');
    expect(migration).not.toContain('SET description =');
    expect(migration).toContain("'sun_protection_factor','15'::jsonb");
    expect(migration).toContain("'active_ingredients','[\"Salicylic Acid\",\"Tea Tree Oil\"]'::jsonb");
  });

  it('assigns the 100 ml pack size to the existing stable variant', () => {
    expect(migration).toContain("SET name='100 ml'");
    expect(migration).toContain('marketplace_variant_attribute_values');
    expect(migration).toContain("'\"100 ml\"'::jsonb");
  });

  it('is transactional and repeatable', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (marketplace_product_id,definition_id)');
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
  });
});
