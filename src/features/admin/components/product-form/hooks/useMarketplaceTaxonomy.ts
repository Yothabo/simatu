import { useEffect, useMemo, useState } from 'react';
import type { CategoryOption } from '../types';

type MarketplaceSubcategory = {
  id: string;
  slug: string;
  name: string;
  category_slug: string;
  category_name: string;
};

type MarketplaceCategory = { slug: string; name: string };

export function useMarketplaceTaxonomy(
  enabled: boolean,
  _storefront: string,
  selectedCategorySlug: string | null,
  selectedSubcategoryId: string | null,
) {
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [items, setItems] = useState<MarketplaceSubcategory[]>([]);
  const [isLoadingMarketplaceTaxonomy, setIsLoadingMarketplaceTaxonomy] = useState(true);
  const [marketplaceTaxonomyError, setMarketplaceTaxonomyError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoadingMarketplaceTaxonomy(true);
      setMarketplaceTaxonomyError(null);
      try {
        const response = await fetch('/api/marketplace-subcategories', {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Marketplace taxonomy unavailable.');

        const subcategories = Array.isArray(data.subcategories)
          ? data.subcategories as MarketplaceSubcategory[]
          : [];
        const categoryMap = new Map<string, MarketplaceCategory>();
        for (const item of subcategories) {
          if (item.category_slug && item.category_name) {
            categoryMap.set(item.category_slug, {
              slug: item.category_slug,
              name: item.category_name,
            });
          }
        }

        if (!cancelled) {
          setItems(subcategories);
          setCategories(Array.from(categoryMap.values()));
        }
      } catch (error) {
        if (!cancelled) {
          setMarketplaceTaxonomyError(
            error instanceof Error ? error.message : 'Marketplace taxonomy unavailable.',
          );
        }
      } finally {
        if (!cancelled) setIsLoadingMarketplaceTaxonomy(false);
      }
    }

    if (enabled) void load();
    else setIsLoadingMarketplaceTaxonomy(false);

    return () => { cancelled = true; };
  }, [enabled]);

  const marketplaceCategoryOptions: CategoryOption[] = useMemo(
    () => categories.map((item) => ({ value: item.slug, label: item.name })),
    [categories],
  );
  const marketplaceSubcategoryOptions: CategoryOption[] = useMemo(
    () => items
      .filter((item) => !selectedCategorySlug || item.category_slug === selectedCategorySlug)
      .map((item) => ({ value: item.id, label: item.name })),
    [items, selectedCategorySlug],
  );
  const selectedSubcategoryCategorySlug =
    items.find((item) => item.id === selectedSubcategoryId)?.category_slug ?? null;

  return {
    marketplaceCategoryOptions,
    marketplaceSubcategoryOptions,
    isLoadingMarketplaceTaxonomy,
    marketplaceTaxonomyError,
    selectedSubcategoryCategorySlug,
  };
}
