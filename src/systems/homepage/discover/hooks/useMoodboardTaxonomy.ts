import { useEffect, useState } from 'react';
import type { MoodboardItem } from '../model/moodboard.types';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from '../discovery-taxonomy';
import type { DiscoverySubcategory } from '../discovery-taxonomy';

type MoodboardCategory = (typeof DISCOVERY_MARKETS)[number];
type MoodboardSubcategories = Record<string, DiscoverySubcategory[]>;

/**
 * Local taxonomy is always the synchronous source of truth.
 * Remote metadata only decorates it and is never required for rendering.
 */
export function useMoodboardTaxonomy(enabled: boolean) {
  const [marketItems, setMarketItems] = useState<MoodboardCategory[]>(DISCOVERY_MARKETS);
  const [marketSubcategories, setMarketSubcategories] = useState<MoodboardSubcategories>(DISCOVERY_SUBCATEGORIES);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    fetch('/api/moodboard-taxonomy', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Optional Moodboard metadata unavailable');
        const data = await response.json();
        if (!Array.isArray(data.categories) || !Array.isArray(data.subcategories) || cancelled) return;

        const categoryBySlug = new Map(data.categories.map((item: any) => [String(item.slug || ''), item]));
        setMarketItems(DISCOVERY_MARKETS.map((fallback) => {
          const item = categoryBySlug.get(fallback.id) as any;
          return item ? {
            ...fallback,
            category: String(item.name || fallback.category),
            title: String(item.description || fallback.title),
            image: String(item.image_url || fallback.image),
            imageJxl: item.image_jxl_url || fallback.imageJxl,
            alt: String(item.image_alt_text || fallback.alt),
          } : fallback;
        }));

        const subcategoriesByCategory = new Map<string, any[]>();
        for (const item of data.subcategories) {
          const key = String(item.category_slug || '');
          if (!key) continue;
          const entries = subcategoriesByCategory.get(key) || [];
          entries.push(item);
          subcategoriesByCategory.set(key, entries);
        }

        setMarketSubcategories(Object.fromEntries(DISCOVERY_MARKETS.map((category) => {
          const apiBySlug = new Map((subcategoriesByCategory.get(category.id) || []).map((item: any) => [String(item.slug || ''), item]));
          const entries = (DISCOVERY_SUBCATEGORIES[category.id] || []).map((fallback) => {
            const item = apiBySlug.get(fallback.id) as any;
            return item ? {
              ...fallback,
              title: String(item.name || fallback.title),
              description: String(item.description || fallback.description),
              image: String(item.image_url || fallback.image),
              imageJxl: item.image_jxl_url || fallback.imageJxl,
              alt: String(item.image_alt_text || fallback.alt),
            } : fallback;
          });
          return [category.id, entries];
        })));
      })
      .catch(() => {
        // Bundled taxonomy remains complete when optional metadata is unavailable.
      });

    return () => { cancelled = true; };
  }, [enabled]);

  return { marketItems, marketSubcategories };
}
