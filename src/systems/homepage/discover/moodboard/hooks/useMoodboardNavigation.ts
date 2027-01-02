import { useCallback, useEffect, useState } from 'react';
import type { MutableRefObject, RefObject } from 'react';
import type { MoodboardItem } from '../model/moodboard.types';
import { serializeMoodboardPosition } from '../../kinetic-moodboard-physics';

export const MOODBOARD_RETURN_POSITION_KEY = 'simatu-discover-return';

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
  // Category IDs are canonical navigation state. Display names can change when
  // optional taxonomy metadata loads and must never control category identity.
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const [carouselEntrySubcategory, setCarouselEntrySubcategory] = useState<string | null>(null);

  useEffect(() => {
    subcategoryScrollTopRef.current = 0;
    if (subcategoryContentRef.current) subcategoryContentRef.current.scrollTop = 0;
  }, [selectedSubcategory, subcategoryContentRef, subcategoryScrollTopRef]);

  const selectCategory = useCallback((categoryId: string) => {
    if (!selectedCategory && categoryId) {
      const position = { ...positionRef.current };
      categoryReturnPositionRef.current = position;
      try {
        sessionStorage.setItem(MOODBOARD_RETURN_POSITION_KEY, serializeMoodboardPosition(position));
      } catch {
        // In-memory restoration remains available when session storage is blocked.
      }
    }
    setSelectedCategory(categoryId);
    setSelectedSubcategory(null);
    setCarouselEntrySubcategory(null);
  }, [categoryReturnPositionRef, positionRef, selectedCategory]);

  // Category selection is local UI state, not a browser-history entry. Route
  // transitions (including Saved -> Moodboard) remain exclusively React Router's job.
  const returnToMoodboard = useCallback(() => {
    setSelectedCategory(null);
    setSelectedSubcategory(null);
    setCarouselEntrySubcategory(null);
    try { sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY); } catch {}
  }, []);

  const openDiscovery = useCallback((item: MoodboardItem) => {
    const categoryId = item.destination?.categorySlug || item.id;
    recordVisitedCategory(item.category);
    selectCategory(categoryId);
    const subcategoryId = item.destination?.subcategorySlug || null;
    setCarouselEntrySubcategory(subcategoryId);
    setSelectedSubcategory(subcategoryId);
  }, [recordVisitedCategory, selectCategory]);

  useEffect(() => {
    if (!selectedCategory || adminMode) return;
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
    window.addEventListener('keydown', handleKeyboard);
    return () => window.removeEventListener('keydown', handleKeyboard);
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
