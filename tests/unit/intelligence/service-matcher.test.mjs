import { describe, expect, it } from 'vitest';
import { matchPublishedServices } from '../../../intelligence/discovery/service-matcher.mjs';

const active = {
  service_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1001',
  title: 'Mobile Nail Technician',
  description: 'Manicure and gel nail services at an agreed location.',
  category_slug: 'beauty',
  subcategory_slug: 'nails',
  provider_display_name: 'Nandi Studio',
  provider_is_active: true,
  is_published: true,
  is_discoverable: true,
  is_suspended: false,
  availability_state: 'available',
  public_search_terms: ['manicure', 'gel nails'],
  provider_floor: 900,
  client_ceiling: 1200,
  exact_address: '12 Private Road',
  phone: '+27000000000',
  provider_quality_score: 0.99,
};

const second = {
  ...active,
  service_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1002',
  title: 'Nail Art',
  provider_display_name: 'Studio Two',
  availability_state: undefined,
};

describe('deterministic public service matching', () => {
  it('matches only published, discoverable services from active providers', () => {
    const records = [
      active,
      { ...active, service_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1003', is_published: false },
      { ...active, service_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1004', is_discoverable: false },
      { ...active, service_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1005', provider_is_active: false },
      { ...active, service_id: 'b9f8bb68-9a7b-4d2c-8e21-8b2b2a4f1006', is_suspended: true },
    ];
    expect(matchPublishedServices(records)).toHaveLength(1);
  });

  it('applies exact category and subcategory constraints before text ranking', () => {
    const records = [active, { ...second, category_slug: 'wellness', subcategory_slug: 'massage' }];
    expect(matchPublishedServices(records, { categorySlug: 'beauty' })).toHaveLength(2 - 1);
    expect(matchPublishedServices(records, { categorySlug: 'beauty', subcategorySlug: 'nails' })[0].service_id).toBe(active.service_id);
  });

  it('uses transparent deterministic title, public-term and description scoring', () => {
    const result = matchPublishedServices([second, active], { query: 'mobile nail' });
    expect(result[0].service_id).toBe(active.service_id);
    expect(result[0].match_reasons).toContain('title_phrase');
    expect(result[0].match_reasons).toContain('title_terms');
    expect(result[0].match_score).toBeGreaterThan(result[1].match_score);
  });

  it('uses stable tie-break ordering independent of source array order', () => {
    const forward = matchPublishedServices([active, second]).map(item => item.service_id);
    const reverse = matchPublishedServices([second, active]).map(item => item.service_id);
    expect(forward).toEqual(reverse);
  });

  it('returns only allowlisted public fields and ignores private provider/client data', () => {
    const [result] = matchPublishedServices([active]);
    expect(result).toEqual(expect.objectContaining({
      service_id: active.service_id,
      title: active.title,
      provider_display_name: active.provider_display_name,
    }));
    expect(result).not.toHaveProperty('provider_floor');
    expect(result).not.toHaveProperty('client_ceiling');
    expect(result).not.toHaveProperty('exact_address');
    expect(result).not.toHaveProperty('phone');
    expect(result).not.toHaveProperty('provider_quality_score');
    expect(JSON.stringify(result)).not.toMatch(/Private Road|27000000000|900|1200/);
  });

  it('does not infer availability when the canonical projection has none', () => {
    const [result] = matchPublishedServices([second]);
    expect(result).not.toHaveProperty('availability_state');
  });

  it('validates bounded inputs and rejects malformed filters', () => {
    expect(() => matchPublishedServices({}, {})).toThrow('array');
    expect(() => matchPublishedServices([active], { categorySlug: 'Beauty!' })).toThrow('categorySlug');
    expect(() => matchPublishedServices([active], { query: 'x'.repeat(161) })).toThrow('160 characters');
    expect(() => matchPublishedServices([active], { limit: 51 })).toThrow('limit');
  });
});
