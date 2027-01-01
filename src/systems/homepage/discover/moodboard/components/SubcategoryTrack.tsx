import './SubcategoryTrack.css';
import React from 'react';
import type { DiscoverySubcategory } from '../../../../../domain/services/service-taxonomy';

interface SubcategoryTrackProps {
  items: readonly DiscoverySubcategory[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onScroll: (event: React.UIEvent<HTMLDivElement>) => void;
}

export default function SubcategoryTrack({ items, selectedId, onSelect, onScroll }: SubcategoryTrackProps) {
  return (
    <div className="kinetic-moodboard__subcategory-track" role="group" aria-label="Choose a service" onPointerDown={(event) => event.stopPropagation()} onScroll={onScroll}>
      {items.map((subcategory) => (
        <button key={subcategory.id} type="button" className="kinetic-moodboard__subcategory-chip"
          aria-pressed={selectedId === subcategory.id} onPointerDown={(event) => event.stopPropagation()} onClick={() => onSelect(subcategory.id)}>
          {subcategory.title}
        </button>
      ))}
    </div>
  );
}
