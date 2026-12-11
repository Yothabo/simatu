import AdminOverview from '../../../features/admin/components/overview';
import AdminProducts from '../../../features/admin/components/AdminProducts';
import AdminInventory from '../../../features/admin/components/inventory/AdminInventory';
import AdminOrders from '../../../features/admin/components/AdminOrders';
import AdminActivities from '../../../features/admin/components/AdminActivities';
import AdminBusinessCenter from '../../../features/admin/components/business-center/AdminBusinessCenter';
import AdminSettingsTab from '../../../features/admin/components/AdminSettingsTab';
import SimatuMarketplaceAdmin from '../../../features/admin/components/SimatuMarketplaceAdmin';
import AdminProviderBookings from '../../../features/admin/components/provider-bookings/AdminProviderBookings';
import AdminMarketplaceCustomers from '../../../features/admin/components/customers/AdminMarketplaceCustomers';
import type { AdminDashboardContentProps } from './AdminDashboardContent.types';

export default function AdminDashboardContent({
  activeTab,
  setActiveTab,
  adminRole,
  userId,
  userName,
  accessToken,
  products,
  orders,
  activities,
  productsLoadError,
  ordersLoadError,
  isLoadingProducts,
  isLoadingOrders,
  isLoadingActivities,
  loadProducts,
  loadOrders,
  loadActivities,
  onAddProduct,
  onSelectProduct,
  onSelectOrder,
  categoryFilter,
  setCategoryFilter,
  availableCategories,
  searchQuery,
  setSearchQuery,
  currentPage,
  setCurrentPage,
  filteredProducts,
  paginatedProducts,
  totalPages,
  orderFilter,
  setOrderFilter,
  orderSearch,
  setOrderSearch,
  orderPage,
  setOrderPage,
  filteredOrders,
  paginatedOrders,
  totalOrderPages,
}: AdminDashboardContentProps) {
  const isPlatformAdmin = adminRole === 'super_admin';

  return (
    <>
      {activeTab === 'overview' && (
        <AdminOverview
          key={userId || 'admin-overview'}
          userId={userId}
          userName={userName}
          onAddProduct={onAddProduct}
          orders={orders}
          products={products}
          canAddProduct={isPlatformAdmin}
          onRefresh={async () => {
            await Promise.all([loadOrders(), loadProducts()]);
          }}
          ordersLoadError={ordersLoadError}
          productsLoadError={productsLoadError}
          isLoadingOrders={isLoadingOrders}
          isLoadingProducts={isLoadingProducts}
          activities={activities}
          isLoadingActivities={isLoadingActivities}
          onViewAllActivities={() => {
            setActiveTab('activities');
            void loadActivities();
          }}
        />
      )}

      {activeTab === 'products' && isPlatformAdmin && (
        <AdminProducts
          searchQuery={searchQuery}
          categoryFilter={categoryFilter}
          availableCategories={availableCategories}
          filteredProducts={filteredProducts}
          paginatedProducts={paginatedProducts}
          currentPage={currentPage}
          totalPages={totalPages}
          isLoadingProducts={isLoadingProducts}
          onSearchChange={(value) => {
            setSearchQuery(value);
            setCurrentPage(1);
          }}
          onCategoryChange={setCategoryFilter}
          onPageChange={setCurrentPage}
          onAddProduct={onAddProduct}
          onSelectProduct={onSelectProduct}
          onRefresh={() => void loadProducts()}
        />
      )}

      {activeTab === 'products' && !isPlatformAdmin && (
        <section className="admin-card-bg" style={{ padding: 'var(--admin-space-xl)', borderRadius: 'var(--ds-radius-lg)' }}>
          <h2 style={{ margin: 0, color: 'var(--admin-text-primary)', fontSize: 'var(--admin-size-heading-2)' }}>
            Product catalogue
          </h2>
          <p style={{ margin: 'var(--admin-space-xs) 0 0', color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-supporting)', lineHeight: 1.5 }}>
            Product catalogue management is handled centrally by platform administration.
          </p>
        </section>
      )}

      {activeTab === 'inventory' && isPlatformAdmin && (
        <AdminInventory accessToken={accessToken} />
      )}

      {activeTab === 'orders' && isPlatformAdmin && (
        <AdminOrders
          orderSearch={orderSearch}
          orderFilter={orderFilter}
          filteredOrders={filteredOrders}
          paginatedOrders={paginatedOrders}
          isLoadingOrders={isLoadingOrders}
          orderPage={orderPage}
          totalOrderPages={totalOrderPages}
          onSearchChange={(value) => {
            setOrderSearch(value);
            setOrderPage(1);
          }}
          onFilterChange={(value) => {
            setOrderFilter(value);
            setOrderPage(1);
          }}
          onPageChange={setOrderPage}
          onSelectOrder={onSelectOrder}
          onRefresh={() => void loadOrders()}
        />
      )}

      {activeTab === 'business' && <AdminBusinessCenter />}

      {activeTab === 'bookings' && <AdminProviderBookings accessToken={accessToken} adminRole={adminRole} />}

      {activeTab === 'customers' && isPlatformAdmin && <AdminMarketplaceCustomers accessToken={accessToken} />}

      {activeTab === 'marketplace' && isPlatformAdmin && (
        <SimatuMarketplaceAdmin accessToken={accessToken} onReturn={() => setActiveTab('overview')} />
      )}

      {activeTab === 'activities' && (
        <AdminActivities activities={activities} isLoadingActivities={isLoadingActivities} />
      )}

      {activeTab === 'settings' && (
        <AdminSettingsTab
          adminRole={adminRole}
          accessToken={accessToken}
        />
      )}
    </>
  );
}
