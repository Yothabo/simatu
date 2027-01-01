import { useCallback } from 'react';
import type { MoodboardItem } from '../model/moodboard.types';

interface UseMoodboardCategoryActionsOptions {
  selectedCategoryItem?: MoodboardItem;
  toggleSavedDiscovery: (item: MoodboardItem) => void;
}

export function useMoodboardCategoryActions({ selectedCategoryItem, toggleSavedDiscovery }: UseMoodboardCategoryActionsOptions) {
  const toggleSelectedCategorySave = useCallback(() => {
    if (selectedCategoryItem) toggleSavedDiscovery(selectedCategoryItem);
  }, [selectedCategoryItem, toggleSavedDiscovery]);

  const shareSelectedCategory = useCallback(async () => {
    if (!selectedCategoryItem) return;
    const shareData = {
      title: selectedCategoryItem.category,
      text: `Explore ${selectedCategoryItem.category} services on Simatu.`,
      url: window.location.href,
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
    } catch {
      // A dismissed share sheet or unavailable clipboard should not interrupt discovery.
    }
  }, [selectedCategoryItem]);

  return { toggleSelectedCategorySave, shareSelectedCategory };
}
