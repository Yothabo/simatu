import { FiGrid, FiPackage, FiSettings, FiBriefcase, FiShoppingBag, FiUsers } from 'react-icons/fi';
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
  const tabs: { tab: Tab; label: string; Icon: typeof FiGrid }[] = [
    { tab: 'overview', label: 'Overview', Icon: FiGrid },
    { tab: 'products', label: adminRole === 'super_admin' ? 'Products' : 'Services', Icon: VscPackage },
    ...(adminRole === 'super_admin' ? [
      { tab: 'orders' as Tab, label: 'Orders', Icon: FaOpencart },
      { tab: 'inventory' as Tab, label: 'Inventory', Icon: FiPackage },
      { tab: 'marketplace' as Tab, label: 'Discovery', Icon: FiShoppingBag },
      { tab: 'service-network' as Tab, label: 'Service network', Icon: FiUsers },
    ] : []),
    { tab: 'business', label: 'Business', Icon: FiBriefcase },
    { tab: 'settings', label: 'Settings', Icon: FiSettings },
  ];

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
        {tabs.map(({ tab, label, Icon }) => {
          const isActive = activeTab === tab;
          return (
            <AccentButton
              key={tab}
              variant={isActive ? 'dark' : 'transparent'}
              shape="tab"
              onClick={() => onTabChange(tab)}
              ariaLabel={label}
              ariaCurrent={isActive ? 'page' : undefined}
              style={{ border: 0 }}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </AccentButton>
          );
        })}
      </div>
    </nav>
  );
}
