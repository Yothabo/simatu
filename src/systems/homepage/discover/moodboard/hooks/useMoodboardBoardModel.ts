import { useMemo } from 'react';
import type { MoodboardItem } from '../model/moodboard.types';
import type { DiscoverySubcategory } from '../../../../../domain/services/service-taxonomy';
import { DISCOVERY_SUBCATEGORIES, MOODBOARD_TILE_COUNT } from '../../discovery-taxonomy';
import { MOODBOARD_SUBCATEGORY_TILE_MANIFEST } from '../data/moodboard-manifest';

interface UseMoodboardBoardModelOptions {
  items?: MoodboardItem[];
  marketItems: MoodboardItem[];
  marketSubcategories: Record<string, DiscoverySubcategory[]>;
  adminMode: boolean;
  selectedCategory: string | null;
  savedDiscoveries: MoodboardItem[];
  carouselEntrySubcategory: string | null;
  recentCategoryNames: string[];
  columns: number;
  tileWidth: number;
  tileHeight: number;
  gap: number;
}

export function useMoodboardBoardModel({
  items, marketItems, marketSubcategories, adminMode, selectedCategory,
  savedDiscoveries, carouselEntrySubcategory, recentCategoryNames,
  columns, tileWidth, tileHeight, gap,
}: UseMoodboardBoardModelOptions) {
  const sourceItems = items ?? marketItems;
  const boardTilePool = useMemo(() => {
    const subcategoryTiles = marketItems.flatMap((market) =>
      (marketSubcategories[market.id] || []).filter((subcategory) => Boolean(subcategory.image)).map((subcategory) => ({
        id: market.id + '-' + subcategory.id,
        image: subcategory.image,
        imageJxl: subcategory.imageJxl,
        alt: subcategory.alt,
        category: market.category,
        title: subcategory.title,
        destination: { kind: 'subcategory' as const, categorySlug: market.id, subcategorySlug: subcategory.id },
      } as MoodboardItem))
    );
    return [...sourceItems, ...subcategoryTiles];
  }, [sourceItems, marketItems, marketSubcategories]);

  const allTiles = useMemo(() => {
    if (items) return items;
    if (adminMode) return boardTilePool;
    const visibleCategories = new Set(marketItems.map((market) => market.id));
    return MOODBOARD_SUBCATEGORY_TILE_MANIFEST.filter((item) => {
      const categorySlug = item.destination?.categorySlug || '';
      return visibleCategories.has(categorySlug);
    }).map((item) => {
      const market = marketItems.find((entry) => entry.id === item.destination?.categorySlug);
      return market ? { ...item, category: market.category } : item;
    });
  }, [adminMode, boardTilePool, items, marketItems]);

  const homepageTiles = useMemo(() => allTiles.slice(0, MOODBOARD_TILE_COUNT), [allTiles]);
  const selectedCategoryItem = selectedCategory
    ? marketItems.find((market) => market.id === selectedCategory)
    : undefined;

  const tiles = useMemo(
    () => adminMode
      ? selectedCategory
        ? boardTilePool.filter((item) =>
            (item.destination?.categorySlug || marketItems.find((market) => market.category === item.category)?.id) === selectedCategory &&
            item.id !== selectedCategory
          )
        : marketItems
      : selectedCategory
        ? allTiles.filter((item) => (item.destination?.categorySlug || item.id) === selectedCategory)
        : allTiles.slice(0, MOODBOARD_TILE_COUNT),
    [adminMode, allTiles, boardTilePool, marketItems, selectedCategory]
  );

  const isSelectedCategorySaved = Boolean(
    selectedCategoryItem && savedDiscoveries.some((item) => item.id === selectedCategoryItem.id)
  );
  const selectedCategorySubcategories = selectedCategoryItem
    ? (marketSubcategories[selectedCategoryItem.id]?.length
      ? marketSubcategories[selectedCategoryItem.id]
      : (DISCOVERY_SUBCATEGORIES[selectedCategoryItem.id] || []))
    : [];
  const orderedSelectedCategorySubcategories = useMemo(() => {
    if (!carouselEntrySubcategory) return selectedCategorySubcategories;
    const entrySubcategory = selectedCategorySubcategories.find((item) => item.id === carouselEntrySubcategory);
    if (!entrySubcategory) return selectedCategorySubcategories;
    return [entrySubcategory, ...selectedCategorySubcategories.filter((item) => item.id !== carouselEntrySubcategory)];
  }, [selectedCategorySubcategories, carouselEntrySubcategory]);

  const recentCategories = useMemo(
    () => recentCategoryNames
      .map((name) => marketItems.find((market) => market.category === name))
      .filter((market): market is MoodboardItem => Boolean(market))
      .slice(0, 5),
    [recentCategoryNames, marketItems]
  );

  const homepageBoardTilesFallback = adminMode ? tiles : selectedCategory ? [] : homepageTiles;
  const hasFixedManifestLayout = !adminMode && !items && homepageBoardTilesFallback.length === MOODBOARD_TILE_COUNT;
  const boardColumns = hasFixedManifestLayout ? 8 : Math.max(1, Math.min(columns, homepageBoardTilesFallback.length));
  const boardRows = Math.ceil(homepageBoardTilesFallback.length / boardColumns);
  const boardWidth = boardColumns * tileWidth + (boardColumns - 1) * gap;
  const boardHeight = boardRows * tileHeight + (boardRows - 1) * gap;

  return {
    boardTilePool,
    allTiles,
    tiles,
    selectedCategoryItem,
    isSelectedCategorySaved,
    selectedCategorySubcategories,
    orderedSelectedCategorySubcategories,
    recentCategories,
    homepageBoardTilesFallback,
    boardColumns,
    boardRows,
    boardWidth,
    boardHeight,
  };
}
