import './KineticMoodboard.css';
import React, { useEffect, useRef } from 'react';
import type { MoodboardItem } from './model/moodboard.types';
export type { MoodboardItem } from './model/moodboard.types';
import { useMoodboardTaxonomy } from './hooks/useMoodboardTaxonomy';
import { useMoodboardNavigation } from './hooks/useMoodboardNavigation';
import { useMoodboardPersistence } from './hooks/useMoodboardPersistence';
import { useMoodboardGestures } from './hooks/useMoodboardGestures';
import MoodboardCanvas from './components/MoodboardCanvas';
import MoodboardTile from './components/MoodboardTile';
import CategoryToolbar from './components/CategoryToolbar';
import { SubcategoryCarousel } from '../../../../design-system';
import { useSubcategoryTrackMotion } from './hooks/useSubcategoryTrackMotion';
import { useMoodboardBoardModel } from './hooks/useMoodboardBoardModel';
import { useMoodboardViewport } from './hooks/useMoodboardViewport';
import { useMoodboardCategoryActions } from './hooks/useMoodboardCategoryActions';
import { useMoodboardReturnPosition } from './hooks/useMoodboardReturnPosition';
import { HAIR_SERVICE_TILES } from './data/hair-service-tiles';
import { MOODBOARD_SUBCATEGORY_TILE_MANIFEST } from './data/moodboard-manifest';
import SharedImage from '../../../../shared/components/SharedImage';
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
  onCategoryClose?: () => void;
  decorativeOnly?: boolean;
  adminMode?: boolean;
  subcategoryBoard?: boolean;
  savedOnly?: boolean;
  initialDiscoveryId?: string;
  onSavedCategorySelect?: (item: MoodboardItem) => void;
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
  onCategoryClose,
  decorativeOnly = false,
  adminMode = false,
  subcategoryBoard = false,
  savedOnly = false,
  initialDiscoveryId,
  initialDiscovery,
  onSavedCategorySelect,
  className = '',
  style,
  onItemClick,
}) => {
  const positionRef = useRef({ x: 0, y: 0 });
  const initialDiscoveryHandledRef = useRef<string | null>(null);
  const categoryReturnPositionRef = useRef<{ x: number; y: number } | null>(null);
  const subcategoryScrollTopRef = useRef(0);
  const subcategoryContentRef = useRef<HTMLDivElement>(null);
  const handleSubcategoryTrackScroll = useSubcategoryTrackMotion();
  const { savedDiscoveryIds, recentCategoryNames, recordVisitedCategory, toggleSavedDiscovery } = useMoodboardPersistence();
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
  // Saved state stores stable IDs; resolve current category metadata from the canonical taxonomy.
  const savedDiscoveries = savedDiscoveryIds
    .map((id) => marketItems.find((item) => item.id === id))
    .filter((item): item is MoodboardItem => Boolean(item));
  const boardItems = savedOnly ? savedDiscoveries : items;
  const exploreRandomly = () => {
    // Explore behaves like selecting a random tile from the actual home board.
    // Home-board tiles represent subcategories; openDiscovery then preserves
    // the normal parent-category context and selected-subcategory flow.
    if (!homepageBoardTilesFallback.length) return;
    const randomItem = homepageBoardTilesFallback[
      Math.floor(Math.random() * homepageBoardTilesFallback.length)
    ];
    if (!randomItem) return;
    openDiscovery(randomItem);
  };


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
    items: boardItems,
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

  const { toggleSelectedCategorySave, shareSelectedCategory } = useMoodboardCategoryActions({ selectedCategoryItem, toggleSavedDiscovery });
  const closeSelectedCategory = () => {
    returnToMoodboard();
    onCategoryClose?.();
  };

  useEffect(() => {
    if (!initialDiscoveryId) {
      initialDiscoveryHandledRef.current = null;
      return;
    }
    const discoveryToOpen = marketItems.find((item) => item.id === initialDiscoveryId);
    if (!discoveryToOpen || initialDiscoveryHandledRef.current === initialDiscoveryId) return;
    initialDiscoveryHandledRef.current = initialDiscoveryId;
    openDiscovery(discoveryToOpen);
  }, [initialDiscoveryId, marketItems, openDiscovery]);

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

  useMoodboardReturnPosition({
    selectedCategory,
    categoryReturnPositionRef,
    viewport,
    boardWidth,
    boardHeight,
    applyPosition,
    stopMotion,
  });


  return (
    <section className={`kinetic-moodboard ${decorativeOnly ? 'is-decorative ' : ''}${selectedCategory ? 'has-category-selection ' : ''}${className}${colorReveal ? ' is-color-revealing' : ''}${interactive ? ' is-interactive' : ''}`} style={style} aria-label={subcategoryBoard ? "Hair service examples" : savedOnly ? "Saved" : "Explore categories"}>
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
            onBack={onCategoryClose ? closeSelectedCategory : returnToMoodboard}
            onToggleSave={toggleSelectedCategorySave}
            onShare={() => { void shareSelectedCategory(); }}
          />
          <SubcategoryCarousel
            items={orderedSelectedCategorySubcategories}
            selectedId={selectedSubcategory}
            onSelect={setSelectedSubcategory}
            onScroll={handleSubcategoryTrackScroll}
            ariaLabel={`${selectedCategoryItem.category} subcategories`}
          />
          <div className="kinetic-moodboard__category-heading-row">
            <h1 className="kinetic-moodboard__category-title">{selectedCategoryItem.category}</h1>
          </div>
        </>}
        {savedOnly ? (!selectedCategory && (
          <div className="kinetic-moodboard__saved-cards" role="region" aria-label="Saved categories">
            {savedDiscoveries.map((item, index) => {
              const parent = marketItems.find((market) => market.id === item.id || item.id.startsWith(market.id + '-'));
              const categorySlug = item.destination?.categorySlug || (parent ? (parent.id === 'spaces' ? 'home-living' : parent.id) : '');
              const subcategorySlug = item.destination?.subcategorySlug || (parent && item.id !== parent.id ? item.id.slice(parent.id.length + 1) : '');
              return (
                <MoodboardTile
                  key={item.id}
                  item={item}
                  index={index}
                  categorySlug={categorySlug}
                  subcategorySlug={subcategorySlug}
                  row={Math.floor(index / 4)}
                  column={index % 4}
                  rowSpan={1}
                  columnSpan={1}
                  boardRows={Math.ceil(savedDiscoveries.length / 4)}
                  boardColumns={4}
                  tileWidth={230}
                  tileHeight={290}
                  borderRadius={3}
                  showLabel={showLabels}
                  interactive={interactive}
                  subcategoryBoard={false}
                  onClick={() => onSavedCategorySelect ? onSavedCategorySelect(item) : openDiscovery(item)}
                />
              );
            })}
          </div>
        )) : (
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
        )}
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

      {!adminMode && !subcategoryBoard && (!savedOnly || Boolean(selectedCategoryItem)) && <ServiceRequestComposer
        category={selectedCategoryItem?.category || ''}
        subcategory={selectedSubcategory ? selectedCategorySubcategories.find((subcategory) => subcategory.id === selectedSubcategory)?.title || selectedSubcategory : ''}
        onHome={onCategoryClose ? closeSelectedCategory : returnToMoodboard}
        onExploreRandomly={exploreRandomly}
        savedDiscoveries={savedDiscoveries}
        recentCategories={recentCategories}
        onSavedDiscoverySelect={openDiscovery}
        onRecentCategorySelect={(category) => {
          const market = marketItems.find((entry) => entry.category === category);
          if (!market) return;
          openDiscovery(market);
        }}
      />}

    </section>
  );
};


export default KineticMoodboard;
