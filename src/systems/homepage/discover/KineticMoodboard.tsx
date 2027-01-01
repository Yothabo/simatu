import './KineticMoodboard.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MoodboardItem } from './model/moodboard.types';
import { HAIR_SERVICE_TILES } from './data/hair-service-tiles';
import { MOODBOARD_SUBCATEGORY_TILE_MANIFEST } from './data/moodboard-manifest';
import SharedImage from '../../../shared/components/SharedImage';
import { advanceMoodboardMomentum, clampMoodboardPosition, parseMoodboardPosition, serializeMoodboardPosition } from './kinetic-moodboard-physics';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from './discovery-taxonomy';
import ServiceRequestComposer from './ServiceRequestComposer';

interface KineticMoodboardProps {
  items?: MoodboardItem[];
  columns?: number;
  tileWidth?: number;
  tileHeight?: number;
  gap?: number;
  borderRadius?: number;
  enableWheel?: boolean;
  enableMomentum?: boolean;
  showLabels?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onItemClick?: (item: MoodboardItem) => void;
  colorReveal?: boolean;
  interactive?: boolean;
  onExit?: () => void;
  decorativeOnly?: boolean;
  adminMode?: boolean;
  subcategoryBoard?: boolean;
}


const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const MOMENTUM_TIME_CONSTANT_MS = 440;
const MAX_FLING_VELOCITY = 3600;
const SETTLE_TIME_CONSTANT_MS = 70;
const MOODBOARD_RETURN_POSITION_KEY = 'simatu-discover-return';
const MOODBOARD_TILE_COUNT = 64;

const KineticMoodboard: React.FC<KineticMoodboardProps> = ({
  items,
  columns = 8,
  tileWidth = 230,
  tileHeight = 290,
  gap = 16,
  borderRadius = 3,
  enableWheel = true,
  enableMomentum = true,
  showLabels = true,
  colorReveal = false,
  interactive = colorReveal,
  onExit,
  decorativeOnly = false,
  adminMode = false,
  subcategoryBoard = false,
  className = '',
  style,
  onItemClick,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const wheelFrameRef = useRef<number | null>(null);
  const pendingDragPositionRef = useRef<{ x: number; y: number } | null>(null);
  const wheelTargetRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, lastX: 0, lastY: 0, lastTime: 0, velocityX: 0, velocityY: 0, moved: false });
  const positionRef = useRef({ x: 0, y: 0 });
  const categoryReturnPositionRef = useRef<{ x: number; y: number } | null>(null);
  const transformOriginRef = useRef('');
  const boundsRef = useRef({ x: 0, y: 0 });
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const subcategoryScrollTopRef = useRef(0);
  const subcategoryContentRef = useRef<HTMLDivElement>(null);
  const subcategoryTrackMotionRef = useRef<{ scrollLeft: number; resetTimer: ReturnType<typeof setTimeout> | null }>({ scrollLeft: 0, resetTimer: null });

  const handleSubcategoryTrackScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    const track = event.currentTarget;
    const motion = subcategoryTrackMotionRef.current;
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
    const motion = subcategoryTrackMotionRef.current;
    if (motion.resetTimer !== null) clearTimeout(motion.resetTimer);
  }, []);
  const [savedDiscoveries, setSavedDiscoveries] = useState<MoodboardItem[]>(() => {
    try {
      const stored = localStorage.getItem('simatu-saved-discoveries');
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed as MoodboardItem[] : [];
    } catch { return []; }
  });
  const [recentCategoryNames, setRecentCategoryNames] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('simatu-recent-discovery-categories');
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
    } catch { return []; }
  });
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const [carouselEntrySubcategory, setCarouselEntrySubcategory] = useState<string | null>(null);
  useEffect(() => {
    subcategoryScrollTopRef.current = 0;
    const content = subcategoryContentRef.current;
    if (content) {
      content.scrollTop = 0;
    }
  }, [selectedSubcategory]);
  const recordVisitedCategory = (category: string) => {
    setRecentCategoryNames((current) => {
      const next = [category, ...current.filter((name) => name !== category)].slice(0, 50);
      try { localStorage.setItem('simatu-recent-discovery-categories', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const categoryHistoryState = 'simatuDiscoveryCategory';
  const selectCategory = (category: string) => {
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
          { ...(window.history.state || {}), [categoryHistoryState]: true },
          '',
          window.location.href
        );
      }
      return category;
    });
    setSelectedSubcategory(null);
    setCarouselEntrySubcategory(null);
  };
  const returnToMoodboard = () => {
    if (selectedCategory && window.history.state?.[categoryHistoryState]) {
      window.history.back();
      return;
    }
    setSelectedCategory(null);
    try { sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY); } catch {}
  };
  const openDiscovery = (item: MoodboardItem) => {
    recordVisitedCategory(item.category);
    selectCategory(item.category);
    const subcategoryId = item.destination?.subcategorySlug || null;
    setCarouselEntrySubcategory(subcategoryId);
    setSelectedSubcategory(subcategoryId);
  };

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
  }, [selectedCategory, adminMode]);
  // The canonical local taxonomy and 64-tile manifest are the render source.
  // Database discovery metadata may decorate these tiles, but never gates them.
  const [marketItems, setMarketItems] = useState<MoodboardItem[]>(DISCOVERY_MARKETS);
  const [marketSubcategories, setMarketSubcategories] = useState<Record<string, Array<{ id: string; title: string; image: string; imageJxl?: string; alt: string; description: string; terms: string[] }>>>(DISCOVERY_SUBCATEGORIES);
  // Database metadata is an optional overlay only. The local taxonomy and tile manifest
  // render synchronously and remain complete when Supabase is unavailable.
  useEffect(() => {
    if (subcategoryBoard) return;
    let cancelled = false;
    fetch('/api/moodboard-taxonomy', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Optional Moodboard metadata unavailable');
        const data = await response.json();
        if (!Array.isArray(data.categories) || !Array.isArray(data.subcategories)) return;
        if (cancelled) return;
        const categoryBySlug = new Map(data.categories.map((item: any) => [String(item.slug || ''), item]));
        setMarketItems(DISCOVERY_MARKETS.map((fallback) => {
          const item = categoryBySlug.get(fallback.id) as any;
          return item ? {
            ...fallback,
            category: String(item.name || fallback.category),
            title: String(item.description || fallback.title),
            image: String(item.image_url || fallback.image),
            imageJxl: item.image_jxl_url || fallback.imageJxl,
            alt: String(item.image_alt_text || fallback.alt),
          } : fallback;
        }));
        const subcategoriesByCategory = new Map<string, any[]>();
        for (const item of data.subcategories) {
          const key = String(item.category_slug || '');
          if (!key) continue;
          const entries = subcategoriesByCategory.get(key) || [];
          entries.push(item);
          subcategoriesByCategory.set(key, entries);
        }
        setMarketSubcategories(Object.fromEntries(DISCOVERY_MARKETS.map((category) => {
          const apiBySlug = new Map((subcategoriesByCategory.get(category.id) || []).map((item: any) => [String(item.slug || ''), item]));
          const entries = (DISCOVERY_SUBCATEGORIES[category.id] || []).map((fallback) => {
            const item = apiBySlug.get(fallback.id) as any;
            return item ? {
              ...fallback,
              title: String(item.name || fallback.title),
              description: String(item.description || fallback.description),
              image: String(item.image_url || fallback.image),
              imageJxl: item.image_jxl_url || fallback.imageJxl,
              alt: String(item.image_alt_text || fallback.alt),
            } : fallback;
          });
          return [category.id, entries];
        })));
      })
      .catch(() => {
        // Deliberately silent: the bundled taxonomy is the complete availability fallback.
      });
    return () => { cancelled = true; };
  }, [subcategoryBoard]);

  const restorePositionRef = useRef<{ x: number; y: number } | null>(null);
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
  }, []);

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
  const tiles = useMemo(
    () => adminMode
      ? selectedCategory
        ? boardTilePool.filter((item) => item.category === selectedCategory && !marketItems.some((market) => market.id === item.id))
        : marketItems
      : selectedCategory
        ? allTiles.filter((item) => item.category === selectedCategory)
        : allTiles.slice(0, 64),
    [adminMode, allTiles, boardTilePool, marketItems, selectedCategory]
  );
  const selectedCategoryItem = selectedCategory ? marketItems.find((market) => market.category === selectedCategory) : undefined;
  const isSelectedCategorySaved = Boolean(selectedCategoryItem && savedDiscoveries.some((item) => item.id === selectedCategoryItem.id));
  const toggleSelectedCategorySave = () => {
    if (!selectedCategoryItem) return;
    setSavedDiscoveries((current) => {
      const next = current.some((item) => item.id === selectedCategoryItem.id)
        ? current.filter((item) => item.id !== selectedCategoryItem.id)
        : [...current, selectedCategoryItem];
      try { localStorage.setItem('simatu-saved-discoveries', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const shareSelectedCategory = async () => {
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
  };
  const selectedCategorySubcategories = selectedCategoryItem
    ? (marketSubcategories[selectedCategoryItem.id]?.length ? marketSubcategories[selectedCategoryItem.id] : (DISCOVERY_SUBCATEGORIES[selectedCategoryItem.id] || []))
    : [];

  useEffect(() => {
    if (adminMode || !selectedCategory || !selectedCategorySubcategories.length) return;
    setSelectedSubcategory((current) => selectedCategorySubcategories.some((subcategory) => subcategory.id === current) ? current : selectedCategorySubcategories[0].id);
  }, [adminMode, selectedCategory, selectedCategorySubcategories]);
  const orderedSelectedCategorySubcategories = useMemo(() => {
    if (!carouselEntrySubcategory) return selectedCategorySubcategories;
    const entrySubcategory = selectedCategorySubcategories.find((subcategory) => subcategory.id === carouselEntrySubcategory);
    if (!entrySubcategory) return selectedCategorySubcategories;
    return [entrySubcategory, ...selectedCategorySubcategories.filter((subcategory) => subcategory.id !== carouselEntrySubcategory)];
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

  const applyPosition = useCallback((x: number, y: number) => {
    const minX = Math.min(0, viewport.width - boardWidth);
    const minY = Math.min(0, viewport.height - boardHeight);
    const boundedX = clamp(x, minX, 0);
    const boundedY = clamp(y, minY, 0);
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
  }, [boardWidth, boardHeight, viewport.width, viewport.height]);

  useEffect(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;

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
  }, [selectedCategory, applyPosition]);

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
  }, [applyPosition, boardWidth, boardHeight, viewport.width, viewport.height]);

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    if (dragFrameRef.current !== null) cancelAnimationFrame(dragFrameRef.current);
    if (wheelFrameRef.current !== null) cancelAnimationFrame(wheelFrameRef.current);
  }, []);

  const stopMotion = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    if (wheelFrameRef.current !== null) cancelAnimationFrame(wheelFrameRef.current);
    wheelFrameRef.current = null;
    wheelTargetRef.current = null;
  };

  const settlePosition = () => {
    stopMotion();
    let previousTime = 0;
    const step = (timestamp: number) => {
      const elapsed = previousTime ? clamp(timestamp - previousTime, 1, 32) : 16.67;
      previousTime = timestamp;
      const current = positionRef.current;
      const targetX = clamp(current.x, boundsRef.current.x, 0);
      const targetY = clamp(current.y, boundsRef.current.y, 0);
      const displacementX = targetX - current.x;
      const displacementY = targetY - current.y;

      // Exponential spring convergence keeps the return-to-edge timing stable
      // across 60 Hz, 90 Hz and 120 Hz displays.
      const progress = 1 - Math.exp(-elapsed / SETTLE_TIME_CONSTANT_MS);
      const nextX = current.x + displacementX * progress;
      const nextY = current.y + displacementY * progress;
      if (Math.abs(displacementX) <= 0.35 && Math.abs(displacementY) <= 0.35) {
        applyPosition(targetX, targetY);
        frameRef.current = null;
        return;
      }
      applyPosition(nextX, nextY);
      frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
  };

  const startMomentum = (vx: number, vy: number) => {
    if (!enableMomentum) {
      settlePosition();
      return;
    }

    let velocityX = clamp(vx, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    let velocityY = clamp(vy, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    let previousTime = 0;

    const step = (timestamp: number) => {
      const elapsed = previousTime ? clamp(timestamp - previousTime, 1, 32) : 16.67;
      previousTime = timestamp;

      const current = positionRef.current;
      const next = advanceMoodboardMomentum({
        position: current,
        velocity: { x: velocityX, y: velocityY },
        bounds: boundsRef.current,
        elapsedMs: elapsed,
        momentumTimeConstantMs: MOMENTUM_TIME_CONSTANT_MS,
        springTimeConstantMs: SETTLE_TIME_CONSTANT_MS,
      });
      velocityX = next.velocity.x;
      velocityY = next.velocity.y;
      applyPosition(next.position.x, next.position.y);

      if (next.active) {
        frameRef.current = requestAnimationFrame(step);
      } else {
        applyPosition(
          clamp(next.position.x, boundsRef.current.x, 0),
          clamp(next.position.y, boundsRef.current.y, 0)
        );
        frameRef.current = null;
      }
    };

    stopMotion();
    frameRef.current = requestAnimationFrame(step);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopMotion();
    if (dragFrameRef.current !== null) cancelAnimationFrame(dragFrameRef.current);
    dragFrameRef.current = null;
    pendingDragPositionRef.current = null;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { active: true, startX: event.clientX, startY: event.clientY, originX: positionRef.current.x, originY: positionRef.current.y, lastX: event.clientX, lastY: event.clientY, lastTime: performance.now(), velocityX: 0, velocityY: 0, moved: false };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    const gestureDeltaY = event.clientY - drag.lastY;
    if (Math.abs(gestureDeltaY) >= 2) {
      window.dispatchEvent(new CustomEvent('simatu:content-scroll-direction', { detail: { hidden: gestureDeltaY < 0 } }));
    }
    const now = performance.now();
    const elapsed = Math.max(1, now - drag.lastTime);
    const sampleVelocityX = ((event.clientX - drag.lastX) / elapsed) * 1000;
    const sampleVelocityY = (gestureDeltaY / elapsed) * 1000;
    // Smooth noisy touch samples without erasing the difference between a drag and a flick.
    drag.velocityX = clamp(drag.velocityX * 0.55 + sampleVelocityX * 0.45, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    drag.velocityY = clamp(drag.velocityY * 0.55 + sampleVelocityY * 0.45, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;
    const nextX = drag.originX + dx;
    const nextY = drag.originY + dy;
    pendingDragPositionRef.current = { x: nextX, y: nextY };
    if (dragFrameRef.current === null) {
      dragFrameRef.current = requestAnimationFrame(() => {
        dragFrameRef.current = null;
        const pending = pendingDragPositionRef.current;
        pendingDragPositionRef.current = null;
        if (pending && dragRef.current.active) applyPosition(pending.x, pending.y);
      });
    }
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    drag.active = false;
    if (dragFrameRef.current !== null) cancelAnimationFrame(dragFrameRef.current);
    dragFrameRef.current = null;
    const pending = pendingDragPositionRef.current;
    pendingDragPositionRef.current = null;
    if (pending) applyPosition(pending.x, pending.y);
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (drag.moved) startMomentum(drag.velocityX, drag.velocityY);
    else settlePosition();
  };

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!enableWheel || !interactive) return;
    event.preventDefault();
    if (Math.abs(event.deltaY) >= 1) {
      window.dispatchEvent(new CustomEvent('simatu:content-scroll-direction', { detail: { hidden: event.deltaY > 0 } }));
    }
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.height : 1;
    const deltaX = (event.deltaX + (event.shiftKey ? event.deltaY : 0)) * unit;
    const deltaY = (event.shiftKey ? 0 : event.deltaY) * unit;
    const base = wheelTargetRef.current || positionRef.current;
    wheelTargetRef.current = {
      x: clamp(base.x - deltaX, boundsRef.current.x, 0),
      y: clamp(base.y - deltaY, boundsRef.current.y, 0),
    };
    if (wheelFrameRef.current !== null) return;
    const step = () => {
      const target = wheelTargetRef.current;
      if (!target) {
        wheelFrameRef.current = null;
        return;
      }
      const current = positionRef.current;
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      if (Math.abs(dx) < 0.45 && Math.abs(dy) < 0.45) {
        applyPosition(target.x, target.y);
        wheelTargetRef.current = null;
        wheelFrameRef.current = null;
        return;
      }
      applyPosition(current.x + dx * 0.32, current.y + dy * 0.32);
      wheelFrameRef.current = requestAnimationFrame(step);
    };
    wheelFrameRef.current = requestAnimationFrame(step);
  };

  return (
    <section className={`kinetic-moodboard ${decorativeOnly ? 'is-decorative ' : ''}${selectedCategory ? 'has-category-selection ' : ''}${className}${colorReveal ? ' is-color-revealing' : ''}${interactive ? ' is-interactive' : ''}`} style={style} aria-label={subcategoryBoard ? "Hair service examples" : "Explore categories"}>
      <></>
      <span className="kinetic-moodboard__reveal-sentinel" aria-hidden="true" />
      <div
        ref={viewportRef}
        className={`kinetic-moodboard__viewport${selectedCategory ? ' has-selected-category' : ''}${dragging ? ' is-dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        {selectedCategoryItem && <div className="kinetic-moodboard__category-background" aria-hidden="true"><SharedImage src={selectedCategoryItem.image} jxlSrc={selectedCategoryItem.imageJxl} alt="" loading="eager" decoding="async" /></div>}
        {selectedCategoryItem && <>
          <div className="kinetic-moodboard__category-toolbar" aria-label="Category actions">
            <button type="button" className="kinetic-moodboard__category-back" aria-label="Back to categories" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); returnToMoodboard(); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            </button>
            <div className="kinetic-moodboard__category-actions">
              <button type="button" aria-label={isSelectedCategorySaved ? "Remove saved category" : "Save category"} aria-pressed={isSelectedCategorySaved} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); toggleSelectedCategorySave(); }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.8L6 21V4.75Z" /></svg>
              </button>
              <button type="button" aria-label="Share category" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); void shareSelectedCategory(); }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.7 10.5 6.6-4M8.7 13.5l6.6 4" /></svg>
              </button>
            </div>
          </div>
          <div className="kinetic-moodboard__subcategory-track" role="group" aria-label="Choose a service" onPointerDown={(event) => event.stopPropagation()} onScroll={handleSubcategoryTrackScroll}>
            {orderedSelectedCategorySubcategories.map((subcategory) => (
              <button key={subcategory.id} type="button" className="kinetic-moodboard__subcategory-chip"
                aria-pressed={selectedSubcategory === subcategory.id} onPointerDown={(event) => event.stopPropagation()} onClick={() => setSelectedSubcategory(subcategory.id)}>
                {subcategory.title}
              </button>
            ))}
          </div>
          <div className="kinetic-moodboard__category-heading-row">
            <h1 className="kinetic-moodboard__category-title">{selectedCategoryItem.category}</h1>
          </div>
        </>}
        <div ref={boardRef} className="kinetic-moodboard__board" style={{ transform: `translate3d(${positionRef.current.x}px,${positionRef.current.y}px,0)` }}>
          {homepageBoardTilesFallback.map((item, index) => {
            const parent = marketItems.find(m => m.id === item.id || item.id.startsWith(m.id + '-'));
            const categorySlug = item.destination?.categorySlug || (parent ? (parent.id === 'spaces' ? 'home-living' : parent.id) : '');
            const subcategorySlug = item.destination?.subcategorySlug || (parent && item.id !== parent.id ? item.id.slice(parent.id.length + 1) : '');
            const tileRow = item.position?.row ?? Math.floor(index / boardColumns);
            const tileColumn = item.position?.column ?? index % boardColumns;
            const tileRows = item.shape?.rows ?? 1;
            const tileColumns = item.shape?.columns ?? 1;
            return (
            <button type="button" className="kinetic-moodboard__tile" key={item.id + '-' + index} data-discovery-category={categorySlug} data-discovery-subcategory={subcategorySlug} data-discovery-tile-key={item.id} onClick={() => { if (dragRef.current.moved) { dragRef.current.moved = false; return; } if (subcategoryBoard) return; if (adminMode) { onItemClick?.(item); return; } openDiscovery(item); }} aria-label={item.title} aria-disabled={subcategoryBoard || !interactive} tabIndex={subcategoryBoard ? -1 : undefined} disabled={!interactive} style={{ '--discover-row': tileRow, gridColumn: `${tileColumn + 1} / span ${tileColumns}`, gridRow: `${tileRow + 1} / span ${tileRows}` } as React.CSSProperties} draggable={false}>
              <SharedImage src={item.image} jxlSrc={item.imageJxl} alt={item.alt} loading="eager" fetchPriority={index < 12 ? 'high' : 'low'} decoding="async" draggable={false} objectPosition={item.objectPosition || 'center'} />
              {showLabels && <span className="kinetic-moodboard__label"><span className="kinetic-moodboard__category">{item.destination?.kind === 'subcategory' ? item.title : item.category}</span></span>}
            </button>
            );
          })}
        </div>
      </div>
      {!adminMode && selectedCategoryItem && (
        <div className="kinetic-moodboard__subcategory-panel" aria-label={`${selectedCategoryItem.category} services`}>
          {selectedCategoryItem.id === 'beauty-grooming' && selectedSubcategory === 'hair-styling-and-treatment' && (
            <section className="kinetic-moodboard__hair-services" aria-label="Hair services">
              <KineticMoodboard
                items={HAIR_SERVICE_TILES}
                columns={6}
                tileWidth={230}
                tileHeight={290}
                gap={16}
                borderRadius={3}
                interactive
                subcategoryBoard
                showLabels
                className="kinetic-moodboard--subcategory-board"
              />
            </section>
          )}
        </div>
      )}

      {!adminMode && !subcategoryBoard && <ServiceRequestComposer
        category={selectedCategoryItem?.category || ''}
        subcategory={selectedSubcategory ? selectedCategorySubcategories.find((subcategory) => subcategory.id === selectedSubcategory)?.title || selectedSubcategory : ''}
        onHome={returnToMoodboard}
        savedDiscoveries={savedDiscoveries}
        recentCategories={recentCategories}
        onSavedDiscoverySelect={openDiscovery}
        onRecentCategorySelect={(category) => {
          const market = marketItems.find((entry) => entry.category === category);
          if (!market) return;
          recordVisitedCategory(market.category);
          selectCategory(market.category);
        }}
      />}

    </section>
  );
};


export default KineticMoodboard;