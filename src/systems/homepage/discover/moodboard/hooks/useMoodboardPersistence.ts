import { useCallback, useState } from 'react';
import type { MoodboardItem } from '../model/moodboard.types';

function readSavedDiscoveries(): MoodboardItem[] {
  try {
    const stored = localStorage.getItem('simatu-saved-discoveries');
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed as MoodboardItem[] : [];
  } catch {
    return [];
  }
}

function readRecentCategories(): string[] {
  try {
    const stored = localStorage.getItem('simatu-recent-discovery-categories');
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
  } catch {
    return [];
  }
}

export function useMoodboardPersistence() {
  const [savedDiscoveries, setSavedDiscoveries] = useState<MoodboardItem[]>(readSavedDiscoveries);
  const [recentCategoryNames, setRecentCategoryNames] = useState<string[]>(readRecentCategories);

  const recordVisitedCategory = useCallback((category: string) => {
    setRecentCategoryNames((current) => {
      const next = [category, ...current.filter((name) => name !== category)].slice(0, 50);
      try { localStorage.setItem('simatu-recent-discovery-categories', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const toggleSavedDiscovery = useCallback((item: MoodboardItem) => {
    setSavedDiscoveries((current) => {
      const next = current.some((saved) => saved.id === item.id)
        ? current.filter((saved) => saved.id !== item.id)
        : [...current, item];
      try { localStorage.setItem('simatu-saved-discoveries', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  return { savedDiscoveries, recentCategoryNames, recordVisitedCategory, toggleSavedDiscovery };
}
