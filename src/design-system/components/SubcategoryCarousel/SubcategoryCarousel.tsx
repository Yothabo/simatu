import './SubcategoryCarousel.css';
import type { UIEvent } from 'react';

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
 * Native horizontal scrolling and direct item selection remain its only interactions.
 * Swipe-to-switch is owned by the page content surface, not by this track.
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
  return (
    <div
      className={`simatu-subcategory-carousel kinetic-moodboard__subcategory-track ${className}`.trim()}
      role="group"
      aria-label={ariaLabel}
      onPointerDown={(event) => event.stopPropagation()}
      onScroll={onScroll}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="simatu-subcategory-carousel__item kinetic-moodboard__subcategory-chip"
          aria-pressed={selectedId === item.id}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onSelect?.(item.id)}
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
