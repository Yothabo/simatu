import { describe, expect, it } from 'vitest';
import { pharmaceuticalEligibilitySql } from '../../netlify/functions/_shared/pharmaceutical-eligibility.mjs';

describe('South African Pharmaceuticals sale eligibility', () => {
  it('requires an explicit eligible decision and non-prescription unscheduled classification', () => {
    const sql = pharmaceuticalEligibilitySql('mp');
    expect(sql).toContain("pad.scope = 'system'");
    expect(sql).toContain("pad.attribute_key = 'sale_eligibility'");
    expect(sql).toContain(`pav.value = '"eligible"'::jsonb`);
    expect(sql).toContain("pad.attribute_key = 'prescription_required'");
    expect(sql).toContain("pav.value = 'false'::jsonb");
    expect(sql).toContain("pad.attribute_key = 'medicine_schedule'");
    expect(sql).toContain(`'"unscheduled"'::jsonb, '"schedule_0"'::jsonb`);
    expect(sql).toContain(`pav.value = '"not_applicable"'::jsonb`);
    expect(sql).toContain(`pav.value = '"cosmetic"'::jsonb`);
    expect(sql).toContain("pad.attribute_key = 'regulatory_classification'");
    expect(sql).toContain("pharma_sub.slug = 'smoking-cessation'");
  });

  it('fails closed for invalid SQL aliases', () => {
    expect(() => pharmaceuticalEligibilitySql('mp; DROP TABLE marketplace_products')).toThrow('Invalid SQL alias');
  });
});
