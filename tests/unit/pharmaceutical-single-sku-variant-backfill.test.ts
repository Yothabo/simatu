import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261211_007_pharmaceutical_single_sku_variant_backfill.sql'),
  'utf8',
);

describe('pharmaceutical single-SKU variant backfill migration', () => {
  it('creates one variant per legacy pharmaceutical product without replacing its identity', () => {
    expect(migration).toContain('NOT EXISTS (');
    expect(migration).toContain('public.marketplace_product_variants');
    expect(migration).toContain('p.sku');
    expect(migration).toContain('p.price');
    expect(migration).toContain('p.supplier_cost');
    expect(migration).toContain("c.slug='pharmaceuticals'");
  });

  it('moves package size to the stable variant owner', () => {
    expect(migration).toContain('public.marketplace_variant_attribute_values');
    expect(migration).toContain("d.attribute_key='package_size'");
    expect(migration).toContain('ON CONFLICT (marketplace_variant_id,definition_id)');
    expect(migration).toContain('package_size #>>');
    expect(migration).toContain('DELETE FROM public.marketplace_product_attribute_values');
  });

  it('preserves stock quantities and blocks unsafe reservation or SKU states', () => {
    expect(migration).toContain('b.reserved_quantity<>0');
    expect(migration).toContain("r.status='reserved'");
    expect(migration).toContain('A pharmaceutical parent SKU is already owned by another variant');
    expect(migration).toContain('SET marketplace_variant_id=v.id');
    expect(migration).not.toContain('SET on_hand_quantity');
    expect(migration).not.toContain('SET reserved_quantity');
  });

  it('preserves historical order and movement records', () => {
    expect(migration).not.toContain('UPDATE public.marketplace_order_items');
    expect(migration).not.toContain('DELETE FROM public.marketplace_order_items');
    expect(migration).not.toContain('UPDATE public.marketplace_inventory_movements');
    expect(migration).not.toContain('DELETE FROM public.marketplace_inventory_movements');
  });

  it('is transactional and verifies all active products, package sizes and balances', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('An active pharmaceutical product still has no active purchasable variant.');
    expect(migration).toContain('A pharmaceutical package-size value remains on a parent product.');
    expect(migration).toContain('A pharmaceutical inventory balance remains at product level.');
  });
});
