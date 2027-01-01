import type { ServiceTaxonomyCategory as MoodboardItem } from '../../../../../domain/services/service-taxonomy';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES, MOODBOARD_TILE_COUNT } from '../../discovery-taxonomy';

export const MOODBOARD_SUBCATEGORY_TILE_MANIFEST: MoodboardItem[] = (() => {
  const selected: MoodboardItem[] = [];
  const selectedKeys = new Set<string>();
  const selectedTitles = new Set<string>();
  for (let round = 0; selected.length < MOODBOARD_TILE_COUNT; round += 1) {
    let foundInRound = false;
    for (const market of DISCOVERY_MARKETS) {
      const subcategory = DISCOVERY_SUBCATEGORIES[market.id]?.[round];
      if (!subcategory) continue;
      const key = `${market.id}-${subcategory.id}`;
      const titleKey = subcategory.title.trim().toLocaleLowerCase();
      if (selectedKeys.has(key) || selectedTitles.has(titleKey)) continue;
      selectedKeys.add(key);
      selectedTitles.add(titleKey);
      const index = selected.length;
      selected.push({
        id: key,
        image: subcategory.image,
        imageJxl: subcategory.imageJxl,
        alt: subcategory.alt,
        category: market.category,
        title: subcategory.title,
        position: { row: Math.floor(index / 8), column: index % 8 },
        shape: { rows: 1, columns: 1 },
        destination: { kind: 'subcategory', categorySlug: market.id, subcategorySlug: subcategory.id },
      });
      foundInRound = true;
      if (selected.length >= MOODBOARD_TILE_COUNT) break;
    }
    if (!foundInRound) break;
  }
  return selected;
})();
