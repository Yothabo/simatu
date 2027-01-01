import React from 'react';
import { FaEllipsisV } from 'react-icons/fa';
import { DockPanelHeader as SharedDockPanelHeader } from './DockPanelPrimitives';

interface DockPanelHeaderProps {
  icon: React.ReactNode;
  title: string;
  optionsLabel: string;
}

const DockPanelHeader: React.FC<DockPanelHeaderProps> = ({ icon, title, optionsLabel }) => (
  <SharedDockPanelHeader
    icon={icon}
    title={title}
    action={<button type="button" className="simatu-dock-panel-header-options" aria-label={optionsLabel} title={optionsLabel}><FaEllipsisV aria-hidden="true" /></button>}
  />
);

export default DockPanelHeader;
