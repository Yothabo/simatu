import React, { useEffect, useState, type ReactNode } from 'react';
import { FaHome, FaBars, FaTimes, FaThLarge } from 'react-icons/fa';
import { TiArrowBack } from 'react-icons/ti';
import './moodboard-search.css';
import './search-bar-expansion.css';

type DiscoveryCategory = { id: string; category: string; title: string; image: string; alt: string };

type MoodboardSearchBarProps = {
  value: string;
  onChange: (value: string) => void;
  onBack?: () => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  visible?: boolean;
  backIcon?: 'home' | 'arrow' | 'moodboard';
  fixed?: boolean;
  showMenu?: boolean;
  onMenuClick?: () => void;
  categories?: DiscoveryCategory[];
  activeCategory?: string | null;
  onCategorySelect?: (category: string) => void;
  onClearCategory?: () => void;
  onRandomDiscovery?: () => void;
  adminMenuContent?: ReactNode;
};

export default function MoodboardSearchBar({
  value,
  onChange,
  onBack,
  placeholder = 'What service are you looking for?',
  ariaLabel = 'Search for a service',
  className = '',
  visible = true,
  backIcon = 'home',
  fixed = false,
  showMenu = false,
  onMenuClick,
  categories = [],
  activeCategory = null,
  onCategorySelect,
  onClearCategory,
  onRandomDiscovery,
  adminMenuContent,
}: MoodboardSearchBarProps) {
  const menuExpanded = className.includes("menu-expanded");

  useEffect(() => {
    const handleDockRandomDiscovery = () => onRandomDiscovery?.();
    window.addEventListener('simatu:explore-randomly', handleDockRandomDiscovery);
    return () => window.removeEventListener('simatu:explore-randomly', handleDockRandomDiscovery);
  }, [onRandomDiscovery]);
  return (
    <div className={`kinetic-moodboard__search-header ${fixed ? 'moodboard-search-fixed' : ''} ${className}`} aria-hidden={!visible} style={!visible ? { transform: 'translate3d(0,-125%,0)', pointerEvents: 'none' } : undefined}>
      <div className={`kinetic-moodboard__search-row ${showMenu ? "has-menu" : ""}`}>
        {onBack && <button type="button" className="kinetic-moodboard__search-back" aria-label="Back" onClick={onBack} tabIndex={visible ? 0 : -1}>{backIcon === 'arrow' ? <TiArrowBack size={21} aria-hidden="true" /> : backIcon === 'moodboard' ? <FaThLarge size={18} aria-hidden="true" /> : <FaHome size={18} aria-hidden="true" />}</button>}
        <div className={`kinetic-moodboard__search-shell ${showMenu ? "has-menu" : ""}`}>
          {menuExpanded ? (
            <nav className="kinetic-moodboard__discover-tools" aria-label={adminMenuContent ? 'Moodboard admin menu' : 'Discover tools'}>
              {adminMenuContent != null ? adminMenuContent : null}
              {adminMenuContent == null && (<>
              {activeCategory && <div className="kinetic-moodboard__active-category"><span>Showing {activeCategory}</span><button type="button" onClick={() => { onClearCategory?.(); onMenuClick?.(); }}>Show all discoveries</button></div>}
              </>)}
            </nav>
          ) : (
            <input className="kinetic-moodboard__search-input" type="search" placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} tabIndex={visible ? 0 : -1} aria-label={ariaLabel} />
          )}
        </div>
        {showMenu && <button type="button" className="kinetic-moodboard__menu-button" aria-label={className.includes("menu-expanded") ? "Close menu" : "Open menu"} onClick={onMenuClick} tabIndex={visible ? 0 : -1}>{className.includes("menu-expanded") ? <FaTimes aria-hidden="true" /> : <FaBars aria-hidden="true" />}</button>}

      </div>
    </div>
  );
}
