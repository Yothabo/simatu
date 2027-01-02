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
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) {
      touchStart.current = null;
      return;
    }
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;

    if (!start || !touch || items.length < 2) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY)) return;

    const selectedIndex = items.findIndex((item) => item.id === selectedId);
    const currentIndex = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIndex = Math.max(0, Math.min(items.length - 1, currentIndex + (deltaX < 0 ? 1 : -1)));

    if (nextIndex !== currentIndex) onSelect?.(items[nextIndex].id);
  };

  return (
    <div
      className={`simatu-subcategory-carousel kinetic-moodboard__subcategory-track ${className}`.trim()}
      role="group"
      aria-label={ariaLabel}
      onPointerDown={(event) => event.stopPropagation()}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => { touchStart.current = null; }}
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
