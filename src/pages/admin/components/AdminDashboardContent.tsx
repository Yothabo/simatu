import AdminOverview from '../../../features/admin/components/overview';
import AdminProducts from '../../../features/admin/components/AdminProducts';
import AdminInventory from '../../../features/admin/components/inventory/AdminInventory';
import AdminOrders from '../../../features/admin/components/AdminOrders';
import AdminActivities from '../../../features/admin/components/AdminActivities';
import AdminBusinessCenter from '../../../features/admin/components/business-center/AdminBusinessCenter';
import AdminSettingsTab from '../../../features/admin/components/AdminSettingsTab';
import SimatuMarketplaceAdmin from '../../../features/admin/components/SimatuMarketplaceAdmin';
import AdminProviderNetwork from '../../../features/admin/components/AdminProviderNetwork';
import ProviderServicesAdmin from '../../../features/admin/components/provider-services/ProviderServicesAdmin';
import type { AdminDashboardContentProps } from './AdminDashboardContent.types';

export default function AdminDashboardContent({
  activeTab,
  setActiveTab,
  adminRole,
  adminStoreSlug,
  storeCreatedAt,
  adminTheme,
  setAdminTheme,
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
  storefrontFilter,
  setStorefrontFilter,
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
          storefrontFilter="all"
          onStorefrontChange={() => undefined}
          canSwitchStore={false}
          canAddProduct={isPlatformAdmin}
          storeCreatedAt={storeCreatedAt}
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

      {activeTab === 'products' && !isPlatformAdmin && (
        <ProviderServicesAdmin accessToken={accessToken} />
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

      {activeTab === 'inventory' && isPlatformAdmin && (
        <AdminInventory
          storefrontFilter="all"
          accessToken={accessToken}
          userId={userId}
        />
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
          storefrontFilter="all"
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

      {activeTab === 'marketplace' && isPlatformAdmin && (
        <SimatuMarketplaceAdmin accessToken={accessToken} onReturn={() => setActiveTab('overview')} />
      )}

      {activeTab === 'service-network' && isPlatformAdmin && (
        <AdminProviderNetwork accessToken={accessToken} />
      )}

      {activeTab === 'activities' && (
        <AdminActivities activities={activities} isLoadingActivities={isLoadingActivities} />
      )}

      {activeTab === 'settings' && (
        <AdminSettingsTab
          adminTheme={adminTheme}
          toggleTheme={() => setAdminTheme((current) => current === 'light' ? 'dark' : 'light')}
          storefrontFilter={storefrontFilter}
          setStorefrontFilter={setStorefrontFilter}
          adminRole={adminRole}
          adminStoreSlug={adminStoreSlug}
          accessToken={accessToken}
        />
      )}
    </>
  );
}
