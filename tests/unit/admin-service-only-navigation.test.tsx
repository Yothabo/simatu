import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import AdminBottomNavigation from '../../src/features/admin/components/AdminBottomNavigation';
import AdminServiceOverview from '../../src/features/admin/components/overview/AdminServiceOverview';
import AdminDashboardContent from '../../src/pages/admin/components/AdminDashboardContent';
import type { Tab } from '../../src/features/admin/types/admin.types';
import AdminDashboardContent from '../../src/pages/admin/components/AdminDashboardContent';
import type { Tab } from '../../src/features/admin/types/admin.types';

afterEach(cleanup);

describe('service-only administrator navigation', () => {
  it('gives provider administrators service, booking, activity and settings access only', () => {
    render(<AdminBottomNavigation activeTab="overview" onTabChange={vi.fn()} adminRole="store_admin" />);
    expect(screen.getByRole('button', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Services' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bookings' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More admin sections' }));
    const menu = screen.getByRole('menu', { name: 'More admin sections' });
    expect(within(menu).getByRole('menuitem', { name: 'Activity' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Settings' })).toBeInTheDocument();
    for (const retired of ['Products', 'Orders', 'Inventory', 'Customers', 'Business']) {
      expect(within(menu).queryByText(retired)).not.toBeInTheDocument();
    }
  });

  it('gives platform administrators Moodboard governance but no provider-owned service editor', () => {
    render(<AdminBottomNavigation activeTab="overview" onTabChange={vi.fn()} adminRole="super_admin" />);
    expect(screen.queryByRole('button', { name: 'Services' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bookings' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More admin sections' }));
    const menu = screen.getByRole('menu', { name: 'More admin sections' });
    expect(within(menu).getByRole('menuitem', { name: 'Moodboard' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Activity' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Settings' })).toBeInTheDocument();
    expect(within(menu).queryByText('Products')).not.toBeInTheDocument();
    expect(within(menu).queryByText('Orders')).not.toBeInTheDocument();
  });

  it('shows service operations and routes to the selected section', () => {
    const onNavigate = vi.fn();
    render(<AdminServiceOverview adminRole="super_admin" userName="Platform Admin" onNavigate={onNavigate} />);
    expect(screen.getByRole('heading', { name: 'Platform operations' })).toBeInTheDocument();
    expect(screen.getByText('Moodboard and taxonomy')).toBeInTheDocument();
    expect(screen.queryByText(/sales|products|inventory|orders/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Manage Moodboard/ }));
    expect(onNavigate).toHaveBeenCalledWith('marketplace');
  });
  it('rejects persisted legacy commerce tabs instead of mounting retired screens', () => {
    const retiredTabs = ['products', 'orders', 'inventory', 'customers', 'business'];
    for (const legacyTab of retiredTabs) {
      const view = render(
        <AdminDashboardContent
          activeTab={legacyTab as Tab}
          setActiveTab={vi.fn()}
          adminRole="super_admin"
          userName="Platform Admin"
          accessToken="test-token"
          activities={[]}
          isLoadingActivities={false}
        />,
      );
      expect(screen.getByText('This section is no longer available')).toBeInTheDocument();
      expect(screen.queryByText(/product catalogue|inventory balances|customer directory/i)).not.toBeInTheDocument();
      view.unmount();
    }
  });

  it('keeps the provider service menu available to provider administrators', () => {
    render(<AdminServiceOverview adminRole="store_admin" userName="Provider Admin" onNavigate={vi.fn()} />);
    expect(screen.getByText('Your service menu')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Manage services/ })).toBeInTheDocument();
  });

  it('rejects legacy commerce tabs instead of rendering retired administration screens', () => {
    const retiredTabs = ['products', 'orders', 'inventory', 'customers', 'business'];
    for (const legacyTab of retiredTabs) {
      const view = render(
        <AdminDashboardContent
          activeTab={legacyTab as Tab}
          setActiveTab={vi.fn()}
          adminRole="super_admin"
          userName="Platform Admin"
          accessToken="test-token"
          activities={[]}
          isLoadingActivities={false}
        />,
      );
      expect(screen.getByRole('heading', { name: 'This section is no longer available' })).toBeInTheDocument();
      expect(screen.queryByText(/add a product|manage orders|product catalogue|customer directory/i)).not.toBeInTheDocument();
      view.unmount();
    }
  });

});
