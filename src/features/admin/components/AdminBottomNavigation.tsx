import { useEffect, useRef, useState } from 'react';
import {
  FiGrid,
  FiPackage,
  FiSettings,
  FiBriefcase,
  FiShoppingBag,
  FiMoreHorizontal,
  FiCalendar,
  FiUsers,
} from 'react-icons/fi';
import { VscPackage } from 'react-icons/vsc';
import { FaOpencart } from 'react-icons/fa';
import type { Tab } from '../types/admin.types';
import AccentButton from './AccentButton';

type AdminBottomNavigationProps = {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  adminRole?: string;
};

export default function AdminBottomNavigation({
  activeTab,
  onTabChange,
  adminRole,
}: AdminBottomNavigationProps) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMoreOpen) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMoreOpen(false);
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isMoreOpen]);
  const isSuperAdmin = adminRole === 'super_admin';

  const primaryTabs: { tab: Tab; label: string; Icon: typeof FiGrid }[] = [
    { tab: 'overview', label: 'Overview', Icon: FiGrid },
    { tab: 'products', label: 'Products', Icon: VscPackage },
    ...(isSuperAdmin
      ? [{ tab: 'orders' as Tab, label: 'Orders', Icon: FaOpencart }]
      : []),
  ];

  const moreTabs: { tab: Tab; label: string; Icon: typeof FiGrid }[] = [
    { tab: 'bookings', label: 'Bookings', Icon: FiCalendar },
    ...(isSuperAdmin
      ? [
          { tab: 'customers' as Tab, label: 'Customers', Icon: FiUsers },
          { tab: 'inventory' as Tab, label: 'Inventory', Icon: FiPackage },
          { tab: 'marketplace' as Tab, label: 'Discovery', Icon: FiShoppingBag },
        ]
      : []),
    { tab: 'business', label: 'Business', Icon: FiBriefcase },
    { tab: 'settings', label: 'Settings', Icon: FiSettings },
  ];

  const isMoreActive = moreTabs.some(({ tab }) => activeTab === tab);

  const selectTab = (tab: Tab) => {
    onTabChange(tab);
    setIsMoreOpen(false);
  };

  return (
    <nav
      aria-label="Admin navigation"
      className="fixed inset-x-0 bottom-0 z-50"
      style={{
        paddingInline: 'var(--admin-space-sm, 12px)',
        paddingBottom: 'max(var(--admin-space-sm, 12px), env(safe-area-inset-bottom))',
      }}
    >
      <div
        className="relative mx-auto flex items-center justify-around"
        style={{
          maxWidth: 'var(--admin-bottom-nav-max-width)',
          paddingInline: 'var(--admin-space-xs, 8px)',
          paddingBlock: 'var(--admin-space-xs, 8px)',
          borderRadius: 'var(--ds-radius-xl, 0.75rem)',
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: 'var(--admin-border-subtle)',
          backgroundColor: 'var(--admin-surface)',
          boxShadow: 'var(--admin-shadow-mobile-nav)',
        }}
      >
        {primaryTabs.map(({ tab, label, Icon }) => {
          const isActive = activeTab === tab;
          return (
            <AccentButton
              key={tab}
              variant={isActive ? 'dark' : 'transparent'}
              shape="tab"
              onClick={() => selectTab(tab)}
              ariaLabel={label}
              ariaCurrent={isActive ? 'page' : undefined}
              style={{ border: 0 }}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </AccentButton>
          );
        })}

        <div className="relative">
          <button
            type="button"
            aria-label="More admin sections"
            aria-haspopup="menu"
            aria-expanded={isMoreOpen}
            onClick={() => setIsMoreOpen((open) => !open)}
            className={`admin-btn admin-btn-tab ${isMoreActive || isMoreOpen ? 'admin-btn-dark' : 'admin-btn-transparent'}`}
            style={{ border: 0 }}
          >
            <FiMoreHorizontal size={19} aria-hidden="true" />
            <span>More</span>
          </button>

          {isMoreOpen && (
            <div
              role="menu"
              aria-label="More admin sections"
              className="absolute bottom-full right-0 mb-3 flex min-w-48 flex-col gap-1 rounded-xl border p-2"
              style={{
                borderColor: 'var(--admin-border-subtle)',
                backgroundColor: 'var(--admin-surface)',
                boxShadow: 'var(--admin-shadow-mobile-nav)',
              }}
            >
              {moreTabs.map(({ tab, label, Icon }) => (
                <button
                  key={tab}
                  type="button"
                  role="menuitem"
                  onClick={() => selectTab(tab)}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left"
                  style={{
                    color: activeTab === tab
                      ? 'var(--admin-text-primary)'
                      : 'var(--admin-text-secondary)',
                    backgroundColor: activeTab === tab
                      ? 'var(--admin-surface-raised, var(--admin-border-subtle))'
                      : 'transparent',
                  }}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
