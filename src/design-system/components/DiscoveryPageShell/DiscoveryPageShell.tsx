import './DiscoveryPageShell.css';
import React, { useRef } from 'react';
import type { TouchEvent } from 'react';
import PageToolbar, { type PageToolbarAction } from '../PageToolbar/PageToolbar';
import { SubcategoryCarousel, type SubcategoryCarouselItem } from '../SubcategoryCarousel';

export interface DiscoveryPageShellProps {
  title: string;
  heroImage: string;
  heroAlt?: string;
  onBack: () => void;
  backLabel?: string;
  actions?: readonly PageToolbarAction[];
  actionsAfterBack?: boolean;
  subcategories?: readonly SubcategoryCarouselItem[];
  subcategoryLabel?: string;
  showSubcategoryCarousel?: boolean;
  showEmptyTrack?: boolean;
  selectedSubcategoryId?: string | null;
  onSubcategorySelect?: (id: string) => void;
  children?: React.ReactNode;
  contentClassName?: string;
}

export default function DiscoveryPageShell({
  title, heroImage, heroAlt = '', onBack, backLabel = 'Go back', actions = [], actionsAfterBack = false,
  subcategories, subcategoryLabel = 'Subcategories', showSubcategoryCarousel = false,
  showEmptyTrack = false, selectedSubcategoryId = null, onSubcategorySelect, children, contentClassName = '',
}: DiscoveryPageShellProps) {
  const contentTouchStart = useRef<{ x: number; y: number } | null>(null);

  const handleContentTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) {
      contentTouchStart.current = null;
      return;
    }
    const touch = event.touches[0];
    contentTouchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleContentTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = contentTouchStart.current;
    const touch = event.changedTouches[0];
    contentTouchStart.current = null;

    if (!start || !touch || !onSubcategorySelect || !subcategories || subcategories.length < 2) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 56 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) return;

    const currentIndex = subcategories.findIndex((item) => item.id === selectedSubcategoryId);
    const safeCurrentIndex = currentIndex >= 0 ? currentIndex : 0;
    const nextIndex = Math.max(0, Math.min(subcategories.length - 1, safeCurrentIndex + (deltaX < 0 ? 1 : -1)));

    if (nextIndex !== safeCurrentIndex) onSubcategorySelect(subcategories[nextIndex].id);
  };

  return (
    <main className="simatu-discovery-page-shell">
      <section className="simatu-discovery-page-shell__hero" aria-labelledby="simatu-discovery-page-title">
        <img className="simatu-discovery-page-shell__image" src={heroImage} alt={heroAlt} />
        <div className="simatu-discovery-page-shell__shade" aria-hidden="true" />
        <PageToolbar onBack={onBack} backLabel={backLabel} actions={actions} actionsAfterBack={actionsAfterBack} />
        {showSubcategoryCarousel && (
          <SubcategoryCarousel
            items={subcategories || []}
            ariaLabel={subcategoryLabel}
            showEmptyTrack={showEmptyTrack}
            selectedId={selectedSubcategoryId}
            onSelect={onSubcategorySelect}
          />
        )}
        <h1 id="simatu-discovery-page-title" className="simatu-discovery-page-shell__title">{title}</h1>
      </section>
      <div
        className={`simatu-discovery-page-shell__content ${contentClassName}`.trim()}
        onTouchStart={handleContentTouchStart}
        onTouchEnd={handleContentTouchEnd}
        onTouchCancel={() => { contentTouchStart.current = null; }}
      >
        {children}
      </div>
    </main>
  );
}
