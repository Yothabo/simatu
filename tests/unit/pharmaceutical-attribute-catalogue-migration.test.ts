import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(process.cwd(), 'database/migrations/20261211_006_pharmaceutical_attribute_catalogue.sql'),
  'utf8',
);

describe('pharmaceutical attribute catalogue migration', () => {
  it('reuses existing canonical product attributes instead of creating overlapping keys', () => {
    expect(migration).toContain("'strength','Active ingredient strength'");
    expect(migration).toContain("'regulatory_classification'");
    expect(migration).toContain("'regulatory_registration'");
    expect(migration).not.toContain('active_ingredient_strength');
    expect(migration).not.toContain('sahpra_registration_number');
    expect(migration).not.toContain('regulatory_category');
    expect(migration).not.toContain("('package_size'");
  });

  it('defines customer discovery and administrator decision attributes', () => {
    for (const key of [
      'brand',
      'manufacturer',
      'country_of_origin',
      'route_of_administration',
      'intended_use',
      'warnings',
      'storage_conditions',
      'patient_leaflet_url',
      'product_type',
      'strength',
      'active_ingredients',
      'skin_concerns',
      'skin_formulation',
      'concentration',
      'sterile',
      'age_suitability',
      'supplier_name',
      'supplier_product_code',
      'supplier_invoice_reference',
      'supplier_unit_cost',
      'supplier_licence_number',
      'manufacturer_legal_name',
      'regulatory_classification',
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
    ]) {
      expect(migration).toContain(`'${key}'`);
    }
  });

  it('marks internal compliance and commercial fields admin-only', () => {
    expect(migration).toContain("'product_identity','regulatory_classification','sale_eligibility'");
    expect(migration).toContain('"audience":"admin"');
    expect(migration).toContain("('supplier_unit_cost',false,false,false,false,false,530)");
    expect(migration).toContain("('regulatory_classification',false,false,false,false,false,91)");
  });

  it('withholds customer safety and regulatory claims until independently verified', () => {
    expect(migration).toContain('"audience":"public","verifiedOnly":true');
    expect(migration).toContain("'strength','active_ingredients','medicine_schedule','prescription_required'");
    expect(migration).toContain("'minimum_purchase_age','regulatory_registration','device_classification'");
  });

  it('keeps package size on purchasable variants and adds subcategory-specific attributes', () => {
    expect(migration).toContain("SELECT 'skin-care-dermatology'::text AS subcategory_slug,'skin_concerns'::text AS attribute_key");
    expect(migration).toContain("UNION ALL SELECT 'pain-fever-relief','strength',true,true,120");
    expect(migration).toContain("UNION ALL SELECT 'ear-eye-care','sterile',false,true,120");
    expect(migration).toContain("UNION ALL SELECT 'baby-childrens-health','age_suitability',true,true,120");
    expect(migration).toContain('is_variant_defining');
  });

  it('is transactional and safe to re-run', () => {
    expect(migration.trimStart().startsWith('BEGIN;')).toBe(true);
    expect(migration.trimEnd().endsWith('COMMIT;')).toBe(true);
    expect(migration).toContain("ON CONFLICT (attribute_key) WHERE scope='system'");
    expect(migration).toContain('DO UPDATE SET');
  });
});
