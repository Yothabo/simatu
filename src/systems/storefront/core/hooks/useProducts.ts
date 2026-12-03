export type ProductCategory = string;

export type Product = {
  id: string;
  name: string;
  price: number;
  category: ProductCategory;
  subcategory: string;
  description: string | null;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  order_count: number;
  sizes?: string[];
  created_at: string;
};

/**
 * Legacy compatibility selector. Provider storefronts no longer read or
 * publish physical products; those records are managed by Simatu Marketplace.
 */
export function invalidateProductsCache(): void {
  // Intentionally empty: provider storefront product feeds are retired.
}

function timestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getFeaturedProducts(products: Product[], limit = 5): Product[] {
  return products
    .filter((product) => product.is_active === true)
    .slice()
    .sort((a, b) => {
      const orderDifference = (Number(b.order_count) || 0) - (Number(a.order_count) || 0);
      if (orderDifference !== 0) return orderDifference;

      const sortDifference = (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
      if (sortDifference !== 0) return sortDifference;

      return timestamp(b.created_at) - timestamp(a.created_at);
    })
    .slice(0, limit);
}

export function getCategoryProducts(
  products: Product[],
  category: ProductCategory,
  limit = 5,
): Product[] {
  return products
    .filter((product) => product.is_active === true && product.category === category)
    .slice()
    .sort((a, b) => {
      const sortDifference = (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
      if (sortDifference !== 0) return sortDifference;
      return timestamp(b.created_at) - timestamp(a.created_at);
    })
    .slice(0, limit);
}

/**
 * @deprecated Physical products are discovered and purchased through the
 * central marketplace, never through a provider storefront.
 */
export function useProducts() {
  return {
    products: [] as Product[],
    isLoading: false,
    error: null as string | null,
  };
}
