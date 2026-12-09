import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useGlobalCart } from '../../../shared/cart/CartContext';
import MarketplaceProductMoodboard from '../discover/MarketplaceProductMoodboard';
import { getMarketById, getSubcategories } from '../discover/discovery-taxonomy';

type Product = {
  id: string;
  name: string;
  description?: string | null;
  price?: number;
  image_url?: string | null;
  brand?: string;
  sku?: string | null;
  variants?: Array<{
    id: string;
    sku: string;
    name?: string;
    price: number;
    options?: Record<string, unknown>;
  }>;
  attributes?: Array<{
    label: string;
    data_type: string;
    unit?: string | null;
    value: unknown;
  }>;
  category_slug?: string;
  category_name?: string;
  subcategory_slug?: string;
  subcategory_name?: string;
  created_at?: string | null;
  is_recommended?: boolean;
  is_featured?: boolean;
  sort_order?: number;
  sales_count?: number;
  recent_sales_count?: number;
  recent_engagement_count?: number;
  trend_score?: number;
  previous_trend_score?: number;
  new_arrivals_window_days?: number;
};

export default function MarketplaceProductDiscoveryPage() {
  const { categoryId = '', subcategoryId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { addToCart } = useGlobalCart();
  const market = getMarketById(categoryId);
  const subcategory = getSubcategories(categoryId).find(
    (item) => item.id === subcategoryId,
  );
  const state = location.state as {
    discovery?: any;
    subcategory?: any;
  } | null;
  const categoryLabel =
    state?.discovery?.category || market?.category || 'Discover';
  const subcategoryLabel =
    state?.subcategory?.title || subcategory?.title || subcategoryId;
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const marketplaceCategorySlug =
    categoryId === 'spaces' ? 'home-living' : categoryId;
  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetch('/api/marketplace-products', {
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Marketplace catalogue unavailable');
        }
        return Array.isArray(data.products) ? data.products : [];
      })
      .then((items) => {
        if (cancelled) return;

        // Physical products are centrally owned by Simatu Marketplace.
        // Provider storefront products must never enter this catalogue.
        const marketplaceProducts = items
          .filter(
            (product: any) =>
              product &&
              product.is_active === true &&
              product.marketplace_visible === true &&
              typeof product.id === 'string',
          )
          .map((product: any) => ({
            ...product,
            price: Number(product.price),
          }));

        setProducts(marketplaceProducts);
        setError('');
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setError(
            fetchError instanceof Error
              ? fetchError.message
              : 'Unable to load marketplace products',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const normalizeCatalogueKey = (value?: string | null) =>
    String(value || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const scoped = useMemo(
    () => products.filter((product) => {
      const categoryMatches =
        normalizeCatalogueKey(product.category_slug) === normalizeCatalogueKey(marketplaceCategorySlug)
        || normalizeCatalogueKey(product.category_name) === normalizeCatalogueKey(categoryLabel);
      const subcategoryMatches =
        normalizeCatalogueKey(product.subcategory_slug) === normalizeCatalogueKey(subcategoryId)
        || normalizeCatalogueKey(product.subcategory_name) === normalizeCatalogueKey(subcategoryLabel);
      return categoryMatches && subcategoryMatches;
    }),
    [products, marketplaceCategorySlug, subcategoryId, categoryLabel, subcategoryLabel],
  );

  return (
    <main
      className="marketplace-product-discovery-page"
      style={{
        position: 'relative',
        minHeight: '100dvh',
        height: '100dvh',
        overflow: 'hidden',
        background: '#111',
        color: '#f4f1ec',
      }}
    >
      <header
        style={{
          position: 'absolute',
          zIndex: 20,
          top: 0,
          left: 0,
          right: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: 'max(16px,env(safe-area-inset-top)) 18px 14px',
          background: 'linear-gradient(180,rgba(17,17,17,.82),transparent)',
        }}
      >
        <button
          type="button"
          onClick={() =>
            navigate('/discover/' + categoryId, {
              state: { discovery: state?.discovery },
            })
          }
          aria-label="Back to category"
          style={{
            width: 42,
            height: 42,
            border: '1px solid rgba(255,255,255,.25)',
            borderRadius: '50%',
            background: 'rgba(0,0,0,.2)',
            color: 'white',
            fontSize: 20,
          }}
        >
          ←
        </button>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 10,
              letterSpacing: '.14em',
              textTransform: 'uppercase',
              opacity: 0.65,
            }}
          >
            {categoryLabel}
          </div>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 500,
              lineHeight: 1.2,
              margin: 0,
            }}
          >
            {subcategoryLabel}
          </h1>
        </div>
        <span style={{ marginLeft: 'auto', fontSize: 12, opacity: 0.65 }}>
          {scoped.length} products
        </span>
      </header>

      <div style={{ position: 'absolute', inset: '0', paddingTop: 70 }}>
        <MarketplaceProductMoodboard
          products={scoped}
          loading={loading}
          error={error}
          categoryLabel={categoryLabel}
          subcategoryLabel={subcategoryLabel}
          onAddToCart={(product, variant, quantity) => {
            const price = variant?.price ?? product.price;
            if (typeof price !== 'number') {
              toast.error('Price unavailable');
              return;
            }

            addToCart({
              id: product.id,
              variantId: variant?.id,
              variantName: variant?.name,
              variantOptions: variant?.options || null,
              name: product.name + (variant?.name ? ' · ' + variant.name : ''),
              price: 'R ' + price.toFixed(2),
              placeholderColor: 'bg-[var(--sf-surface-soft)]',
              image_url: product.image_url ?? null,
              description: product.description ?? null,
              category: categoryLabel,
              size: null,
              quantity,
            });
            toast.success(quantity + ' × ' + product.name + ' added to cart');
          }}
        />
      </div>

      {loading && (
        <div
          role="status"
          style={{
            position: 'absolute',
            zIndex: 10,
            bottom: 24,
            left: 0,
            right: 0,
            textAlign: 'center',
            color: 'rgba(255,255,255,.7)',
          }}
        >
          Loading products…
        </div>
      )}
      {error && (
        <div
          role="alert"
          style={{
            position: 'absolute',
            zIndex: 10,
            bottom: 24,
            left: 0,
            right: 0,
            textAlign: 'center',
            color: '#fff',
          }}
        >
          {error}
        </div>
      )}
    </main>
  );
}
