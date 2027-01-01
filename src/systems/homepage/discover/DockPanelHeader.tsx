import React from 'react';
import { FaEllipsisV } from 'react-icons/fa';

interface DockPanelHeaderProps {
  icon: React.ReactNode;
  title: string;
  optionsLabel: string;
}

const DockPanelHeader: React.FC<DockPanelHeaderProps> = ({ icon, title, optionsLabel }) => (
  <header className="simatu-dock-panel-header">
    <span className="simatu-dock-panel-header-icon" aria-hidden="true">{icon}</span>
    <h2>{title}</h2>
    <button type="button" className="simatu-dock-panel-header-options" aria-label={optionsLabel} title={optionsLabel}>
      <FaEllipsisV aria-hidden="true" />
    </button>
  </header>
);

export default DockPanelHeader;
