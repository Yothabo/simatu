import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { clampMoodboardPosition, parseMoodboardPosition } from '../../kinetic-moodboard-physics';
import { MOODBOARD_RETURN_POSITION_KEY } from './useMoodboardNavigation';

interface UseMoodboardViewportOptions {
  positionRef: MutableRefObject<{ x: number; y: number }>;
  boardWidth: number;
  boardHeight: number;
  decorativeOnly: boolean;
}

export function useMoodboardViewport({
  positionRef, boardWidth, boardHeight, decorativeOnly,
}: UseMoodboardViewportOptions) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const boundsRef = useRef({ x: 0, y: 0 });
  const transformOriginRef = useRef('');
  const restorePositionRef = useRef<{ x: number; y: number } | null>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });

  const applyPosition = useCallback((x: number, y: number) => {
    const minX = Math.min(0, viewport.width - boardWidth);
    const minY = Math.min(0, viewport.height - boardHeight);
    const boundedX = Math.min(0, Math.max(minX, x));
    const boundedY = Math.min(0, Math.max(minY, y));
    const overX = x > 0 ? x : x < minX ? minX - x : 0;
    const overY = y > 0 ? y : y < minY ? minY - y : 0;
    const stretchX = 1 + Math.min(0.12, (overX * 0.22) / Math.max(1, viewport.width));
    const stretchY = 1 + Math.min(0.12, (overY * 0.22) / Math.max(1, viewport.height));
    positionRef.current = { x, y };
    if (boardRef.current) {
      const originX = x > 0 ? 'left' : x < minX ? 'right' : 'center';
      const originY = y > 0 ? 'top' : y < minY ? 'bottom' : 'center';
      const nextOrigin = `${originX} ${originY}`;
      if (transformOriginRef.current !== nextOrigin) {
        boardRef.current.style.transformOrigin = nextOrigin;
        transformOriginRef.current = nextOrigin;
      }
      boardRef.current.style.transform = `translate3d(${boundedX}px,${boundedY}px,0) scale(${stretchX},${stretchY})`;
    }
  }, [boardWidth, boardHeight, viewport.width, viewport.height, positionRef]);

  useEffect(() => {
    if (decorativeOnly) return;
    try {
      const saved = sessionStorage.getItem(MOODBOARD_RETURN_POSITION_KEY);
      const position = parseMoodboardPosition(saved);
      if (position) restorePositionRef.current = position;
      else if (saved) sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY);
    } catch {
      // Session storage can be unavailable in restricted browsing contexts.
    }
  }, [decorativeOnly]);

  useEffect(() => {
    const savedPosition = restorePositionRef.current;
    if (!savedPosition || !viewport.width || !viewport.height) return;
    const restoredPosition = clampMoodboardPosition(savedPosition, viewport, {
      width: boardWidth,
      height: boardHeight,
    });
    applyPosition(restoredPosition.x, restoredPosition.y);
    restorePositionRef.current = null;
    try { sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY); } catch {}
  }, [viewport.width, viewport.height, applyPosition, boardWidth, boardHeight]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = { width: entry.contentRect.width, height: entry.contentRect.height };
      setViewport((current) => current.width === next.width && current.height === next.height ? current : next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    boundsRef.current = {
      x: Math.min(0, viewport.width - boardWidth),
      y: Math.min(0, viewport.height - boardHeight),
    };
    applyPosition(positionRef.current.x, positionRef.current.y);
  }, [applyPosition, boardWidth, boardHeight, viewport.width, viewport.height, positionRef]);

  return { viewportRef, boardRef, boundsRef, viewport, applyPosition };
}
