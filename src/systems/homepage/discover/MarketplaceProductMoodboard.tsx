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
};

type Props = { products: MarketplaceMoodboardProduct[]; categoryLabel: string; subcategoryLabel: string; onAddToCart?: (product: MarketplaceMoodboardProduct, variant: NonNullable<MarketplaceMoodboardProduct['variants']>[number] | undefined, quantity: number) => void };

const dateValue = (product: MarketplaceMoodboardProduct) => Date.parse(product.created_at || product.published_at || '') || 0;
const popularityValue = (product: MarketplaceMoodboardProduct) => Number(product.sales_count || product.orders_count || product.views_count || 0);

export default function MarketplaceProductMoodboard({ products, categoryLabel, subcategoryLabel, onAddToCart }: Props) {
  const [activeProduct, setActiveProduct] = useState<MarketplaceMoodboardProduct | null>(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeSection, setActiveSection] = useState(0);
  const carouselRef = useRef<HTMLDivElement>(null);
  const sections = [
    { title: 'Recommended', products },
    { title: 'New arrivals', products: [...products].sort((a, b) => dateValue(b) - dateValue(a)) },
    { title: 'Popular', products: [...products].sort((a, b) => popularityValue(b) - popularityValue(a)) },
  ];
  const openProduct = (product: MarketplaceMoodboardProduct) => { setActiveProduct(product); setSelectedVariant(product.variants?.[0]?.id || ''); setQuantity(1); };
  const goToSection = (index: number) => { setActiveSection(index); carouselRef.current?.scrollTo({ left: carouselRef.current.clientWidth * index, behavior: 'smooth' }); };
  const onCarouselScroll = () => { const track = carouselRef.current; if (!track) return; setActiveSection(Math.round(track.scrollLeft / Math.max(track.clientWidth, 1))); };
  const selected = activeProduct?.variants?.find(v => v.id === selectedVariant);
  const price = selected?.price ?? activeProduct?.price;
  const formatPrice = (value?: number) => typeof value === 'number' ? 'R' + value.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'Price unavailable';
  return <>
    <section className="marketplace-product-moodboard" aria-label={subcategoryLabel + ' products'}>
      <div className="marketplace-product-moodboard__heading"><div><p>{categoryLabel}</p><h2>{subcategoryLabel}</h2></div><span>{products.length} products</span></div>
      <nav className="marketplace-product-sections" aria-label="Product list sections">
        {sections.map((section, index) => <button key={section.title} type="button" className={activeSection === index ? 'is-active' : ''} onClick={() => goToSection(index)} aria-current={activeSection === index ? 'page' : undefined}>{section.title}</button>)}
      </nav>
      <div className="marketplace-product-list-carousel" ref={carouselRef} onScroll={onCarouselScroll} aria-label="Swipe between product lists">
        {sections.map(section => <div className="marketplace-product-list-slide" key={section.title} aria-label={section.title}>
          <div className="marketplace-product-list-scroll">
            {section.products.length ? section.products.map(product => {
              const available = product.stock_status !== 'out_of_stock' && product.is_available !== false;
              return <button type="button" className="marketplace-product-list-row" key={product.id} onClick={() => openProduct(product)} aria-label={'View ' + product.name}>
                <div className="marketplace-product-list-row__image">{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" decoding="async" onError={event => { event.currentTarget.style.display = 'none'; }} /> : <div className="marketplace-product-tile__placeholder" />}</div>
                <div className="marketplace-product-list-row__details"><strong>{product.name}</strong><span>{categoryLabel} · {subcategoryLabel}</span><div className="marketplace-product-list-row__meta"><b>{formatPrice(product.price)}</b><small>{available ? 'Available' : 'Sold out'}</small></div></div>
              </button>;
            }) : <div className="marketplace-product-list-empty">No products available in this section yet.</div>}
          </div>
        </div>)}
      </div>
      <div className="marketplace-product-section-dots" aria-hidden="true">{sections.map((section, index) => <span key={section.title} className={activeSection === index ? 'is-active' : ''} />)}</div>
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
