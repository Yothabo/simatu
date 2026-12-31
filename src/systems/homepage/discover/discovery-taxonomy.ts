import type { MoodboardItem } from './KineticMoodboard';
import {
  DISCOVERY_MARKETS,
  DISCOVERY_SUBCATEGORIES,
} from '../../../domain/marketplace/service-taxonomy';
export { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from '../../../domain/marketplace/service-taxonomy';
export type { DiscoverySubcategory } from '../../../domain/marketplace/service-taxonomy';

export const getMarketById = (id: string) => DISCOVERY_MARKETS.find((market) => market.id === id || market.category.toLowerCase().replace(/[^a-z0-9]+/g, '-') === id);
export const getSubcategories = (marketId: string) => DISCOVERY_SUBCATEGORIES[marketId] || [];

export type MoodboardDestination = { kind: 'category' | 'subcategory'; categorySlug: string; subcategorySlug?: string };
export type MoodboardManifestEntry = { key: string; categorySlug: string; subcategorySlug?: string; position: { row: number; column: number }; shape: { rows: number; columns: number }; destination: MoodboardDestination; item: MoodboardItem };
export const DISCOVERY_CATEGORY_SLUG_BY_ID: Readonly<Record<string, string>> = {};
export const getDiscoveryCategorySlug = (marketId: string) => marketId;
export const MOODBOARD_TILE_COUNT = 64;

const subcategoryEntries: Array<{ key: string; categorySlug: string; subcategorySlug: string; item: MoodboardItem }> = DISCOVERY_MARKETS.flatMap((market) => (DISCOVERY_SUBCATEGORIES[market.id] || []).map((subcategory) => ({
  key: `${market.id}-${subcategory.id}`, categorySlug: market.id, subcategorySlug: subcategory.id,
  item: { id: `${market.id}-${subcategory.id}`, image: subcategory.image, alt: subcategory.alt, category: market.category, title: subcategory.title },
})));
const selectedSubcategories: typeof subcategoryEntries = [];
const selectedSubcategoryKeys = new Set<string>();
for (let round = 0; selectedSubcategories.length < MOODBOARD_TILE_COUNT; round += 1) {
  let foundInRound = false;
  for (const market of DISCOVERY_MARKETS) {
    const subcategory = DISCOVERY_SUBCATEGORIES[market.id]?.[round];
    if (!subcategory) continue;
    const key = `${market.id}-${subcategory.id}`;
    if (selectedSubcategoryKeys.has(key)) continue;
    const entry = subcategoryEntries.find((candidate) => candidate.key === key);
    if (!entry) continue;
    selectedSubcategoryKeys.add(key);
    selectedSubcategories.push(entry);
    foundInRound = true;
    if (selectedSubcategories.length >= MOODBOARD_TILE_COUNT) break;
  }
  if (!foundInRound) break;
}
export const MOODBOARD_TILE_MANIFEST: ReadonlyArray<MoodboardManifestEntry> = selectedSubcategories.map((entry, index) => {
  const position = { row: Math.floor(index / 8), column: index % 8 };
  const shape = { rows: 1, columns: 1 };
  const destination: MoodboardDestination = { kind: entry.subcategorySlug ? 'subcategory' : 'category', categorySlug: entry.categorySlug, ...(entry.subcategorySlug ? { subcategorySlug: entry.subcategorySlug } : {}) };
  return { ...entry, position, shape, destination, item: { ...entry.item, position, shape, destination } };
});
