import { useCallback, useState } from 'react';
import type { MoodboardItem } from '../model/moodboard.types';

function readSavedDiscoveryIds(): string[] {
  try {
    const stored = localStorage.getItem('simatu-saved-discoveries');
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(parsed)) return [];
    // Migrate the previous object-snapshot format without losing saved categories.
    return [...new Set(parsed.map((entry) =>
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object' && 'id' in entry && typeof entry.id === 'string'
          ? entry.id
          : null
    ).filter((id): id is string => Boolean(id)))];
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
  const [savedDiscoveryIds, setSavedDiscoveryIds] = useState<string[]>(readSavedDiscoveryIds);
  const [recentCategoryNames, setRecentCategoryNames] = useState<string[]>(readRecentCategories);

  const recordVisitedCategory = useCallback((category: string) => {
    setRecentCategoryNames((current) => {
      const next = [category, ...current.filter((name) => name !== category)].slice(0, 50);
      try { localStorage.setItem('simatu-recent-discovery-categories', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const toggleSavedDiscovery = useCallback((item: MoodboardItem) => {
    setSavedDiscoveryIds((current) => {
      const next = current.includes(item.id)
        ? current.filter((id) => id !== item.id)
        : [...current, item.id];
      try { localStorage.setItem('simatu-saved-discoveries', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  return { savedDiscoveryIds, recentCategoryNames, recordVisitedCategory, toggleSavedDiscovery };
}
