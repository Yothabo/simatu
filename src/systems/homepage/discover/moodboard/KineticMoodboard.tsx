import './KineticMoodboard.css';
import React, { useCallback, useEffect, useRef } from 'react';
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
import { useMoodboardViewport } from './hooks/useMoodboardViewport';
import { HAIR_SERVICE_TILES } from './data/hair-service-tiles';
import { MOODBOARD_SUBCATEGORY_TILE_MANIFEST } from './data/moodboard-manifest';
import SharedImage from '../../../../shared/components/SharedImage';
import { clampMoodboardPosition } from '../kinetic-moodboard-physics';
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
  const positionRef = useRef({ x: 0, y: 0 });
  const categoryReturnPositionRef = useRef<{ x: number; y: number } | null>(null);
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

  const toggleSelectedCategorySave = useCallback(() => {
    if (selectedCategoryItem) toggleSavedDiscovery(selectedCategoryItem);
  }, [selectedCategoryItem, toggleSavedDiscovery]);

  const shareSelectedCategory = useCallback(async () => {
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
  }, [selectedCategoryItem]);

  const { viewportRef, boardRef, boundsRef, viewport, applyPosition } = useMoodboardViewport({
    positionRef,
    boardWidth,
    boardHeight,
    decorativeOnly,
  });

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