import { useCallback, useEffect, useState } from 'react';
import type { MutableRefObject, RefObject } from 'react';
import type { MoodboardItem } from '../model/moodboard.types';
import { serializeMoodboardPosition } from '../../kinetic-moodboard-physics';

export const MOODBOARD_RETURN_POSITION_KEY = 'simatu-discover-return';
const CATEGORY_HISTORY_STATE = 'simatuDiscoveryCategory';

interface UseMoodboardNavigationOptions {
  adminMode: boolean;
  positionRef: MutableRefObject<{ x: number; y: number }>;
  categoryReturnPositionRef: MutableRefObject<{ x: number; y: number } | null>;
  subcategoryScrollTopRef: MutableRefObject<number>;
  subcategoryContentRef: RefObject<HTMLDivElement>;
  recordVisitedCategory: (category: string) => void;
}

export function useMoodboardNavigation({
  adminMode,
  positionRef,
  categoryReturnPositionRef,
  subcategoryScrollTopRef,
  subcategoryContentRef,
  recordVisitedCategory,
}: UseMoodboardNavigationOptions) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const [carouselEntrySubcategory, setCarouselEntrySubcategory] = useState<string | null>(null);

  useEffect(() => {
    subcategoryScrollTopRef.current = 0;
    if (subcategoryContentRef.current) subcategoryContentRef.current.scrollTop = 0;
  }, [selectedSubcategory, subcategoryContentRef, subcategoryScrollTopRef]);

  const selectCategory = useCallback((category: string) => {
    if (!selectedCategory && category) {
      const position = { ...positionRef.current };
      categoryReturnPositionRef.current = position;
      try {
        sessionStorage.setItem(MOODBOARD_RETURN_POSITION_KEY, serializeMoodboardPosition(position));
      } catch {
        // In-memory restoration remains available when session storage is blocked.
      }
    }
    setSelectedCategory((current) => {
      if (!current && category) {
        window.history.pushState(
          { ...(window.history.state || {}), [CATEGORY_HISTORY_STATE]: true },
          '',
          window.location.href
        );
      }
      return category;
    });
    setSelectedSubcategory(null);
    setCarouselEntrySubcategory(null);
  }, [categoryReturnPositionRef, positionRef, selectedCategory]);

  const returnToMoodboard = useCallback(() => {
    if (selectedCategory && window.history.state?.[CATEGORY_HISTORY_STATE]) {
      window.history.back();
      return;
    }
    setSelectedCategory(null);
    try { sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY); } catch {}
  }, [selectedCategory]);

  const openDiscovery = useCallback((item: MoodboardItem) => {
    recordVisitedCategory(item.category);
    selectCategory(item.category);
    const subcategoryId = item.destination?.subcategorySlug || null;
    setCarouselEntrySubcategory(subcategoryId);
    setSelectedSubcategory(subcategoryId);
  }, [recordVisitedCategory, selectCategory]);

  useEffect(() => {
    if (!selectedCategory || adminMode) return;
    const handlePopState = () => {
      setSelectedCategory(null);
      setSelectedSubcategory(null);
    };
    const handleKeyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = Boolean(target && (
        target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      ));
      if (isTyping || (event.key !== 'Escape' && event.key !== 'Backspace')) return;
      event.preventDefault();
      returnToMoodboard();
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyboard);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyboard);
    };
  }, [selectedCategory, adminMode, returnToMoodboard]);

  return {
    selectedCategory,
    selectedSubcategory,
    carouselEntrySubcategory,
    setSelectedSubcategory,
    selectCategory,
    returnToMoodboard,
    openDiscovery,
  };
}
