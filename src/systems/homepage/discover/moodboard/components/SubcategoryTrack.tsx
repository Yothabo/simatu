import './SubcategoryTrack.css';
import React from 'react';
import type { DiscoverySubcategory } from '../../../../../domain/services/service-taxonomy';

interface SubcategoryTrackProps {
  items: readonly DiscoverySubcategory[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onScroll: (event: React.UIEvent<HTMLDivElement>) => void;
  ariaLabel?: string;
  className?: string;
}

export default function SubcategoryTrack({ items, selectedId, onSelect, onScroll, ariaLabel = 'Choose a service', className = '' }: SubcategoryTrackProps) {
  return (
    <div className={`kinetic-moodboard__subcategory-track ${className}`.trim()} role="group" aria-label={ariaLabel} onPointerDown={(event) => event.stopPropagation()} onScroll={onScroll}>
      {items.map((subcategory) => (
        <button key={subcategory.id} type="button" className="kinetic-moodboard__subcategory-chip"
          aria-pressed={selectedId === subcategory.id} onPointerDown={(event) => event.stopPropagation()} onClick={() => onSelect(subcategory.id)}>
          {subcategory.title}
        </button>
      ))}
    </div>
  );
}
