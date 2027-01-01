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

  it('uses unique subcategory slugs and includes all 183 Moodboard subcategories', () => {
    const all = Object.values(DISCOVERY_SUBCATEGORIES).flat();
    const slugs = all.map((subcategory) => subcategory.id);
    expect(Object.keys(DISCOVERY_SUBCATEGORIES)).toHaveLength(18);
    expect(all.length).toBe(183);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(getSubcategories('technology-digital').map((item) => item.id)).toContain('website-design');
    expect(getSubcategories('technology-digital').map((item) => item.id)).toContain('web-development');
    expect(getSubcategories('education-skills').map((item) => item.id)).toContain('cooking-lessons');
    expect(getSubcategories('food-catering').map((item) => item.id)).not.toContain('food-preparation-classes');
    expect(getSubcategories('african-traditional').map((item) => item.id)).toContain('traditional-wear-design-and-made-to-measure-manufacturing');
    expect(getSubcategories('african-traditional').map((item) => item.id)).not.toContain('handyman-services');
    expect(getSubcategories('african-traditional').map((item) => item.id)).not.toContain('handiwork');
    const homeTrades = getSubcategories('home-property').map((item) => item.id);
    expect(homeTrades).toHaveLength(23);
    expect(homeTrades).toEqual(expect.arrayContaining([
      'bricklaying-and-blockwork',
      'internal-wall-construction',
      'drywall-and-partitioning',
      'plastering-and-skimming',
      'tiling-and-regrouting',
      'screeding-and-floor-levelling',
      'flooring-installation-and-repair',
      'concrete-and-foundations',
      'building-renovations-and-extensions',
      'demolition-and-rubble-removal',
      'ceilings-and-insulation',
      'glazing-and-aluminium',
    ]));
  });

  it('treats commissioned making and alterations as services, not ready-made goods', () => {
    const african = getSubcategories('african-traditional').map((item) => item.title.toLowerCase()).join(' ');
    const fashion = getSubcategories('fashion-textile-services').map((item) => item.title.toLowerCase()).join(' ');
    expect(african).toContain('traditional tailoring');
    expect(african).toContain('cultural wear design & tailoring');
    expect(african).toContain('custom beadwork');
    expect(african).not.toContain('handyman');
    expect(african).not.toContain('handiwork');
    expect(getMarketById('african-traditional')?.category).toBe('Culture');
    expect(getSubcategories('african-traditional')).toHaveLength(9);
    expect(fashion).toContain('clothing alterations');
    expect(fashion).toContain('garment construction');
    expect(DISCOVERY_MARKETS.some((market) => /pharmaceutical|digital products|hobbies & collecting/i.test(market.category))).toBe(false);
  });

  it('keeps every customer-facing subcategory title concise and service-only', () => {
    const all = Object.values(DISCOVERY_SUBCATEGORIES).flat();
    expect(all.every((item) => item.title.trim().length <= 60)).toBe(true);
    expect(all.some((item) => /[.!?]$/.test(item.title.trim()))).toBe(false);
    expect(all.some((item) => /\b(products?|goods?|retail|storefront|inventory|ready[- ]made|for sale|stock)\b/i.test(item.title))).toBe(false);
    expect(getSubcategories('african-traditional').every((item) =>
      /commission|tailor|styling|consulting|preparation|beadwork|textile|ceremony/i.test(item.title)
    )).toBe(true);
  });

  it('keeps an 8×8 Moodboard manifest with distinct imagery and category destinations', () => {
    expect(MOODBOARD_TILE_MANIFEST).toHaveLength(64);
    expect(MOODBOARD_TILE_MANIFEST.filter((entry) => !entry.subcategorySlug)).toHaveLength(18);
    expect(MOODBOARD_TILE_MANIFEST.filter((entry) => entry.subcategorySlug)).toHaveLength(46);
    expect(new Set(MOODBOARD_TILE_MANIFEST.map((entry) => entry.key)).size).toBe(64);
    expect(new Set(MOODBOARD_TILE_MANIFEST.map((entry) => entry.item.image)).size).toBe(64);
    expect(MOODBOARD_TILE_MANIFEST.map((entry) => entry.position)).toEqual(
      Array.from({ length: 64 }, (_, index) => ({ row: Math.floor(index / 8), column: index % 8 })),
    );
    expect(MOODBOARD_TILE_MANIFEST.every((entry) =>
      entry.destination.categorySlug === entry.categorySlug &&
      entry.destination.kind === (entry.subcategorySlug ? 'subcategory' : 'category') &&
      entry.destination.subcategorySlug === entry.subcategorySlug
    )).toBe(true);
  });

  it('uses canonical slugs without legacy goods-category aliases', () => {
    expect(getDiscoveryCategorySlug('home-property')).toBe('home-property');
    expect(getMarketById('pharmaceuticals')).toBeUndefined();
    expect(getMarketById('technology-digital')?.category).toBe('Technology & Digital');
  });

  it('renders Moodboard tiles from bundled taxonomy when the optional database overlay fails', () => {
    const moodboard = [
      readFileSync(resolve(process.cwd(), 'src/systems/homepage/discover/moodboard/KineticMoodboard.tsx'), 'utf8'),
      readFileSync(resolve(process.cwd(), 'src/systems/homepage/discover/moodboard/hooks/useMoodboardTaxonomy.ts'), 'utf8'),
    ].join('\n');
    expect(moodboard).toContain('useState<MoodboardItem[]>(DISCOVERY_MARKETS)');
    expect(moodboard).toContain('DISCOVERY_SUBCATEGORIES');
    expect(moodboard).toContain("fetch('/api/moodboard-taxonomy'");
    expect(moodboard).toContain('bundled taxonomy remains complete when optional metadata is unavailable.');
    expect(moodboard).not.toContain('/api/marketplace-discovery-tiles');
    expect(moodboard).not.toContain('Service discovery is temporarily unavailable');
    const compatibilityEntry = readFileSync(resolve(process.cwd(), 'src/systems/homepage/discover/KineticMoodboard.tsx'), 'utf8');
    expect(compatibilityEntry).toContain('MOODBOARD_SUBCATEGORY_TILE_MANIFEST');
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
    const expansionMigration = readFileSync(resolve(process.cwd(), 'database/migrations/20261231_004_expand_home_property_service_taxonomy.sql'), 'utf8');
    expect(expansionMigration.match(/^  \('/gm)).toHaveLength(12);
    expect(migration).toContain('moodboard_categories_public_read');
    expect(migration).toContain('moodboard_subcategories_public_read');
    expect(migration).not.toContain('provider_onboarding_enabled');
    expect(migration).not.toContain('service_taxonomy_categories');
    const serviceCleanup = readFileSync(resolve(process.cwd(), 'database/migrations/20261231_006_service_only_taxonomy_cleanup.sql'), 'utf8');
    const boundaryCleanup = readFileSync(resolve(process.cwd(), 'database/migrations/20261231_007_refine_service_taxonomy_boundaries.sql'), 'utf8');
    expect(serviceCleanup).toContain("name = 'Culture'");
    expect(serviceCleanup).toContain("'handyman-services'");
    expect(serviceCleanup).toContain("'handiwork'");
    expect(boundaryCleanup).toContain("'Beauty Therapy'");
    expect(boundaryCleanup).toContain("'Farm Fencing'");
    expect(boundaryCleanup).toContain("'Personal Shopping Assistance'");
    const cookingMove = readFileSync(resolve(process.cwd(), 'database/migrations/20261231_008_move_cooking_lessons_to_education.sql'), 'utf8');
    expect(cookingMove).toContain("'cooking-lessons'");
    const homeTaxonomySync = readFileSync(resolve(process.cwd(), 'database/migrations/20261231_009_sync_home_property_service_taxonomy.sql'), 'utf8');
    expect(homeTaxonomySync).toContain("'bricklaying-and-blockwork'");
    expect(homeTaxonomySync).toContain("'glazing-and-aluminium'");
    expect(homeTaxonomySync.match(/\('(?:bricklaying|internal-wall|drywall|plastering|tiling|screeding|flooring|concrete|building|demolition|ceilings|glazing)[^']*'/g)).toHaveLength(12);
    for (const slug of [
      'bricklaying-and-blockwork', 'internal-wall-construction', 'drywall-and-partitioning',
      'plastering-and-skimming', 'tiling-and-regrouting', 'screeding-and-floor-levelling',
      'flooring-installation-and-repair', 'concrete-and-foundations',
      'building-renovations-and-extensions', 'demolition-and-rubble-removal',
      'ceilings-and-insulation', 'glazing-and-aluminium',
    ]) {
      expect(homeTaxonomySync).toContain(`('${slug}'`);
    }
    expect(cookingMove).toContain("old_subcategory.slug = 'food-preparation-classes'");

  });
});
