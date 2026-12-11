import { describe, expect, it } from 'vitest';
import {
  DISCOVERY_MARKETS,
  DISCOVERY_SUBCATEGORIES,
  MOODBOARD_TILE_MANIFEST,
  getDiscoveryCategorySlug,
  getMarketById,
  getSubcategories,
} from '../../src/systems/homepage/discover/discovery-taxonomy';

describe('marketplace discovery taxonomy governance', () => {
  it('uses unique top-level market IDs and names', () => {
    const ids = DISCOVERY_MARKETS.map((market) => market.id);
    const names = DISCOVERY_MARKETS.map((market) => market.category.toLowerCase());

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
    expect(DISCOVERY_MARKETS).toHaveLength(19);
    expect(DISCOVERY_MARKETS.map((market) => market.id)).toContain('pharmaceuticals');
  });

  it('uses unique subcategory IDs and display titles across markets', () => {
    const subcategories = Object.values(DISCOVERY_SUBCATEGORIES).flat();
    const ids = subcategories.map((subcategory) => subcategory.id);
    const titles = subcategories.map((subcategory) => subcategory.title.toLowerCase());

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('consolidates Home & Living without breaking the legacy living route alias', () => {
    const homeMarket = getMarketById('spaces');
    const legacyMarket = getMarketById('living');
    const homeSubcategories = getSubcategories('spaces');
    const legacySubcategories = getSubcategories('living');

    expect(homeMarket?.category).toBe('Home & Living');
    expect(legacyMarket?.id).toBe('spaces');
    expect(legacySubcategories).toEqual(homeSubcategories);
    expect(homeSubcategories.map((item) => item.id)).toContain('kitchen');
    expect(homeSubcategories.map((item) => item.id)).toContain('cleaning');
    expect(DISCOVERY_MARKETS.some((market) => market.id === 'living')).toBe(false);
  });

  it('exposes a single Age-Restricted destination, not adult products in general categories', () => {
    const restricted = DISCOVERY_MARKETS.filter((market) => market.id === 'age-restricted');
    expect(restricted).toHaveLength(1);
    expect(restricted[0].category).toBe('Age-Restricted');
    expect(DISCOVERY_MARKETS.some((market) => /sexual wellness|adult toys|intimate devices/i.test(market.category))).toBe(false);
    expect(Object.values(DISCOVERY_SUBCATEGORIES).flat().some((subcategory => /adult toys|sexual wellness|intimate devices/i.test(subcategory.title)))).toBe(false);
  });
  it('keeps a fixed 64-tile Moodboard manifest with balanced, unique imagery', () => {
    expect(MOODBOARD_TILE_MANIFEST).toHaveLength(64);
    expect(MOODBOARD_TILE_MANIFEST.filter((entry) => !entry.subcategorySlug)).toHaveLength(19);
    expect(MOODBOARD_TILE_MANIFEST.filter((entry) => entry.subcategorySlug)).toHaveLength(45);
    expect(MOODBOARD_TILE_MANIFEST.filter((entry) => entry.categorySlug === 'pharmaceuticals' && !entry.subcategorySlug)).toHaveLength(1);
    expect(MOODBOARD_TILE_MANIFEST.filter((entry) => entry.categorySlug === 'pharmaceuticals' && entry.subcategorySlug)).toHaveLength(3);
    expect(new Set(MOODBOARD_TILE_MANIFEST.map((entry) => entry.key)).size).toBe(64);
    expect(new Set(MOODBOARD_TILE_MANIFEST.map((entry) => entry.item.image)).size).toBe(64);

    const subcategoryCounts = MOODBOARD_TILE_MANIFEST
      .filter((entry) => entry.subcategorySlug)
      .reduce<Record<string, number>>((counts, entry) => {
        counts[entry.categorySlug] = (counts[entry.categorySlug] || 0) + 1;
        return counts;
      }, {});

    expect(subcategoryCounts['home-living']).toBe(3);
    expect(subcategoryCounts.pharmaceuticals).toBe(3);
    expect(Object.values(subcategoryCounts).every((count) => count >= 2 && count <= 3)).toBe(true);
  });

  it('keeps every category in the stable public moodboard category order', () => {
    expect(MOODBOARD_TILE_MANIFEST.filter((entry) => !entry.subcategorySlug).map((entry) => entry.key)).toEqual([
      'fashion', 'home-living', 'technology', 'culture', 'beauty', 'pharmaceuticals',
      'sports', 'food', 'automotive', 'pets', 'kids', 'creative', 'events', 'hobbies',
      'services', 'travel', 'business', 'digital', 'age-restricted',
    ]);
    expect(MOODBOARD_TILE_MANIFEST[63].position).toEqual({ row: 7, column: 7 });
  });

  it('assigns every manifest entry a fixed 8×8 position, shape and navigation destination', () => {
    expect(MOODBOARD_TILE_MANIFEST.map((entry) => entry.position)).toEqual(
      Array.from({ length: 64 }, (_, index) => ({ row: Math.floor(index / 8), column: index % 8 })),
    );
    expect(MOODBOARD_TILE_MANIFEST.every((entry) => entry.shape.rows === 1 && entry.shape.columns === 1)).toBe(true);
    expect(MOODBOARD_TILE_MANIFEST.every((entry) =>
      entry.destination.categorySlug === entry.categorySlug &&
      entry.destination.kind === (entry.subcategorySlug ? 'subcategory' : 'category') &&
      entry.destination.subcategorySlug === entry.subcategorySlug
    )).toBe(true);
  });

  it('preserves the database-facing home-living slug mapping', () => {
    expect(getDiscoveryCategorySlug('spaces')).toBe('home-living');
    expect(getDiscoveryCategorySlug('fashion')).toBe('fashion');
  });

});
