import React from 'react';
import { PageToolbar } from '../../../../../design-system';

interface CategoryToolbarProps {
  saved: boolean;
  onBack: () => void;
  onToggleSave: () => void;
  onShare: () => void;
}

export default function CategoryToolbar({ saved, onBack, onToggleSave, onShare }: CategoryToolbarProps) {
  return (
    <PageToolbar
      onBack={onBack}
      backLabel="Back to categories"
      actions={[
        {
          id: 'save-category',
          label: saved ? 'Remove saved category' : 'Save category',
          pressed: saved,
          onClick: onToggleSave,
          icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill={saved ? 'currentColor' : 'none'} d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.8L6 21V4.75Z" /></svg>,
        },
        {
          id: 'share-category',
          label: 'Share category',
          onClick: onShare,
          icon: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.7 10.5 6.6-4M8.7 13.5l6.6 4" /></svg>,
        },
      ]}
    />
  );
}
