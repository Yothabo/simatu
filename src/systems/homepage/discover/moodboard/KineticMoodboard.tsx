import './KineticMoodboard.css';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { MoodboardItem } from './model/moodboard.types';
export type { MoodboardItem } from './model/moodboard.types';
import { useMoodboardTaxonomy } from './hooks/useMoodboardTaxonomy';
import { MOODBOARD_RETURN_POSITION_KEY, useMoodboardNavigation } from './hooks/useMoodboardNavigation';
import { useMoodboardPersistence } from './hooks/useMoodboardPersistence';
import { useMoodboardGestures } from './hooks/useMoodboardGestures';
import MoodboardCanvas from './components/MoodboardCanvas';
import CategoryToolbar from './components/CategoryToolbar';
import SubcategoryTrack from './components/SubcategoryTrack';
import { useSubcategoryTrackMotion } from './hooks/useSubcategoryTrackMotion';
import { useMoodboardBoardModel } from './hooks/useMoodboardBoardModel';
import { HAIR_SERVICE_TILES } from './data/hair-service-tiles';
import { MOODBOARD_SUBCATEGORY_TILE_MANIFEST } from './data/moodboard-manifest';
import SharedImage from '../../../../shared/components/SharedImage';
import { clampMoodboardPosition, parseMoodboardPosition } from '../kinetic-moodboard-physics';
import ServiceRequestComposer from '../ServiceRequestComposer';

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
  const handleSubcategoryTrackScroll = useSubcategoryTrackMotion();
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

  const {
    selectedCategoryItem,
    isSelectedCategorySaved,
    selectedCategorySubcategories,
    orderedSelectedCategorySubcategories,
    recentCategories,
    homepageBoardTilesFallback,
    boardColumns,
    boardRows,
    boardWidth,
    boardHeight,
  } = useMoodboardBoardModel({
    items,
    marketItems,
    marketSubcategories,
    adminMode,
    selectedCategory,
    savedDiscoveries,
    carouselEntrySubcategory,
    recentCategoryNames,
    columns,
    tileWidth,
    tileHeight,
    gap,
  });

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

  const { dragging, dragRef, stopMotion, onPointerDown, onPointerMove, onPointerUp, onWheel } = useMoodboardGestures({
    interactive,
    enableWheel,
    enableMomentum,
    viewportHeight: viewport.height,
    positionRef,
    boundsRef,
    applyPosition,
  });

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
          <CategoryToolbar
            saved={isSelectedCategorySaved}
            onBack={returnToMoodboard}
            onToggleSave={toggleSelectedCategorySave}
            onShare={() => { void shareSelectedCategory(); }}
          />
          <SubcategoryTrack
            items={orderedSelectedCategorySubcategories}
            selectedId={selectedSubcategory}
            onSelect={setSelectedSubcategory}
            onScroll={handleSubcategoryTrackScroll}
          />
          <div className="kinetic-moodboard__category-heading-row">
            <h1 className="kinetic-moodboard__category-title">{selectedCategoryItem.category}</h1>
          </div>
        </>}
        <MoodboardCanvas
          boardRef={boardRef}
          items={homepageBoardTilesFallback}
          marketItems={marketItems}
          boardRows={boardRows}
          boardColumns={boardColumns}
          tileWidth={tileWidth}
          tileHeight={tileHeight}
          gap={gap}
          borderRadius={borderRadius}
          position={positionRef.current}
          showLabels={showLabels}
          interactive={interactive}
          subcategoryBoard={subcategoryBoard}
          onTileClick={(item) => {
            if (dragRef.current.moved) { dragRef.current.moved = false; return; }
            if (subcategoryBoard) return;
            if (adminMode) { onItemClick?.(item); return; }
            openDiscovery(item);
          }}
        />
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