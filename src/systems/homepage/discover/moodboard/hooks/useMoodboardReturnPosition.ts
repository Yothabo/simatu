import { useEffect } from 'react';
import type { MutableRefObject } from 'react';
import { clampMoodboardPosition } from '../../kinetic-moodboard-physics';
import { MOODBOARD_RETURN_POSITION_KEY } from './useMoodboardNavigation';

interface UseMoodboardReturnPositionOptions {
  selectedCategory: string | null;
  categoryReturnPositionRef: MutableRefObject<{ x: number; y: number } | null>;
  viewport: { width: number; height: number };
  boardWidth: number;
  boardHeight: number;
  applyPosition: (x: number, y: number) => void;
  stopMotion: () => void;
}

export function useMoodboardReturnPosition({
  selectedCategory, categoryReturnPositionRef, viewport, boardWidth, boardHeight, applyPosition, stopMotion,
}: UseMoodboardReturnPositionOptions) {
  useEffect(() => {
    stopMotion();

    if (selectedCategory) {
      applyPosition(0, 0);
      return;
    }

    const returnPosition = categoryReturnPositionRef.current;
    categoryReturnPositionRef.current = null;
    if (returnPosition) {
      const restoredPosition = clampMoodboardPosition(returnPosition, viewport, {
        width: boardWidth,
        height: boardHeight,
      });
      applyPosition(restoredPosition.x, restoredPosition.y);
      try { sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY); } catch {}
    }
    // Preserve the current position when bounds change; restore only on an explicit return.
  }, [selectedCategory, applyPosition, stopMotion]);
}
