import React, { useMemo, useRef, useState } from 'react';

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
};

type Props = { products: MarketplaceMoodboardProduct[]; categoryLabel: string; subcategoryLabel: string; fallbackImage?: string; demoImagePool?: string[]; onAddToCart?: (product: MarketplaceMoodboardProduct, variant: NonNullable<MarketplaceMoodboardProduct['variants']>[number] | undefined, quantity: number) => void };

const demoDescriptions = [
  'A carefully selected everyday option from this collection.',
  'A popular pick for this part of the marketplace.',
  'A distinctive find selected for this category.',
  'A practical choice with a considered design.',
  'A standout option from the latest collection.',
];
const demoPrices = [249, 329, 399, 449, 279];
const demoImageIds = [
  'photo-1792232017889-72eded6ebb8b',
  'photo-1606964212916-4d23bf4044cb',
  'photo-1793741158371-8ba3504f20a2',
  'photo-1588609021245-df09ceb07de7',
  'photo-1512117245022-861aeca0d689',
  'photo-1793655915835-a6322663f6c3',
  'photo-1598033129183-c4f50c736f10',
  'photo-1529139574466-a303027c1d8b',
  'photo-1539109136881-3be0616acf4b',
  'photo-1483985988355-763728e1935b',
  'photo-1485230895905-ec40ba36b9bc',
  'photo-1490481651871-ab68de25d43d',
  'photo-1503342217505-b0a15ec3261c',
  'photo-1515886657613-9f3515b0c78f',
  'photo-1525507119028-ed4c629a60a3',
  'photo-1551232864-3f0890e580d9',
  'photo-1551488831-00ddcb6c6bd3',
  'photo-1566206091558-7f218b696731',
];
const demoImage = (index: number) => `https://images.unsplash.com/${demoImageIds[index % demoImageIds.length]}?auto=format&fit=crop&w=1000&q=85`;
const demoNameStyles = ['Essential', 'Everyday Pick', 'Signature', 'Classic', 'Featured'];

export default function MarketplaceProductMoodboard({ products, categoryLabel, subcategoryLabel, fallbackImage, demoImagePool = [], onAddToCart }: Props) {
  const [activeProduct, setActiveProduct] = useState<MarketplaceMoodboardProduct | null>(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const trackRef = useRef<HTMLDivElement>(null);
  const previewProducts = useMemo(() => {
    if (products.length) return products;
    const slug = subcategoryLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const hash = Array.from(slug).reduce((value, character) => ((value * 31) + character.charCodeAt(0)) >>> 0, 7);
    const imagePool = demoImagePool.filter((url, index, all) => Boolean(url) && all.indexOf(url) === index);
    const productNames = demoNameStyles.map((style) => subcategoryLabel + ' ' + style);
    return productNames.map((name, index) => {
      const poolIndex = (hash + index) % Math.max(imagePool.length, 1);
      const imageUrl = imagePool.length > index
        ? imagePool[poolIndex]
        : imagePool.length > 0 && index < imagePool.length
          ? imagePool[poolIndex]
          : demoImage(hash + index);
      return {
        id: 'prototype-' + slug + '-' + index,
        name,
        description: demoDescriptions[index],
        price: demoPrices[index],
        image_url: imageUrl || fallbackImage || null,
        sku: 'DEMO-' + slug.toUpperCase() + '-' + String(index + 1).padStart(2, '0'),
        brand: index === 0 ? 'Simatu Edit' : undefined,
        variants: index === 0 ? [
          { id: 'v-' + slug + '-s', sku: 'DEMO-' + slug + '-S', name: 'Small', price: demoPrices[index], options: { size: 'S' } },
          { id: 'v-' + slug + '-m', sku: 'DEMO-' + slug + '-M', name: 'Medium', price: demoPrices[index], options: { size: 'M' } },
          { id: 'v-' + slug + '-l', sku: 'DEMO-' + slug + '-L', name: 'Large', price: demoPrices[index], options: { size: 'L' } },
        ] : [],
        attributes: [{ label: 'Collection', data_type: 'text', value: subcategoryLabel }, { label: 'Category', data_type: 'text', value: categoryLabel }],
      };
    });
  }, [products, categoryLabel, subcategoryLabel, fallbackImage, demoImagePool]);
  const columns = Math.ceil(Math.max(previewProducts.length, 1) / 4);
  const onBoardWheel = (event: React.WheelEvent<HTMLDivElement>) => { const track = trackRef.current; if (!track || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return; const max = track.scrollWidth - track.clientWidth; const canMove = event.deltaY > 0 ? track.scrollLeft < max - 1 : track.scrollLeft > 0; if (canMove) { event.preventDefault(); track.scrollLeft += event.deltaY; } };
  const openProduct = (product: MarketplaceMoodboardProduct) => { setActiveProduct(product); setSelectedVariant(product.variants?.[0]?.id || ''); setQuantity(1); };
  const selected = activeProduct?.variants?.find(v => v.id === selectedVariant);
  const price = selected?.price ?? activeProduct?.price;
  return <>
    <section className="marketplace-product-moodboard" aria-label={subcategoryLabel + ' products'} style={{ height: `calc(100dvh + ${Math.max(columns - 1, 0)} * min(38vw, 360px))` }}><div className="marketplace-product-moodboard__sticky">
      <header className="marketplace-product-moodboard__heading">
        <div><p>{categoryLabel}</p><h2>{subcategoryLabel}</h2></div>
        <span>{previewProducts.length} items</span>
      </header>
      <div className="marketplace-product-moodboard__canvas" ref={trackRef} onWheel={onBoardWheel} tabIndex={0} aria-label="Scroll products horizontally">
        {previewProducts.map((product, index) => {
          const available = (product as any).stock_status !== 'out_of_stock' && (product as any).is_available !== false;
          return <button type="button" className="marketplace-product-tile" key={product.id} style={{ gridColumn: `${(index % 4) * 2 + 1} / span 2`, gridRow: `${Math.floor(index / 4) * 2 + 1} / span 2` }} onClick={() => openProduct(product)} aria-label={'View ' + product.name}>
            <div className="marketplace-product-tile__image">
              {product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" decoding="async"/> : <div className="marketplace-product-tile__placeholder">{subcategoryLabel}</div>}
              <div className="marketplace-product-tile__shade"/>
              <span className="marketplace-product-tile__availability">{available ? 'Available' : 'Sold out'}</span>
              <strong>{product.name}</strong>
              <span className="marketplace-product-tile__description">{product.description || demoDescriptions[index % demoDescriptions.length]}</span>
              <span className="marketplace-product-tile__price">{typeof product.price === 'number' ? 'R' + product.price.toLocaleString('en-ZA',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Price unavailable'}</span>
            </div>
          </button>;
        })}
      </div>
      </div>
    </section>
    {activeProduct && <div className="marketplace-product-detail__backdrop" onClick={() => setActiveProduct(null)}>
      <section className="marketplace-product-detail" role="dialog" aria-modal="true" aria-label={activeProduct.name} onClick={event => event.stopPropagation()}>
        <button type="button" className="marketplace-product-detail__close" aria-label="Close details" onClick={() => setActiveProduct(null)}>×</button>
        <div className="marketplace-product-detail__gallery">
          {activeProduct.image_url ? <img src={activeProduct.image_url} alt={activeProduct.name}/> : <div className="marketplace-product-tile__placeholder">{subcategoryLabel}</div>}
        </div>
        <div className="marketplace-product-detail__body">
          <p className="marketplace-product-detail__eyebrow">{categoryLabel} / {subcategoryLabel}</p>
          <h1>{activeProduct.name}</h1>
          {activeProduct.brand && <p className="marketplace-product-detail__brand">{activeProduct.brand}</p>}
          <p className="marketplace-product-detail__price">{typeof price === 'number' ? 'R' + price.toLocaleString('en-ZA',{minimumFractionDigits:2,maximumFractionDigits:2}) : 'Price unavailable'}</p>
          <p className="marketplace-product-detail__description">{activeProduct.description || demoDescriptions[0]}</p>
          {activeProduct.variants?.length ? <label className="marketplace-product-detail__field">Options<select value={selectedVariant} onChange={event => setSelectedVariant(event.target.value)}>{activeProduct.variants.map(variant => <option key={variant.id} value={variant.id}>{variant.name || Object.values(variant.options || {}).join(' · ') || variant.sku}</option>)}</select></label> : null}
          <div className="marketplace-product-detail__quantity"><span>Quantity</span><div><button type="button" onClick={() => setQuantity(value => Math.max(1,value-1))}>−</button><output>{quantity}</output><button type="button" onClick={() => setQuantity(value => value+1)}>+</button></div></div>
          <button type="button" className="marketplace-product-detail__cart" onClick={() => { onAddToCart?.(activeProduct, selected, quantity); setActiveProduct(null); }}>Add to cart</button>
          <div className="marketplace-product-detail__specs"><h3>Product details</h3>{activeProduct.attributes?.map((attribute,index) => <div key={index}><span>{attribute.label}</span><strong>{String(attribute.value)}{attribute.unit ? ' '+attribute.unit : ''}</strong></div>)}<div><span>SKU</span><strong>{activeProduct.sku || 'Pending'}</strong></div><div><span>Availability</span><strong>Available</strong></div></div>
        </div>
      </section>
    </div>}
  </>;
}
