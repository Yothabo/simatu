import './DiscoveryPageShell.css';
import React from 'react';
import PageToolbar, { type PageToolbarAction } from '../PageToolbar/PageToolbar';
import { SubcategoryCarousel, type SubcategoryCarouselItem } from '../SubcategoryCarousel';

export interface DiscoveryPageShellProps {
  title: string;
  heroImage: string;
  heroAlt?: string;
  onBack: () => void;
  backLabel?: string;
  actions?: readonly PageToolbarAction[];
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
  title, heroImage, heroAlt = '', onBack, backLabel = 'Go back', actions = [],
  subcategories, subcategoryLabel = 'Subcategories', showSubcategoryCarousel = false,
  showEmptyTrack = false, selectedSubcategoryId = null, onSubcategorySelect, children, contentClassName = '',
}: DiscoveryPageShellProps) {
  return (
    <main className="simatu-discovery-page-shell">
      <section className="simatu-discovery-page-shell__hero" aria-labelledby="simatu-discovery-page-title">
        <img className="simatu-discovery-page-shell__image" src={heroImage} alt={heroAlt} />
        <div className="simatu-discovery-page-shell__shade" aria-hidden="true" />
        <PageToolbar onBack={onBack} backLabel={backLabel} actions={actions} />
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
      <div className={`simatu-discovery-page-shell__content ${contentClassName}`.trim()}>
        {children}
      </div>
    </main>
  );
}
