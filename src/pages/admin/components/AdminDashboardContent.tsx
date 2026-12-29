import AdminActivities from '../../../features/admin/components/AdminActivities';
import AdminSettingsTab from '../../../features/admin/components/AdminSettingsTab';
import SimatuMarketplaceAdmin from '../../../features/admin/components/SimatuMarketplaceAdmin';
import AdminProviderBookings from '../../../features/admin/components/provider-bookings/AdminProviderBookings';
import ProviderServicesAdmin from '../../../features/admin/components/provider-services/ProviderServicesAdmin';
import AdminServiceOverview from '../../../features/admin/components/overview/AdminServiceOverview';
import type { AdminDashboardContentProps } from './AdminDashboardContent.types';

export default function AdminDashboardContent({
  activeTab, setActiveTab, adminRole, userName, accessToken, activities, isLoadingActivities,
}: AdminDashboardContentProps) {
  const isPlatformAdmin = adminRole === 'super_admin';
  const isProviderAdmin = adminRole === 'store_admin';
  const isAvailableTab =
    activeTab === 'overview' || activeTab === 'bookings' || activeTab === 'activities' ||
    activeTab === 'settings' || (activeTab === 'services' && isProviderAdmin) ||
    (activeTab === 'marketplace' && isPlatformAdmin);

  return (
    <>
      {activeTab === 'overview' && (
        <AdminServiceOverview adminRole={adminRole} userName={userName} onNavigate={setActiveTab} />
      )}
      {activeTab === 'services' && isProviderAdmin && <ProviderServicesAdmin accessToken={accessToken} />}
      {activeTab === 'bookings' && <AdminProviderBookings accessToken={accessToken} adminRole={adminRole} />}
      {activeTab === 'marketplace' && isPlatformAdmin && (
        <SimatuMarketplaceAdmin accessToken={accessToken} onReturn={() => setActiveTab('overview')} />
      )}
      {activeTab === 'activities' && (
        <AdminActivities activities={activities} isLoadingActivities={isLoadingActivities} />
      )}
      {activeTab === 'settings' && <AdminSettingsTab adminRole={adminRole} accessToken={accessToken} />}
      {!isAvailableTab && (
        <section role="status" className="mx-auto w-full max-w-3xl px-4 py-12" style={{ color: 'var(--admin-text-primary)' }}>
          <h1 className="text-xl font-semibold">This section is no longer available</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--admin-text-secondary)' }}>
            Simatu administration now focuses on provider services, bookings and service discovery.
          </p>
          <button type="button" onClick={() => setActiveTab('overview')} className="mt-5 rounded-xl border px-4 py-2 text-sm font-semibold" style={{ borderColor: 'var(--admin-border-subtle)' }}>
            Return to overview
          </button>
        </section>
      )}
    </>
  );
}
