import './DockPanelPrimitives.css';
import React from 'react';

export interface DockPanelHeaderProps {
  icon?: React.ReactNode;
  title: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
}

export const DockPanelHeader: React.FC<DockPanelHeaderProps> = ({ icon, title, leading, trailing }) => (
  <header className="simatu-dock-panel-header">
    {leading}
    {icon && <span className="simatu-dock-panel-header-icon" aria-hidden="true">{icon}</span>}
    <h2>{title}</h2>
    {trailing}
  </header>
);

interface DockPanelRegionProps {
  children: React.ReactNode;
  className?: string;
  scrollable?: boolean;
  role?: string;
  ariaLabel?: string;
}

export const DockPanelBody: React.FC<DockPanelRegionProps> = ({ children, className = '', scrollable = true, role, ariaLabel }) => (
  <div className={`simatu-dock-panel-body ${className}`} role={role} aria-label={ariaLabel}
    style={{ overflowY: scrollable ? 'auto' : 'visible' }}>
    {children}
  </div>
);

interface DockPanelFooterProps { children: React.ReactNode; className?: string; ariaHidden?: boolean; }

export const DockPanelFooter: React.FC<DockPanelFooterProps> = ({ children, className = '', ariaHidden }) => (
  <div className={`simatu-dock-panel-footer ${className}`} aria-hidden={ariaHidden}>{children}</div>
);

export const DockPanelTabs: React.FC<Omit<DockPanelRegionProps, 'scrollable' | 'role' | 'ariaLabel'>> = ({ children, className = '' }) => (
  <nav className={`simatu-dock-panel-tabs ${className}`} aria-label="Client navigation">{children}</nav>
);
