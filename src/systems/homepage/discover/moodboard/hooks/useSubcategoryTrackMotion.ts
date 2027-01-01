import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';

export function useSubcategoryTrackMotion() {
  const motionRef = useRef<{ scrollLeft: number; resetTimer: ReturnType<typeof setTimeout> | null }>({
    scrollLeft: 0,
    resetTimer: null,
  });

  const onScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    const track = event.currentTarget;
    const motion = motionRef.current;
    const delta = track.scrollLeft - motion.scrollLeft;
    motion.scrollLeft = track.scrollLeft;
    if (Math.abs(delta) < 0.5) return;

    const stretch = 1 + Math.min(0.085, Math.abs(delta) * 0.0015);
    const origin = delta > 0 ? 'left center' : 'right center';
    Array.from(track.children).forEach((child) => {
      const cell = child as HTMLElement;
      cell.style.transformOrigin = origin;
      cell.style.transform = `scaleX(${stretch})`;
    });

    if (motion.resetTimer !== null) clearTimeout(motion.resetTimer);
    motion.resetTimer = setTimeout(() => {
      Array.from(track.children).forEach((child) => {
        (child as HTMLElement).style.transform = 'scaleX(1)';
      });
      motion.resetTimer = null;
    }, 90);
  }, []);

  useEffect(() => () => {
    if (motionRef.current.resetTimer !== null) clearTimeout(motionRef.current.resetTimer);
  }, []);

  return onScroll;
}
