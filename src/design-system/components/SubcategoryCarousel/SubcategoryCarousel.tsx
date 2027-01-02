import './SubcategoryCarousel.css';
import { useRef } from 'react';
import type { TouchEvent, UIEvent } from 'react';

export interface SubcategoryCarouselItem {
  id: string;
  title: string;
}

export interface SubcategoryCarouselProps<T extends SubcategoryCarouselItem = SubcategoryCarouselItem> {
  items: readonly T[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onScroll?: (event: UIEvent<HTMLDivElement>) => void;
  ariaLabel?: string;
  /** Keeps the carousel's visual track present when a surface has no items yet. */
  showEmptyTrack?: boolean;
  className?: string;
}

/**
 * Global, workspace-neutral horizontal subcategory carousel.
 * Pages provide data and actions; this component owns its shared geometry and appearance.
 * A deliberate horizontal touch swipe moves the active selection by one item.
 */
export default function SubcategoryCarousel<T extends SubcategoryCarouselItem>({
  items,
  selectedId = null,
  onSelect,
  onScroll,
  ariaLabel = 'Subcategories',
  showEmptyTrack = false,
  className = '',
}: SubcategoryCarouselProps<T>) {
  const touchStartX = useRef<number | null>(null);
  const suppressClick = useRef(false);

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
    suppressClick.current = false;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const startX = touchStartX.current;
    const endX = event.changedTouches[0]?.clientX;
    touchStartX.current = null;

    if (startX === null || endX === undefined || items.length < 2) return;

    const deltaX = endX - startX;
    if (Math.abs(deltaX) < 48) return;

    const selectedIndex = items.findIndex((item) => item.id === selectedId);
    const currentIndex = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIndex = Math.max(0, Math.min(items.length - 1, currentIndex + (deltaX < 0 ? 1 : -1)));

    if (nextIndex === currentIndex) return;

    suppressClick.current = true;
    onSelect?.(items[nextIndex].id);
  };

  const handleClick = (id: string) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    onSelect?.(id);
  };

  return (
    <div
      className={`simatu-subcategory-carousel kinetic-moodboard__subcategory-track ${className}`.trim()}
      role="group"
      aria-label={ariaLabel}
      onPointerDown={(event) => event.stopPropagation()}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => { touchStartX.current = null; }}
      onScroll={onScroll}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="simatu-subcategory-carousel__item kinetic-moodboard__subcategory-chip"
          aria-pressed={selectedId === item.id}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => handleClick(item.id)}
        >
          {item.title}
        </button>
      ))}
      {items.length === 0 && showEmptyTrack && (
        <span className="simatu-subcategory-carousel__empty-track" aria-hidden="true" />
      )}
    </div>
  );
}
