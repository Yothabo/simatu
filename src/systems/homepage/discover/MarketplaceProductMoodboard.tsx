import React, { useRef, useState } from 'react';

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
  created_at?: string | null;
  published_at?: string | null;
  sales_count?: number;
  recent_sales_count?: number;
  recent_engagement_count?: number;
  trend_score?: number;
  previous_trend_score?: number;
  new_arrivals_window_days?: number;
};

type Props = { products: MarketplaceMoodboardProduct[]; loading?: boolean; error?: string; categoryLabel: string; subcategoryLabel: string; onAddToCart?: (product: MarketplaceMoodboardProduct, variant: NonNullable<MarketplaceMoodboardProduct['variants']>[number] | undefined, quantity: number) => void };

const dateValue = (product: MarketplaceMoodboardProduct) => Date.parse(product.created_at || product.published_at || '') || 0;
const popularityValue = (product: MarketplaceMoodboardProduct) => Number(product.sales_count || product.orders_count || product.views_count || 0);
const recommendationValue = (product: MarketplaceMoodboardProduct) => (product.is_recommended ? 1000 : 0) + Number(product.trend_score || 0) * 3 + Number(product.recent_sales_count || 0) * 4 + Number(product.recent_engagement_count || 0) * 2 + popularityValue(product);

export default function MarketplaceProductMoodboard({ products, loading = false, error = '', categoryLabel, subcategoryLabel, onAddToCart }: Props) {
  const [activeProduct, setActiveProduct] = useState<MarketplaceMoodboardProduct | null>(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [recommendedPage, setRecommendedPage] = useState(0);
  const [newArrivalsPage, setNewArrivalsPage] = useState(0);
  const [popularPage, setPopularPage] = useState(0);
  const recommendedRef = useRef<HTMLDivElement>(null);
  const newArrivalsRef = useRef<HTMLDivElement>(null);
  const popularRef = useRef<HTMLDivElement>(null);
  const discoveryRef = useRef<HTMLDivElement>(null);
  const [activeSection, setActiveSection] = useState(0);
  const onDiscoveryScroll = () => { const container = discoveryRef.current; if (!container) return; const sections = Array.from(container.querySelectorAll<HTMLElement>('.marketplace-product-discovery-snap-section')); const active = sections.reduce((nearest, section, index) => Math.abs(section.offsetTop - container.scrollTop) < Math.abs(sections[nearest].offsetTop - container.scrollTop) ? index : nearest, 0); setActiveSection(active); };
  const recommended = products.filter(product => product.is_recommended || Number(product.recent_sales_count || 0) > 0 || Number(product.recent_engagement_count || 0) > 0 || Number(product.trend_score || 0) > 0).sort((a, b) => recommendationValue(b) - recommendationValue(a) || dateValue(b) - dateValue(a));
  const recommendedPages = Array.from({ length: Math.ceil(recommended.length / 4) }, (_, page) => recommended.slice(page * 4, page * 4 + 4));
  const newArrivals = [...products].filter(product => { const created = dateValue(product); const days = Number(product.new_arrivals_window_days || 30); return created > 0 && created <= Date.now() && created >= Date.now() - days * 86400000; }).sort((a, b) => dateValue(b) - dateValue(a));
  const newArrivalsPages = Array.from({ length: Math.ceil(newArrivals.length / 4) }, (_, page) => newArrivals.slice(page * 4, page * 4 + 4));
  const popular = [...products].filter(product => popularityValue(product) > 0).sort((a, b) => popularityValue(b) - popularityValue(a));
  const emptyMessage = loading ? 'Loading marketplace products…' : error || (products.length ? 'No products qualify for this section yet.' : 'No published products are available in this subcategory yet.');
  const popularPages = Array.from({ length: Math.ceil(popular.length / 4) }, (_, page) => popular.slice(page * 4, page * 4 + 4));
  const openProduct = (product: MarketplaceMoodboardProduct) => { setActiveProduct(product); setSelectedVariant(product.variants?.[0]?.id || ''); setQuantity(1); };
  const pageIndexFromScroll = (track: HTMLDivElement) => { const pages = Array.from(track.children) as HTMLElement[]; if (!pages.length) return 0; return pages.reduce((nearest, page, index) => Math.abs(page.offsetLeft - track.scrollLeft) < Math.abs(pages[nearest].offsetLeft - track.scrollLeft) ? index : nearest, 0); }; const onRecommendedScroll = () => { const track = recommendedRef.current; if (track) setRecommendedPage(pageIndexFromScroll(track)); };
  const goToRecommendedPage = (page: number) => { setRecommendedPage(page); const track = recommendedRef.current; const target = track?.children[page] as HTMLElement | undefined; if (target) track?.scrollTo({ left: target.offsetLeft, behavior: 'smooth' }); };
  const syncPage = (ref: React.RefObject<HTMLDivElement>, setter: (page: number) => void) => { const track = ref.current; if (track) setter(pageIndexFromScroll(track)); };
  const goToPage = (ref: React.RefObject<HTMLDivElement>, setter: (page: number) => void, page: number) => { setter(page); const track = ref.current; const target = track?.children[page] as HTMLElement | undefined; if (target) track?.scrollTo({ left: target.offsetLeft, behavior: 'smooth' }); };
  const selected = activeProduct?.variants?.find(v => v.id === selectedVariant);
  const price = selected?.price ?? activeProduct?.price;
  const formatPrice = (value?: number) => typeof value === 'number' ? 'R' + value.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'Price unavailable';
  return <>
    <section ref={discoveryRef} onScroll={onDiscoveryScroll} className="marketplace-product-moodboard marketplace-product-discovery-snap-container" aria-label={subcategoryLabel + ' products'}>
      <div className="marketplace-product-moodboard__heading"><div><p>{categoryLabel}</p><h2>{subcategoryLabel}</h2></div><span>{products.length} products</span></div>
      <section className={"marketplace-product-list-section marketplace-product-list-section--recommended marketplace-product-discovery-snap-section" + (activeSection === 0 ? " is-active" : "")}>
        <header className="marketplace-product-list-section__header"><h2>Recommended</h2><span>{recommended.length} products</span></header>
        <div className="marketplace-product-recommended-carousel" ref={recommendedRef} onScroll={onRecommendedScroll} aria-label="Recommended products pages">
          {recommendedPages.map((pageProducts, pageIndex) => <div className="marketplace-product-recommended-page" key={pageIndex} aria-label={'Page ' + (pageIndex + 1)}>
            {pageProducts.map((product, productIndex) => {
              const available = product.stock_status !== 'out_of_stock' && product.is_available !== false;
              return <button type="button" className="marketplace-product-list-row" key={product.id} onClick={() => openProduct(product)} aria-label={'View ' + product.name}>
                <div className="marketplace-product-list-row__image">{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" decoding="async" onError={event => { event.currentTarget.style.display = 'none'; }} /> : <div className="marketplace-product-tile__placeholder" />}</div>
                <div className="marketplace-product-list-row__details"><strong>{product.name}</strong><span>{categoryLabel} · {subcategoryLabel}</span><div className="marketplace-product-list-row__meta"><b>{formatPrice(product.price)}</b><small>{available ? 'Available' : 'Sold out'}</small></div></div>
              </button>;
            })}
          </div>)}
        </div>
        {!recommended.length && <p className="marketplace-product-list-section__empty" role={loading ? 'status' : error ? 'alert' : 'note'}>{emptyMessage}</p>}
        {recommendedPages.length > 1 && <div className="marketplace-product-recommended-pagination"><button type="button" onClick={() => goToRecommendedPage(Math.max(0, recommendedPage - 1))} disabled={recommendedPage === 0} aria-label="Previous recommended products">‹</button><div>{recommendedPages.map((_, index) => <button type="button" key={index} className={recommendedPage === index ? 'is-active' : ''} onClick={() => goToRecommendedPage(index)} aria-label={'Go to recommended page ' + (index + 1)} />)}</div><span>{recommendedPage + 1} / {recommendedPages.length}</span><button type="button" onClick={() => goToRecommendedPage(Math.min(recommendedPages.length - 1, recommendedPage + 1))} disabled={recommendedPage === recommendedPages.length - 1} aria-label="Next recommended products">›</button></div>}
      </section>
      <section className={"marketplace-product-list-section marketplace-product-list-section--new-arrivals marketplace-product-discovery-snap-section" + (activeSection === 1 ? " is-active" : "")}><header className="marketplace-product-list-section__header"><h2>New arrivals</h2></header>
        <div className="marketplace-product-recommended-carousel" ref={newArrivalsRef} onScroll={() => syncPage(newArrivalsRef, setNewArrivalsPage)} aria-label="New arrivals product pages">
          {newArrivalsPages.map((pageProducts, pageIndex) => <div className="marketplace-product-recommended-page" key={pageIndex} aria-label={'New arrivals page ' + (pageIndex + 1)}>{pageProducts.map((product, productIndex) => {
          const available = product.stock_status !== 'out_of_stock' && product.is_available !== false;
          return <button type="button" className="marketplace-product-list-row" key={product.id} onClick={() => openProduct(product)} aria-label={'View ' + product.name}><div className="marketplace-product-list-row__image">{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" decoding="async" onError={event => { event.currentTarget.style.display = 'none'; }} /> : <div className="marketplace-product-tile__placeholder" />}</div><div className="marketplace-product-list-row__details"><strong>{product.name}</strong><span>{categoryLabel} · {subcategoryLabel}</span><div className="marketplace-product-list-row__meta"><b>{formatPrice(product.price)}</b><small>{available ? 'Available' : 'Sold out'}</small></div></div></button>;
        })}</div>)}
        </div>
        {!newArrivals.length && <p className="marketplace-product-list-section__empty" role={loading ? 'status' : error ? 'alert' : 'note'}>{emptyMessage}</p>}
        {newArrivalsPages.length > 1 && <div className="marketplace-product-recommended-pagination"><button type="button" onClick={() => goToPage(newArrivalsRef, setNewArrivalsPage, Math.max(0, newArrivalsPage - 1))} disabled={newArrivalsPage === 0} aria-label="Previous new arrivals page">‹</button><div>{newArrivalsPages.map((_, index) => <button type="button" key={index} className={newArrivalsPage === index ? 'is-active' : ''} onClick={() => goToPage(newArrivalsRef, setNewArrivalsPage, index)} aria-label={'Go to new arrivals page ' + (index + 1)} />)}</div><span>{newArrivalsPage + 1} / {newArrivalsPages.length}</span><button type="button" onClick={() => goToPage(newArrivalsRef, setNewArrivalsPage, Math.min(newArrivalsPages.length - 1, newArrivalsPage + 1))} disabled={newArrivalsPage === newArrivalsPages.length - 1} aria-label="Next new arrivals page">›</button></div>}
      </section>
      <section className={"marketplace-product-list-section marketplace-product-list-section--popular marketplace-product-discovery-snap-section" + (activeSection === 2 ? " is-active" : "")}><header className="marketplace-product-list-section__header"><h2>Popular</h2></header>
        <div className="marketplace-product-recommended-carousel" ref={popularRef} onScroll={() => syncPage(popularRef, setPopularPage)} aria-label="Popular product pages">
          {popularPages.map((pageProducts, pageIndex) => <div className="marketplace-product-recommended-page" key={pageIndex} aria-label={'Popular page ' + (pageIndex + 1)}>{pageProducts.map((product, productIndex) => {
          const available = product.stock_status !== 'out_of_stock' && product.is_available !== false;
          return <button type="button" className="marketplace-product-list-row" key={product.id} onClick={() => openProduct(product)} aria-label={'View ' + product.name}><div className="marketplace-product-list-row__image">{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" decoding="async" onError={event => { event.currentTarget.style.display = 'none'; }} /> : <div className="marketplace-product-tile__placeholder" />}</div><div className="marketplace-product-list-row__details"><strong>{product.name}</strong><span>{categoryLabel} · {subcategoryLabel}</span><div className="marketplace-product-list-row__meta"><b>{formatPrice(product.price)}</b><small>{available ? 'Available' : 'Sold out'}</small></div></div></button>;
        })}</div>)}
        </div>
        {!popular.length && <p className="marketplace-product-list-section__empty" role={loading ? 'status' : error ? 'alert' : 'note'}>{emptyMessage}</p>}
        {popularPages.length > 1 && <div className="marketplace-product-recommended-pagination"><button type="button" onClick={() => goToPage(popularRef, setPopularPage, Math.max(0, popularPage - 1))} disabled={popularPage === 0} aria-label="Previous popular page">‹</button><div>{popularPages.map((_, index) => <button type="button" key={index} className={popularPage === index ? 'is-active' : ''} onClick={() => goToPage(popularRef, setPopularPage, index)} aria-label={'Go to popular page ' + (index + 1)} />)}</div><span>{popularPage + 1} / {popularPages.length}</span><button type="button" onClick={() => goToPage(popularRef, setPopularPage, Math.min(popularPages.length - 1, popularPage + 1))} disabled={popularPage === popularPages.length - 1} aria-label="Next popular page">›</button></div>}
      </section>
    </section>
    {activeProduct && <div className="marketplace-product-detail__backdrop" onClick={() => setActiveProduct(null)}>
      <section className="marketplace-product-detail" role="dialog" aria-modal="true" aria-label={activeProduct.name} onClick={event => event.stopPropagation()}>
        <button type="button" className="marketplace-product-detail__close" aria-label="Close details" onClick={() => setActiveProduct(null)}>×</button>
        <div className="marketplace-product-detail__gallery">{activeProduct.image_url ? <img src={activeProduct.image_url} alt={activeProduct.name} onError={event => { event.currentTarget.style.display = 'none'; }} /> : <div className="marketplace-product-tile__placeholder" />}</div>
        <div className="marketplace-product-detail__body">
          <p className="marketplace-product-detail__eyebrow">{categoryLabel} / {subcategoryLabel}</p><h1>{activeProduct.name}</h1>
          {activeProduct.brand && <p className="marketplace-product-detail__brand">{activeProduct.brand}</p>}
          <p className="marketplace-product-detail__price">{formatPrice(price)}</p><p className="marketplace-product-detail__description">{activeProduct.description || 'No description available.'}</p>
          {activeProduct.variants?.length ? <label className="marketplace-product-detail__field">Options<select value={selectedVariant} onChange={event => setSelectedVariant(event.target.value)}>{activeProduct.variants.map(variant => <option key={variant.id} value={variant.id}>{variant.name || Object.values(variant.options || {}).join(' · ') || variant.sku}</option>)}</select></label> : null}
          <div className="marketplace-product-detail__quantity"><span>Quantity</span><div><button type="button" onClick={() => setQuantity(value => Math.max(1, value - 1))}>−</button><output>{quantity}</output><button type="button" onClick={() => setQuantity(value => value + 1)}>+</button></div></div>
          <button type="button" className="marketplace-product-detail__cart" onClick={() => { onAddToCart?.(activeProduct, selected, quantity); setActiveProduct(null); }}>Add to cart</button>
          <div className="marketplace-product-detail__specs"><h3>Product details</h3>{activeProduct.attributes?.map((attribute, index) => <div key={index}><span>{attribute.label}</span><strong>{String(attribute.value)}{attribute.unit ? ' ' + attribute.unit : ''}</strong></div>)}<div><span>SKU</span><strong>{activeProduct.sku || 'Pending'}</strong></div><div><span>Availability</span><strong>{activeProduct.stock_status === 'out_of_stock' || activeProduct.is_available === false ? 'Sold out' : 'Available'}</strong></div></div>
        </div>
      </section>
    </div>}
  </>;
}
