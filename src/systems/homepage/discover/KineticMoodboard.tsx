import './KineticMoodboard.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MoodboardItem } from './model/moodboard.types';
import { useMoodboardTaxonomy } from './hooks/useMoodboardTaxonomy';
import { MOODBOARD_RETURN_POSITION_KEY, useMoodboardNavigation } from './hooks/useMoodboardNavigation';
import { useMoodboardPersistence } from './hooks/useMoodboardPersistence';
import { useMoodboardGestures } from './hooks/useMoodboardGestures';
import { HAIR_SERVICE_TILES } from './data/hair-service-tiles';
import { MOODBOARD_SUBCATEGORY_TILE_MANIFEST } from './data/moodboard-manifest';
import SharedImage from '../../../shared/components/SharedImage';
import { clampMoodboardPosition, parseMoodboardPosition } from './kinetic-moodboard-physics';
import { DISCOVERY_MARKETS, MOODBOARD_TILE_COUNT } from './discovery-taxonomy';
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
  const positionRef = useRef({ x: 0, y: 0 });
  const categoryReturnPositionRef = useRef<{ x: number; y: number } | null>(null);
  const transformOriginRef = useRef('');
  const boundsRef = useRef({ x: 0, y: 0 });
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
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
  const { savedDiscoveries, recentCategoryNames, recordVisitedCategory, toggleSavedDiscovery } = useMoodboardPersistence();
  const {
    selectedCategory,
    selectedSubcategory,
    carouselEntrySubcategory,
    setSelectedSubcategory,
    selectCategory,
    returnToMoodboard,
    openDiscovery,
  } = useMoodboardNavigation({
    adminMode,
    positionRef,
    categoryReturnPositionRef,
    subcategoryScrollTopRef,
    subcategoryContentRef,
    recordVisitedCategory,
  });
  const { marketItems, marketSubcategories } = useMoodboardTaxonomy(!subcategoryBoard);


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
    if (selectedCategoryItem) toggleSavedDiscovery(selectedCategoryItem);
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

  const { dragging, dragRef, stopMotion, onPointerDown, onPointerMove, onPointerUp, onWheel } = useMoodboardGestures({
    interactive,
    enableWheel,
    enableMomentum,
    viewportHeight: viewport.height,
    positionRef,
    boundsRef,
    applyPosition,
  });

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
        <div ref={boardRef} className="kinetic-moodboard__board" style={{ width: boardWidth, height: boardHeight, gridTemplateColumns: `repeat(${boardColumns}, ${tileWidth}px)`, gridTemplateRows: `repeat(${boardRows}, ${tileHeight}px)`, gap, transform: `translate3d(${positionRef.current.x}px,${positionRef.current.y}px,0)` }}>
          {homepageBoardTilesFallback.map((item, index) => {
            const parent = marketItems.find(m => m.id === item.id || item.id.startsWith(m.id + '-'));
            const categorySlug = item.destination?.categorySlug || (parent ? (parent.id === 'spaces' ? 'home-living' : parent.id) : '');
            const subcategorySlug = item.destination?.subcategorySlug || (parent && item.id !== parent.id ? item.id.slice(parent.id.length + 1) : '');
            const tileRow = item.position?.row ?? Math.floor(index / boardColumns);
            const tileColumn = item.position?.column ?? index % boardColumns;
            const tileRows = item.shape?.rows ?? 1;
            const tileColumns = item.shape?.columns ?? 1;
            return (
            <button type="button" className="kinetic-moodboard__tile" key={item.id + '-' + index} data-discovery-category={categorySlug} data-discovery-subcategory={subcategorySlug} data-discovery-tile-key={item.id} onClick={() => { if (dragRef.current.moved) { dragRef.current.moved = false; return; } if (subcategoryBoard) return; if (adminMode) { onItemClick?.(item); return; } openDiscovery(item); }} aria-label={item.title} aria-disabled={subcategoryBoard || !interactive} tabIndex={subcategoryBoard ? -1 : undefined} disabled={!interactive} style={{ '--discover-row': tileRow, width: tileWidth, height: tileHeight, borderRadius: { borderTopLeftRadius: tileRow === 0 || tileColumn === 0 ? 0 : borderRadius, borderTopRightRadius: tileRow === 0 || tileColumn + tileColumns >= boardColumns ? 0 : borderRadius, borderBottomLeftRadius: tileRow + tileRows >= boardRows || tileColumn === 0 ? 0 : borderRadius, borderBottomRightRadius: tileRow + tileRows >= boardRows || tileColumn + tileColumns >= boardColumns ? 0 : borderRadius }, gridColumn: `${tileColumn + 1} / span ${tileColumns}`, gridRow: `${tileRow + 1} / span ${tileRows}` } as React.CSSProperties} draggable={false}>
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