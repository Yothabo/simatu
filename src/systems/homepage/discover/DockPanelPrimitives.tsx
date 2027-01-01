import React from 'react';
import { FaEllipsisV } from 'react-icons/fa';

export interface DockPanelHeaderProps {
  icon?: React.ReactNode;
  title: string;
  optionsLabel?: string;
  leading?: React.ReactNode;
  action?: React.ReactNode;
}

export const DockPanelHeader: React.FC<DockPanelHeaderProps> = ({ icon, title, optionsLabel, leading, action }) => (
  <>
    <style>{`.simatu-dock-panel-header{display:flex;align-items:center;gap:4px;min-height:42px;padding:2px 4px 9px;border-bottom:1px solid var(--hp-color-border);flex:0 0 auto;box-sizing:border-box}.simatu-dock-panel-header h2{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0;font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}.simatu-dock-panel-header-icon{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;color:var(--hp-color-text);font-size:15px}.simatu-dock-panel-header-back{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}.simatu-dock-panel-header-back:hover{background:var(--hp-color-background)}.simatu-dock-panel-header-back:focus-visible{outline:2px solid var(--hp-color-border-strong);outline-offset:2px}.simatu-dock-panel-header-options{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;margin-left:auto;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}.simatu-dock-panel-header-options:hover{background:var(--hp-color-background)}.simatu-dock-panel-header-options:focus-visible{outline:2px solid var(--hp-color-border-strong);outline-offset:2px}`}</style>
    <header className="simatu-dock-panel-header">
      {leading}
      {icon && <span className="simatu-dock-panel-header-icon" aria-hidden="true">{icon}</span>}
      <h2>{title}</h2>
      {action || (optionsLabel ? <button type="button" className="simatu-dock-panel-header-options" aria-label={optionsLabel} title={optionsLabel}><FaEllipsisV aria-hidden="true" /></button> : null)}
    </header>
  </>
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
    style={{ flex: '1 1 auto', minHeight: 0, minWidth: 0, overflowY: scrollable ? 'auto' : 'visible', overscrollBehavior: 'contain' }}>
    {children}
  </div>
);

export const DockPanelFooter: React.FC<Omit<DockPanelRegionProps, 'scrollable' | 'role' | 'ariaLabel'>> = ({ children, className = '' }) => (
  <div className={`simatu-dock-panel-footer ${className}`}>{children}</div>
);

export const DockPanelTabs: React.FC<Omit<DockPanelRegionProps, 'scrollable' | 'role' | 'ariaLabel'>> = ({ children, className = '' }) => (
  <nav className={`simatu-dock-panel-tabs ${className}`} aria-label="Client navigation">{children}</nav>
);
