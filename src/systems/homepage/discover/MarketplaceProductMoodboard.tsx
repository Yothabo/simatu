import React, { useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { rankMarketplaceProductSections } from './discovery-engine';

export type MarketplaceMoodboardProduct = {
  id: string;
  name: string;
  description?: string | null;
  public_description?: string | null;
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
}: Props) {
  const navigate = useNavigate();
  const location = useLocation();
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
    { key: 'trending', title: 'Trending', products: rankedSections.trending },
    { key: 'recommended', title: 'Recommended', products: rankedSections.recommended },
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
    navigate('/product/' + encodeURIComponent(product.id), {
      state: { product, categoryLabel, subcategoryLabel, backgroundLocation: location },
    });
  };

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
          <div
            className="marketplace-product-list-empty"
            role="note"
            aria-labelledby="marketplace-product-empty-title"
            style={{
              display: 'flex',
              minHeight: '38vh',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
              padding: '28px 20px 56px',
              textAlign: 'center',
            }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 48 48"
              width="44"
              height="44"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ color: 'rgba(244,241,236,.72)', marginBottom: 4 }}
            >
              <path d="M8 17.5 24 9l16 8.5v20a2.5 2.5 0 0 1-2.5 2.5h-27A2.5 2.5 0 0 1 8 37.5z" />
              <path d="M8 18h32M18 18v8h12v-8M24 29v6m-3-3h6" />
            </svg>
            <h3
              id="marketplace-product-empty-title"
              style={{ margin: 0, color: '#f4f1ec', fontSize: 19, fontWeight: 500, lineHeight: 1.3 }}
            >
              Nothing here just yet
            </h3>
            <p style={{ maxWidth: 340, margin: 0, color: 'rgba(244,241,236,.68)', fontSize: 14, lineHeight: 1.6 }}>
              We’re adding products to this collection. Explore another subcategory or check back soon.
            </p>
          </div>
        )}
      </section>


    </>
  );
}
