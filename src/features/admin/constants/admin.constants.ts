export const ADMIN_ITEMS_PER_PAGE = 20;
export const ADMIN_ORDERS_PER_PAGE = 20;

export const ADMIN_STORAGE_KEYS = {
  productsCache: 'simatu-marketplace-admin-products-cache',
  ordersCache: 'yotaabo-admin-orders-cache',
  activitiesCache: 'yotaabo-admin-activities-cache',
  inventoryCache: 'yotaabo-admin-inventory-cache',
  productFormOpen: 'yotaabo-admin-product-form-open',
  productEditing: 'yotaabo-admin-product-editing',
  productFormDraft: 'simatu-marketplace-admin-product-form-draft',
  overviewDateFilter: 'yotaabo-admin-overview-date-filter',
} as const;
