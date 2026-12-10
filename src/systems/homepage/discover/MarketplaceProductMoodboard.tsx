import React, { useMemo, useRef, useState } from 'react';
import { rankMarketplaceProductSections } from './discovery-engine';

export type MarketplaceMoodboardProduct = {
  id: string;
  name: string;
  description?: string | null;
  price?: number;
  image_url?: string | null;
  brand?: string;
  sku?: string | null;
  variants?: Array<{ id: string; sku: string; name?: string; price: number; options?: Record<string, unknown> }>;
  attributes?: Array<{ label: string; data_type: string; unit?: string | null; value: unknown }>;
  created_at?: string | null;
  published_at?: string | null;
  sales_count?: number;
  orders_count?: number;
  views_count?: number;
  stock_status?: string;
  is_available?: boolean;
  is_recommended?: boolean;
  is_featured?: boolean;
  sort_order?: number;
  recent_sales_count?: number;
  recent_engagement_count?: number;
  previous_sales_count?: number;
  previous_engagement_count?: number;
  trend_score?: number;
  previous_trend_score?: number;
  new_arrivals_window_days?: number;
};

type Props = {
  products: MarketplaceMoodboardProduct[];
  loading?: boolean;
  error?: string;
  categoryLabel: string;
  subcategoryLabel: string;
  onAddToCart?: (
    product: MarketplaceMoodboardProduct,
    variant: NonNullable<MarketplaceMoodboardProduct['variants']>[number] | undefined,
    quantity: number,
  ) => void;
};

type SectionKey = 'recommended' | 'trending' | 'popular' | 'new-arrivals' | 'featured' | 'all';

type ProductSectionRailProps = {
  sectionKey: SectionKey;
  title: string;
  products: MarketplaceMoodboardProduct[];
  active: boolean;
  categoryLabel: string;
  subcategoryLabel: string;
  onOpenProduct: (product: MarketplaceMoodboardProduct) => void;
};

const formatPrice = (value?: number) =>
  typeof value === 'number'
    ? 'R' + value.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : 'Price unavailable';

function ProductSectionRail({
  sectionKey,
  title,
  products,
  active,
  categoryLabel,
  subcategoryLabel,
  onOpenProduct,
}: ProductSectionRailProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const pages = useMemo(
    () => Array.from({ length: Math.ceil(products.length / 4) }, (_, index) => products.slice(index * 4, index * 4 + 4)),
    [products],
  );

  const pageIndexFromScroll = () => {
    const track = trackRef.current;
    if (!track) return 0;
    const children = Array.from(track.children) as HTMLElement[];
    if (!children.length) return 0;
    return children.reduce((nearest, child, index) =>
      Math.abs(child.offsetLeft - track.scrollLeft) < Math.abs(children[nearest].offsetLeft - track.scrollLeft)
        ? index
        : nearest, 0);
  };

  const goToPage = (nextPage: number) => {
    const bounded = Math.max(0, Math.min(pages.length - 1, nextPage));
    setPage(bounded);
    const target = trackRef.current?.children[bounded] as HTMLElement | undefined;
    if (target) trackRef.current?.scrollTo({ left: target.offsetLeft, behavior: 'smooth' });
  };

  return (
    <section
      className={
        'marketplace-product-list-section marketplace-product-list-section--' +
        sectionKey +
        ' marketplace-product-discovery-snap-section' +
        (active ? ' is-active' : '')
      }
    >
      <header className="marketplace-product-list-section__header">
        <h2>{title}</h2>
        <span>{products.length} products</span>
      </header>

      <div
        className="marketplace-product-recommended-carousel"
        ref={trackRef}
        onScroll={() => setPage(pageIndexFromScroll())}
        aria-label={title + ' product pages'}
      >
        {pages.map((pageProducts, pageIndex) => (
          <div
            className="marketplace-product-recommended-page"
            key={pageIndex}
            aria-label={title + ' page ' + (pageIndex + 1)}
          >
            {pageProducts.map((product) => {
              const available = product.stock_status !== 'out_of_stock' && product.is_available !== false;
              return (
                <button
                  type="button"
                  className="marketplace-product-list-row"
                  key={product.id}
                  onClick={() => onOpenProduct(product)}
                  aria-label={'View ' + product.name}
                >
                  <div className="marketplace-product-list-row__image">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                      />
                    ) : (
                      <div className="marketplace-product-tile__placeholder" />
                    )}
                  </div>
                  <div className="marketplace-product-list-row__details">
                    <strong>{product.name}</strong>
                    <span>{categoryLabel} · {subcategoryLabel}</span>
                    <div className="marketplace-product-list-row__meta">
                      <b>{formatPrice(product.price)}</b>
                      <small>{available ? 'Available' : 'Sold out'}</small>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {pages.length > 1 && (
        <div className="marketplace-product-recommended-pagination">
          <button
            type="button"
            onClick={() => goToPage(page - 1)}
            disabled={page === 0}
            aria-label={'Previous ' + title + ' page'}
          >
            ‹
          </button>
          <div>
            {pages.map((_, index) => (
              <button
                type="button"
                key={index}
                className={page === index ? 'is-active' : ''}
                onClick={() => goToPage(index)}
                aria-label={'Go to ' + title + ' page ' + (index + 1)}
              />
            ))}
          </div>
          <span>{page + 1} / {pages.length}</span>
          <button
            type="button"
            onClick={() => goToPage(page + 1)}
            disabled={page === pages.length - 1}
            aria-label={'Next ' + title + ' page'}
          >
            ›
          </button>
        </div>
      )}
    </section>
  );
}

export default function MarketplaceProductMoodboard({
  products,
  loading = false,
  error = '',
  categoryLabel,
  subcategoryLabel,
  onAddToCart,
}: Props) {
  const [activeProduct, setActiveProduct] = useState<MarketplaceMoodboardProduct | null>(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const discoveryRef = useRef<HTMLDivElement>(null);
  const [activeSection, setActiveSection] = useState(0);

  const rankedProducts = useMemo(
    () => products.map((product) => ({
      ...product,
      createdAt: product.created_at || product.published_at || undefined,
      salesCount: Number(product.sales_count ?? product.orders_count ?? 0),
      recentSalesCount: Number(product.recent_sales_count ?? 0),
      recentEngagementCount: Number(product.recent_engagement_count ?? 0),
      trendScore: Number(product.trend_score ?? 0),
      previousTrendScore: Number(product.previous_trend_score ?? 0),
      isRecommended: product.is_recommended === true,
      isFeatured: product.is_featured === true,
      sortOrder: Number(product.sort_order ?? 0),
      newArrivalsWindowDays: Number(product.new_arrivals_window_days ?? 30),
    })),
    [products],
  );

  const rankedSections = useMemo(
    () => rankMarketplaceProductSections(rankedProducts, 8),
    [rankedProducts],
  );

  const sectionDefinitions: Array<{ key: SectionKey; title: string; products: MarketplaceMoodboardProduct[] }> = [
    { key: 'recommended', title: 'Recommended', products: rankedSections.recommended },
    { key: 'trending', title: 'Trending', products: rankedSections.trending },
    { key: 'popular', title: 'Popular', products: rankedSections.popular },
    { key: 'new-arrivals', title: 'New arrivals', products: rankedSections['new-arrivals'] },
    { key: 'featured', title: 'Featured', products: rankedSections.featured },
    { key: 'all', title: 'All products', products: rankedSections.all },
  ];
  const visibleSections = sectionDefinitions.filter((section) => section.products.length > 0);

  const onDiscoveryScroll = () => {
    const container = discoveryRef.current;
    if (!container) return;
    const sections = Array.from(
      container.querySelectorAll<HTMLElement>('.marketplace-product-discovery-snap-section'),
    );
    if (!sections.length) {
      setActiveSection(-1);
      return;
    }
    const nearest = sections.reduce((best, section, index) =>
      Math.abs(section.offsetTop - container.scrollTop) < Math.abs(sections[best].offsetTop - container.scrollTop)
        ? index
        : best, 0);
    setActiveSection(nearest);
  };

  const openProduct = (product: MarketplaceMoodboardProduct) => {
    setActiveProduct(product);
    setSelectedVariant(product.variants?.[0]?.id || '');
    setQuantity(1);
  };

  const selected = activeProduct?.variants?.find((variant) => variant.id === selectedVariant);
  const price = selected?.price ?? activeProduct?.price;

  return (
    <>
      <section
        ref={discoveryRef}
        onScroll={onDiscoveryScroll}
        className="marketplace-product-moodboard marketplace-product-discovery-snap-container"
        aria-label={subcategoryLabel + ' products'}
      >
        <div className="marketplace-product-moodboard__heading">
          <div>
            <p>{categoryLabel}</p>
            <h2>{subcategoryLabel}</h2>
          </div>
          <span>{products.length} products</span>
        </div>

        {visibleSections.map((section, index) => (
          <ProductSectionRail
            key={section.key}
            sectionKey={section.key}
            title={section.title}
            products={section.products}
            active={activeSection === index}
            categoryLabel={categoryLabel}
            subcategoryLabel={subcategoryLabel}
            onOpenProduct={openProduct}
          />
        ))}

        {!loading && !error && visibleSections.length === 0 && (
          <p className="marketplace-product-list-section__empty" role="note">
            No products are available in this subcategory yet.
          </p>
        )}
      </section>

      {activeProduct && (
        <div className="marketplace-product-detail__backdrop" onClick={() => setActiveProduct(null)}>
          <section
            className="marketplace-product-detail"
            role="dialog"
            aria-modal="true"
            aria-label={activeProduct.name}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="marketplace-product-detail__close"
              aria-label="Close details"
              onClick={() => setActiveProduct(null)}
            >
              ×
            </button>
            <div className="marketplace-product-detail__gallery">
              {activeProduct.image_url ? (
                <img
                  src={activeProduct.image_url}
                  alt={activeProduct.name}
                  onError={(event) => { event.currentTarget.style.display = 'none'; }}
                />
              ) : (
                <div className="marketplace-product-tile__placeholder" />
              )}
            </div>
            <div className="marketplace-product-detail__body">
              <p className="marketplace-product-detail__eyebrow">{categoryLabel} / {subcategoryLabel}</p>
              <h1>{activeProduct.name}</h1>
              {activeProduct.brand && <p className="marketplace-product-detail__brand">{activeProduct.brand}</p>}
              <p className="marketplace-product-detail__price">{formatPrice(price)}</p>
              <p className="marketplace-product-detail__description">
                {activeProduct.description || 'No description available.'}
              </p>
              {activeProduct.variants?.length ? (
                <label className="marketplace-product-detail__field">
                  Options
                  <select value={selectedVariant} onChange={(event) => setSelectedVariant(event.target.value)}>
                    {activeProduct.variants.map((variant) => (
                      <option key={variant.id} value={variant.id}>
                        {variant.name || Object.values(variant.options || {}).join(' · ') || variant.sku}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <div className="marketplace-product-detail__quantity">
                <span>Quantity</span>
                <div>
                  <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
                  <output>{quantity}</output>
                  <button type="button" onClick={() => setQuantity((value) => value + 1)}>+</button>
                </div>
              </div>
              <button
                type="button"
                className="marketplace-product-detail__cart"
                onClick={() => {
                  onAddToCart?.(activeProduct, selected, quantity);
                  setActiveProduct(null);
                }}
              >
                Add to cart
              </button>
              <div className="marketplace-product-detail__specs">
                <h3>Product details</h3>
                {activeProduct.attributes?.map((attribute, index) => (
                  <div key={index}>
                    <span>{attribute.label}</span>
                    <strong>{String(attribute.value)}{attribute.unit ? ' ' + attribute.unit : ''}</strong>
                  </div>
                ))}
                <div><span>SKU</span><strong>{activeProduct.sku || 'Pending'}</strong></div>
                <div>
                  <span>Availability</span>
                  <strong>
                    {activeProduct.stock_status === 'out_of_stock' || activeProduct.is_available === false
                      ? 'Sold out'
                      : 'Available'}
                  </strong>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
