import './PageToolbar.css';
import React from 'react';

export interface PageToolbarAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  pressed?: boolean;
}

export interface PageToolbarProps {
  onBack: () => void;
  backLabel?: string;
  actions?: readonly PageToolbarAction[];
  actionsAfterBack?: boolean;
}

export default function PageToolbar({ onBack, backLabel = 'Go back', actions = [], actionsAfterBack = false }: PageToolbarProps) {
  return (
    <div className={`simatu-page-toolbar${actionsAfterBack ? " simatu-page-toolbar--actions-after-back" : ""}`} role="group" aria-label="Page actions">
      <button type="button" className="simatu-page-toolbar__back" aria-label={backLabel} onClick={onBack}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
      </button>
      {actions.length > 0 && (
        <div className="simatu-page-toolbar__actions">
          {actions.map((action) => (
            <button key={action.id} type="button" aria-label={action.label} aria-pressed={action.pressed} onClick={action.onClick}>
              {action.icon}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
