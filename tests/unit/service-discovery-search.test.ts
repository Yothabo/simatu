import { describe, expect, it } from 'vitest';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from '../../src/domain/marketplace/service-taxonomy';
import { normalizeDiscoveryQuery, searchServiceDiscovery } from '../../src/domain/marketplace/service-discovery-search';

describe('service discovery search', () => {
  it('normalises case, punctuation, accents and whitespace', () => {
    expect(normalizeDiscoveryQuery('  TÍLING &   RE-GROUTING ')).toBe('tiling re grouting');
  });

  it('returns category and subcategory suggestions from the global Moodboard context', () => {
    const results = searchServiceDiscovery('home', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES);
    expect(results.some((result) => result.kind === 'category' && result.categoryId === 'home-property')).toBe(true);
  });

  it('matches South African trade terms and common service wording', () => {
    const cases = [
      ['bricklayer', 'bricklaying-and-blockwork'],
      ['dry wall', 'drywall-and-partitioning'],
      ['tiler', 'tiling-and-regrouting'],
      ['screeding', 'screeding-and-floor-levelling'],
      ['laminate flooring', 'flooring-installation-and-repair'],
      ['plasterer', 'plastering-and-skimming'],
      ['plumber', 'plumbing'],
      ['electrician', 'electrical'],
    ] as const;
    for (const [query, expectedId] of cases) {
      const results = searchServiceDiscovery(query, DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES);
      expect(results.some((result) => result.kind === 'subcategory' && result.subcategoryId === expectedId), query).toBe(true);
    }
  });

  it('keeps Culture searches focused on commissioned cultural services', () => {
    const beadwork = searchServiceDiscovery('bead work', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES);
    const culturalWear = searchServiceDiscovery('cultural wear', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES);
    expect(beadwork.some((item) => item.subcategoryId === 'beadwork' && item.categoryId === 'african-traditional')).toBe(true);
    expect(culturalWear.some((item) => item.subcategoryId === 'traditional-wear-design-and-made-to-measure-manufacturing')).toBe(true);
    const handyman = searchServiceDiscovery('handyman', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES);
    expect(handyman.some((item) => item.categoryId === 'african-traditional')).toBe(false);
    expect(handyman.some((item) => item.categoryId === 'home-property' && item.subcategoryId === 'handyman-callouts')).toBe(true);
  });

  it('routes cultural artisan searches to Culture, not Home & Property', () => {
    const results = searchServiceDiscovery('artisan', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES);
    expect(results.some((item) => item.kind === 'category' && item.categoryId === 'african-traditional')).toBe(true);
    expect(results.some((item) => item.kind === 'category' && item.categoryId === 'home-property')).toBe(false);
  });

  it('keeps cultural ceremony services separate from general event coordination', () => {
    const results = searchServiceDiscovery('event coordination', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES);
    expect(results.some((item) => item.categoryId === 'events-entertainment' && item.subcategoryId === 'coordination')).toBe(true);
    expect(results.some((item) => item.categoryId === 'african-traditional')).toBe(false);
  });

  it('routes cooking instruction to Education & Skills', () => {
    const results = searchServiceDiscovery('cooking classes', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES);
    expect(results.some((item) => item.categoryId === 'education-skills' && item.subcategoryId === 'cooking-lessons')).toBe(true);
    expect(results.some((item) => item.categoryId === 'food-catering')).toBe(false);
  });

  it('restricts contextual service search to the selected category', () => {
    const results = searchServiceDiscovery('plumbing', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES, {
      categoryId: 'home-property',
    });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((result) => result.kind === 'subcategory' && result.categoryId === 'home-property')).toBe(true);
  });

  it('does not return results for an empty query and enforces a bounded result limit', () => {
    expect(searchServiceDiscovery('   ', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES)).toEqual([]);
    expect(searchServiceDiscovery('a', DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES, { limit: 100 }).length).toBeLessThanOrEqual(20);
  });
});
