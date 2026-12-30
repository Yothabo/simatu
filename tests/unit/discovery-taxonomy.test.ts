import { readFileSync } from 'node:fs';
import path from 'node:path';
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

describe('service marketplace discovery taxonomy', () => {
  it('exposes the exact 18 canonical service categories in the approved order', () => {
    expect(DISCOVERY_MARKETS.map((market) => market.id)).toEqual([
      'beauty-grooming', 'home-property', 'technology-digital', 'african-traditional',
      'fashion-textile-services', 'automotive', 'events-entertainment', 'food-catering',
      'education-skills', 'health-wellness', 'professional-business', 'transport-moving',
      'kids-family', 'pets-animal-care', 'creative-media', 'cleaning-hygiene',
      'agriculture-outdoor', 'lifestyle-personal-assistance',
    ]);
    expect(new Set(DISCOVERY_MARKETS.map((market) => market.category.toLowerCase())).size).toBe(18);
  });

  it('uses unique service subcategory slugs and includes all approved category subcategories', () => {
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

  it('seeds the same canonical 18-category service taxonomy idempotently in SQL', () => {
    const migration = readFileSync(resolve(process.cwd(), 'database/migrations/20261230_001_service_provider_taxonomy_and_capabilities.sql'), 'utf8');
    expect(migration.match(/\('(?:beauty-grooming|home-property|technology-digital|african-traditional|fashion-textile-services|automotive|events-entertainment|food-catering|education-skills|health-wellness|professional-business|transport-moving|kids-family|pets-animal-care|creative-media|cleaning-hygiene|agriculture-outdoor|lifestyle-personal-assistance)'/g)).toHaveLength(36);
    expect(migration).toContain('ON CONFLICT (slug) DO UPDATE');
    expect(migration).toContain('provider_onboarding_enabled');
    expect(migration).toContain('service_publishing_enabled');
    expect(migration).toContain('booking_request_enabled');
    expect(migration).toContain('waitlist_enabled');
    expect(migration).toContain('negotiation_enabled');
    expect(migration).toContain('NOT VALID');
    expect(migration).toContain('VALIDATE CONSTRAINT provider_services_service_category_fkey');
    expect(migration).toContain('provider_services_service_taxonomy_published_idx');
    expect(migration).toContain('IF v_category_changed AND NOT category_row.provider_onboarding_enabled THEN');
    expect(migration).toContain('Closing onboarding blocks new category selections');
    expect(migration).not.toContain('NOT category_row.booking_request_enabled');
    expect(migration).not.toContain('NOT subcategory_row.booking_request_enabled');
    expect(migration).toContain('v_status_changed OR v_category_changed OR v_subcategory_changed');
    expect(migration).toContain('provider_service_prices_active_discovery_idx');
    expect(migration).toContain('CREATE OR REPLACE FUNCTION public.enforce_service_booking_request_capability()');
    expect(migration).toContain('END $$;');
    const categoryTable = migration.slice(
      migration.indexOf('CREATE TABLE IF NOT EXISTS public.service_taxonomy_categories'),
      migration.indexOf('CREATE TABLE IF NOT EXISTS public.service_taxonomy_subcategories'),
    );
    const subcategoryTable = migration.slice(
      migration.indexOf('CREATE TABLE IF NOT EXISTS public.service_taxonomy_subcategories'),
      migration.indexOf('CREATE INDEX IF NOT EXISTS service_taxonomy_subcategories_category_order_idx'),
    );
    for (const capability of [
      'discovery_visible',
      'provider_onboarding_enabled',
      'service_publishing_enabled',
      'booking_request_enabled',
      'waitlist_enabled',
      'negotiation_enabled',
    ]) {
      expect(categoryTable).toMatch(new RegExp(`\\b${capability} BOOLEAN NOT NULL DEFAULT FALSE`));
      expect(subcategoryTable).toMatch(new RegExp(`\\b${capability} BOOLEAN NOT NULL DEFAULT FALSE`));
    }
    const categoryConflict = migration.slice(
      migration.indexOf('ON CONFLICT (slug) DO UPDATE'),
      migration.indexOf('WITH categories(slug,subcategories)'),
    );
    const subcategoryConflict = migration.slice(
      migration.indexOf('ON CONFLICT (slug) DO UPDATE', migration.indexOf('WITH categories(slug,subcategories)')),
      migration.indexOf('CREATE OR REPLACE FUNCTION public.enforce_service_taxonomy_eligibility'),
    );
    for (const capability of [
      'discovery_visible',
      'provider_onboarding_enabled',
      'service_publishing_enabled',
      'booking_request_enabled',
      'waitlist_enabled',
      'negotiation_enabled',
    ]) {
      expect(categoryConflict).not.toMatch(new RegExp(`\\b${capability}\\s*=`));
      expect(subcategoryConflict).not.toMatch(new RegExp(`\\b${capability}\\s*=`));
    }

    expect(migration).not.toContain('END $;');
    expect(migration).toContain('REVOKE ALL ON TABLE public.service_taxonomy_categories');
    expect(migration).toContain('"handyman-services"');
    const categorySeedStart = migration.indexOf('WITH categories(slug,name,description,sort_order,subcategories)');
    const subcategorySeedStart = migration.indexOf('WITH categories(slug,subcategories)');
    const subcategoryInsertStart = migration.indexOf('INSERT INTO public.service_taxonomy_subcategories', subcategorySeedStart);
    const parseSeed = (section: string) => [...section.matchAll(/^\s*\('([^']+)',(?:'[^']*','[^']*',\d+,)?\s*'(\[[^\n]*\])'::jsonb\),?$/gm)]
      .map((match) => [match[1], JSON.parse(match[2])]);
    const categorySeed = parseSeed(migration.slice(categorySeedStart, subcategorySeedStart));
    const subcategorySeed = parseSeed(migration.slice(subcategorySeedStart, subcategoryInsertStart));
    expect(categorySeed).toEqual(subcategorySeed);
    expect(subcategorySeed.reduce((total, entry) => total + (entry[1] as string[]).length, 0)).toBe(173);
  });
});
