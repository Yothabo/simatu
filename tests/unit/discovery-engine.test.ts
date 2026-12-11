import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DISCOVERY_SETTINGS,
  rankMarketplaceProductSection,
  rankMarketplaceProductSections,
  selectDiscoveryZones,
  validateDiscoveryZones,
  rotateByDay,
  type DiscoveryCandidate,
} from '../../src/systems/homepage/discover/discovery-engine';

const candidates: DiscoveryCandidate[] = Array.from({ length: 100 }, (_, index) => ({
  key: 'tile-' + index,
  categorySlug: 'category-' + Math.floor(index / 5),
  subcategorySlug: 'subcategory-' + index,
  impressions: index % 8,
  clicks: index % 3,
  saves: index % 2,
  purchases: index % 6,
  unitsSold: index % 6,
  daysSincePublished: index % 30,
  exposureScore: index % 8,
}));

describe('discovery selection engine', () => {
  it('fills four fixed 16-tile zones without duplicates', () => {
    const zones = selectDiscoveryZones(candidates, DEFAULT_DISCOVERY_SETTINGS);
    expect(zones.recommended).toHaveLength(16);
    expect(zones.popular).toHaveLength(16);
    expect(zones.new_arrivals).toHaveLength(16);
    expect(zones.explore).toHaveLength(16);
    const keys = Object.values(zones).flat().map(candidate => candidate.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(64);
  });

  it('enforces category diversity within each zone', () => {
    const zones = selectDiscoveryZones(candidates, DEFAULT_DISCOVERY_SETTINGS);
    for (const zone of Object.values(zones)) {
      const counts = new Map<string, number>();
      zone.forEach(candidate => counts.set(candidate.categorySlug, (counts.get(candidate.categorySlug) || 0) + 1));
      expect([...counts.values()].every(count => count <= DEFAULT_DISCOVERY_SETTINGS.maxPerCategory)).toBe(true);
    }
  });

  it('respects zone geometry and detects overlaps', () => {
    expect(validateDiscoveryZones(DEFAULT_DISCOVERY_SETTINGS.zones)).toBeNull();
    const overlap = DEFAULT_DISCOVERY_SETTINGS.zones.map(zone => ({ ...zone }));
    overlap[1] = { ...overlap[1], column: 2 };
    expect(validateDiscoveryZones(overlap)).toBe('Discovery zones cannot overlap.');
  });


  it('ranks search matches by product-name relevance before category and brand matches', async () => {
    const { rankMarketplaceSearchProducts } = await import('../../src/systems/homepage/discover/discovery-engine');
    const products = [
      { id: 'category', name: 'Everyday item', category: 'Pharmaceuticals', brand: 'Other' },
      { id: 'brand', name: 'Daily essentials', category: 'Beauty', brand: 'PharmaCare' },
      { id: 'name', name: 'PharmaCare tablets', category: 'Pharmaceuticals', brand: 'Health' },
      { id: 'partial', name: 'Care kit', category: 'Home', brand: 'General' },
    ];
    expect(rankMarketplaceSearchProducts(products, 'pharma').map((product) => product.id)).toEqual(['name', 'brand', 'category']);
  });

  it('requires every search term to match before returning a product', async () => {
    const { rankMarketplaceSearchProducts } = await import('../../src/systems/homepage/discover/discovery-engine');
    const products = [
      { id: 'match', name: 'Vitamin C tablets', category: 'Pharmaceuticals' },
      { id: 'partial', name: 'Vitamin tablets', category: 'Health' },
    ];
    expect(rankMarketplaceSearchProducts(products, 'vitamin pharmaceuticals').map((product) => product.id)).toEqual(['match']);
  });

  it('ranks product sections from database-backed recommendation, sales, trend and publication signals', () => {
    const now = Date.parse('2026-12-09T12:00:00.000Z');
    const products = [
      { id: 'recommended', name: 'Recommended item', isRecommended: true, createdAt: '2026-12-08T00:00:00.000Z', salesCount: 0, trendScore: 0 },
      { id: 'popular', name: 'Popular item', salesCount: 12, recentSalesCount: 4, createdAt: '2026-11-01T00:00:00.000Z' },
      { id: 'trending', name: 'Trending item', salesCount: 2, trendScore: 9, previousTrendScore: 3, createdAt: '2026-11-20T00:00:00.000Z' },
      { id: 'stale-trend', name: 'Stale trend', trendScore: 8, previousTrendScore: 8, createdAt: '2026-11-20T00:00:00.000Z' },
      { id: 'new', name: 'New item', createdAt: '2026-12-07T00:00:00.000Z', newArrivalsWindowDays: 7 },
      { id: 'old', name: 'Old item', createdAt: '2026-10-01T00:00:00.000Z', newArrivalsWindowDays: 7 },
      { id: 'featured', name: 'Featured item', isFeatured: true, sortOrder: 1 },
      { id: 'unfeatured', name: 'Unfeatured item', isFeatured: false, sortOrder: 0 },
    ];

    expect(rankMarketplaceProductSection(products, 'recommended', products.length)[0].id).toBe('recommended');
    expect(rankMarketplaceProductSection(products, 'popular', products.length).map((item) => item.id)).toEqual(['popular', 'trending']);
    expect(rankMarketplaceProductSection(products, 'trending', products.length).map((item) => item.id)).toEqual(['trending']);
    expect(rankMarketplaceProductSection(products, 'new-arrivals', products.length, now).map((item) => item.id)).toContain('new');
    expect(rankMarketplaceProductSection(products, 'new-arrivals', products.length, now).map((item) => item.id)).not.toContain('old');
    expect(rankMarketplaceProductSection(products, 'featured', products.length).map((item) => item.id)).toEqual(['featured']);
    expect(rankMarketplaceProductSection(products, 'all', products.length)).toHaveLength(products.length);
  });

  it('assigns activity-qualified products to distinct curated sections and keeps All products exhaustive', () => {
    const now = Date.parse('2026-12-10T12:00:00.000Z');
    const products = [
      { id: 'featured', name: 'Featured item', isFeatured: true, sortOrder: 1, salesCount: 0 },
      { id: 'trending', name: 'Trending item', salesCount: 2, recentSalesCount: 2, trendScore: 12, previousTrendScore: 3 },
      { id: 'popular', name: 'Popular item', salesCount: 10, recentSalesCount: 0, trendScore: 1, previousTrendScore: 4 },
      { id: 'recommended', name: 'Recommended item', isRecommended: true, recentEngagementCount: 1 },
      { id: 'new', name: 'New item', createdAt: '2026-12-08T00:00:00.000Z' },
      { id: 'unqualified', name: 'Unqualified item', createdAt: '2026-10-01T00:00:00.000Z' },
    ];

    const sections = rankMarketplaceProductSections(products, 8, now);
    expect(sections.featured.map((item) => item.id)).toEqual(['featured']);
    expect(sections.trending.map((item) => item.id)).toEqual(['trending']);
    expect(sections.popular.map((item) => item.id)).toEqual(['popular']);
    expect(sections.recommended.map((item) => item.id)).toEqual(['recommended']);
    expect(sections['new-arrivals'].map((item) => item.id)).toEqual(['new']);
    expect(sections.all).toHaveLength(products.length);

    const curatedIds = [
      ...sections.featured,
      ...sections.trending,
      ...sections.popular,
      ...sections.recommended,
      ...sections['new-arrivals'],
    ].map((item) => item.id);
    expect(new Set(curatedIds).size).toBe(curatedIds.length);
    expect(curatedIds).not.toContain('unqualified');
  });

  it('reserves eligible new arrivals before activity-based rails claim them', () => {
    const now = Date.parse('2026-12-10T12:00:00.000Z');
    const products = [
      {
        id: 'new-and-trending',
        name: 'New trending item',
        createdAt: '2026-12-09T00:00:00.000Z',
        newArrivalsWindowDays: 30,
        salesCount: 4,
        recentSalesCount: 4,
        trendScore: 18,
        previousTrendScore: 2,
      },
      {
        id: 'older-trending',
        name: 'Older trending item',
        createdAt: '2026-10-01T00:00:00.000Z',
        salesCount: 3,
        recentSalesCount: 3,
        trendScore: 12,
        previousTrendScore: 1,
      },
    ];

    const sections = rankMarketplaceProductSections(products, 8, now);
    expect(sections['new-arrivals'].map((item) => item.id)).toEqual(['new-and-trending']);
    expect(sections.trending.map((item) => item.id)).toEqual(['older-trending']);
    const curatedIds = [
      ...sections.featured,
      ...sections['new-arrivals'],
      ...sections.trending,
      ...sections.popular,
      ...sections.recommended,
    ].map((item) => item.id);
    expect(new Set(curatedIds).size).toBe(curatedIds.length);
  });

  it('returns empty section arrays when no catalogue products exist', () => {
    const sections = rankMarketplaceProductSections([], 8, Date.parse('2026-12-10T12:00:00.000Z'));
    expect(Object.values(sections).every((items) => items.length === 0)).toBe(true);
  });

  it('daily rotation moves carousel items one position per day', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const first = rotateByDay(items, 'fashion', new Date('2026-11-28T12:00:00Z'));
    const next = rotateByDay(items, 'fashion', new Date('2026-11-29T12:00:00Z'));
    expect(next).toEqual([...first.slice(1), first[0]]);
  });

  it('disabled discovery engine returns empty zone selections', () => {
    const disabled = { ...DEFAULT_DISCOVERY_SETTINGS, enabled: false };
    const result = selectDiscoveryZones(candidates, disabled);
    expect(Object.values(result).every(zone => zone.length === 0)).toBe(true);
  });
});
