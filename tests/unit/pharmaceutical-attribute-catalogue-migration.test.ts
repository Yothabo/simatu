import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261211_006_pharmaceutical_attribute_catalogue.sql'),
  'utf8',
);

describe('pharmaceutical attribute catalogue migration', () => {
  it('defines separate public discovery and internal administration attributes', () => {
    for (const key of [
      'manufacturer',
      'country_of_origin',
      'route_of_administration',
      'intended_use',
      'warnings',
      'patient_leaflet_url',
      'skin_concerns',
      'skin_formulation',
      'concentration',
      'supplier_name',
      'supplier_product_code',
      'supplier_invoice_reference',
      'supplier_unit_cost',
      'sahpra_registration_number',
      'registration_status',
      'quality_status',
      'compliance_status',
    ]) {
      expect(migration).toContain(`'${key}'`);
    }
  });

  it('keeps all admin-only attributes out of customer cards and details', () => {
    const adminKeys = [
      'supplier_name',
      'supplier_product_code',
      'supplier_invoice_reference',
      'supplier_unit_cost',
      'supplier_licence_number',
      'manufacturer_legal_name',
      'sahpra_registration_number',
      'regulatory_category',
      'registration_status',
      'advertising_eligibility',
      'label_verification',
      'ingredient_verification',
      'claims_verification',
      'batch_tracking_required',
      'expiry_tracking_required',
      'minimum_remaining_shelf_life_days',
      'storage_compliance',
      'quality_status',
      'compliance_status',
    ];

    for (const key of adminKeys) {
      expect(migration).toContain(`('${key}'`);
    }
    expect(migration).toContain('k.card,k.detail');
    expect(migration).toContain("'supplier_unit_cost',false,false,false,false,false,530");
  });

  it('configures subcategory-specific discovery attributes and preserves package size as a variant', () => {
    expect(migration).toContain("SELECT 'skin-care-dermatology'::text AS subcategory_slug,'skin_concerns'::text AS attribute_key");
    expect(migration).toContain("UNION ALL SELECT 'pain-fever-relief','active_ingredient_strength',true,true,120");
    expect(migration).toContain("UNION ALL SELECT 'ear-eye-care','sterile',false,true,120");
    expect(migration).toContain("UNION ALL SELECT 'baby-childrens-health','age_suitability',true,true,120");
    expect(migration).not.toContain("'package_size'");
    expect(migration).toContain('ON CONFLICT (marketplace_subcategory_id,definition_id)');
  });

  it('is transactional and safe to re-run', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain('ON CONFLICT (attribute_key) WHERE scope=\'system\'');
    expect(migration).toContain('DO UPDATE SET');
  });
});
