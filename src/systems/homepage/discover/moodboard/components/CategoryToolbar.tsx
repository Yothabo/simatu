import './CategoryToolbar.css';
import React from 'react';

interface CategoryToolbarProps {
  saved: boolean;
  onBack: () => void;
  onToggleSave: () => void;
  onShare: () => void;
}

export default function CategoryToolbar({ saved, onBack, onToggleSave, onShare }: CategoryToolbarProps) {
  return (
    <div className="kinetic-moodboard__category-toolbar" aria-label="Category actions">
      <button type="button" className="kinetic-moodboard__category-back" aria-label="Back to categories" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onBack(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
      </button>
      <div className="kinetic-moodboard__category-actions">
        <button type="button" aria-label={saved ? 'Remove saved category' : 'Save category'} aria-pressed={saved} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onToggleSave(); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.8L6 21V4.75Z" /></svg>
        </button>
        <button type="button" aria-label="Share category" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onShare(); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.7 10.5 6.6-4M8.7 13.5l6.6 4" /></svg>
        </button>
      </div>
    </div>
  );
}
