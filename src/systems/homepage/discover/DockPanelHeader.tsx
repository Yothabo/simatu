import React from 'react';
import { DockPanelHeader as SharedDockPanelHeader } from './DockPanelPrimitives';

interface DockPanelHeaderProps {
  icon: React.ReactNode;
  title: string;
}

const DockPanelHeader: React.FC<DockPanelHeaderProps> = ({ icon, title }) => (
  <SharedDockPanelHeader icon={icon} title={title} />
);

export default DockPanelHeader;
