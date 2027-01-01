import React from 'react';
import { FaEllipsisV } from 'react-icons/fa';

interface DockPanelHeaderProps {
  icon: React.ReactNode;
  title: string;
  optionsLabel: string;
}

const DockPanelHeader: React.FC<DockPanelHeaderProps> = ({ icon, title, optionsLabel }) => (
  <>
  <style>{`.simatu-dock-panel-header{display:flex;align-items:center;gap:4px;min-height:42px;padding:2px 4px 9px;border-bottom:1px solid var(--hp-color-border)}.simatu-dock-panel-header h2{margin:0;font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}.simatu-dock-panel-header-icon{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;color:var(--hp-color-text);font-size:15px}.simatu-dock-panel-header-options{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;margin-left:auto;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}.simatu-dock-panel-header-options:hover{background:var(--hp-color-background)}`}</style>
  <header className="simatu-dock-panel-header">
    <span className="simatu-dock-panel-header-icon" aria-hidden="true">{icon}</span>
    <h2>{title}</h2>
    <button type="button" className="simatu-dock-panel-header-options" aria-label={optionsLabel} title={optionsLabel}>
      <FaEllipsisV aria-hidden="true" />
    </button>
  </header>
  </>
);

export default DockPanelHeader;
