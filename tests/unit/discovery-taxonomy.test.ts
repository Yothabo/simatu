import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DISCOVERY_MARKETS,
  DISCOVERY_SUBCATEGORIES,
  MOODBOARD_TILE_MANIFEST,
  getDiscoveryCategorySlug,
  getMarketById,
  getSubcategories,
} from '../../src/systems/homepage/discover/discovery-taxonomy';

describe('Moodboard taxonomy', () => {
  it('exposes the exact 18 canonical Moodboard categories in the approved order', () => {
    expect(DISCOVERY_MARKETS.map((market) => market.id)).toEqual([
      'beauty-grooming', 'home-property', 'technology-digital', 'african-traditional',
      'fashion-textile-services', 'automotive', 'events-entertainment', 'food-catering',
      'education-skills', 'health-wellness', 'professional-business', 'transport-moving',
      'kids-family', 'pets-animal-care', 'creative-media', 'cleaning-hygiene',
      'agriculture-outdoor', 'lifestyle-personal-assistance',
    ]);
    expect(new Set(DISCOVERY_MARKETS.map((market) => market.category.toLowerCase())).size).toBe(18);
  });

  it('uses unique subcategory slugs and includes all 173 Moodboard subcategories', () => {
    const all = Object.values(DISCOVERY_SUBCATEGORIES).flat();
    const slugs = all.map((subcategory) => subcategory.id);
    expect(Object.keys(DISCOVERY_SUBCATEGORIES)).toHaveLength(18);
    expect(all.length).toBe(173);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(getSubcategories('technology-digital').map((item) => item.id)).toContain('website-design');
    expect(getSubcategories('technology-digital').map((item) => item.id)).toContain('web-development');
    expect(getSubcategories('african-traditional').map((item) => item.id)).toContain('traditional-wear-design-and-made-to-measure-manufacturing');
    expect(getSubcategories('african-traditional').map((item) => item.id)).toContain('handiwork');
  });

  it('treats commissioned making and alterations as services, not ready-made goods', () => {
    const african = getSubcategories('african-traditional').map((item) => item.title.toLowerCase()).join(' ');
    const fashion = getSubcategories('fashion-textile-services').map((item) => item.title.toLowerCase()).join(' ');
    expect(african).toContain('traditional tailoring');
    expect(african).toContain('traditional wear design and made to measure manufacturing');
    expect(fashion).toContain('clothing alterations');
    expect(fashion).toContain('garment construction');
    expect(DISCOVERY_MARKETS.some((market) => /pharmaceutical|digital products|hobbies & collecting/i.test(market.category))).toBe(false);
  });

  it('keeps an 8×8 Moodboard manifest of unique subcategories only', () => {
    expect(MOODBOARD_TILE_MANIFEST).toHaveLength(64);
    expect(MOODBOARD_TILE_MANIFEST.every((entry) => Boolean(entry.subcategorySlug))).toBe(true);
    expect(new Set(MOODBOARD_TILE_MANIFEST.map((entry) => entry.key)).size).toBe(64);
    expect(new Set(MOODBOARD_TILE_MANIFEST.map((entry) => entry.item.image)).size).toBe(64);
    expect(new Set(MOODBOARD_TILE_MANIFEST.map((entry) => entry.categorySlug + ':' + entry.subcategorySlug)).size).toBe(64);
    expect(MOODBOARD_TILE_MANIFEST.map((entry) => entry.position)).toEqual(
      Array.from({ length: 64 }, (_, index) => ({ row: Math.floor(index / 8), column: index % 8 })),
    );
    expect(MOODBOARD_TILE_MANIFEST.every((entry) =>
      entry.destination.categorySlug === entry.categorySlug &&
      entry.destination.kind === 'subcategory' &&
      entry.destination.subcategorySlug === entry.subcategorySlug &&
      entry.item.category === getMarketById(entry.categorySlug)?.category &&
      entry.item.title.length > 0
    )).toBe(true);
  });

  it('uses canonical slugs without legacy goods-category aliases', () => {
    expect(getDiscoveryCategorySlug('home-property')).toBe('home-property');
    expect(getMarketById('pharmaceuticals')).toBeUndefined();
    expect(getMarketById('technology-digital')?.category).toBe('Technology & Digital');
  });

  it('seeds the Moodboard category and subcategory catalogue in the reset migration', () => {
    const migration = readFileSync(resolve(process.cwd(), 'database/migrations/20261231_001_moodboard_taxonomy_and_super_admin_foundation.sql'), 'utf8');
    const categoryStart = migration.indexOf('INSERT INTO public.moodboard_categories');
    const subcategoryStart = migration.indexOf('INSERT INTO public.moodboard_subcategories');
    const storageStart = migration.indexOf('INSERT INTO storage.buckets');
    expect(categoryStart).toBeGreaterThanOrEqual(0);
    expect(subcategoryStart).toBeGreaterThan(categoryStart);
    expect(storageStart).toBeGreaterThan(subcategoryStart);
    const categorySeed = migration.slice(categoryStart, subcategoryStart);
    const subcategorySeed = migration.slice(subcategoryStart, storageStart);
    expect(categorySeed.match(/^\s+\('/gm)).toHaveLength(18);
    expect(subcategorySeed.match(/^\s+\('/gm)).toHaveLength(173);
    expect(migration).toContain('moodboard_categories_public_read');
    expect(migration).toContain('moodboard_subcategories_public_read');
    expect(migration).not.toContain('provider_onboarding_enabled');
    expect(migration).not.toContain('service_taxonomy_categories');

  });
});
