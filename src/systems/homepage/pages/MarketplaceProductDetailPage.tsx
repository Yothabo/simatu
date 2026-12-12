import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useGlobalCart } from '../../../shared/cart/CartContext';

type ProductVariant = { id: string; name?: string; price: number; attributes?: ProductAttribute[] };
type ProductAttribute = { label?: string; attribute_key?: string; data_type?: string; unit?: string | null; value: unknown };
type Product = {
  id: string; name: string; description?: string | null; public_description?: string | null; price?: number; image_url?: string | null;
  is_active?: boolean; marketplace_visible?: boolean;
  category_slug?: string; category_name?: string; subcategory_slug?: string; subcategory_name?: string;
  variants?: ProductVariant[]; attributes?: ProductAttribute[];
};

const money = (value: number) => new Intl.NumberFormat('en-ZA', {
  style: 'currency', currency: 'ZAR', minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(value);

const INTERNAL_ATTRIBUTE_KEYS = new Set([
  'product_identity',
  'regulatory_classification',
  'sale_eligibility',
]);

const NON_CUSTOMER_VALUES = new Set([
  'not_assessed',
  'not_reviewed',
  'not_verified',
  'not_assessable',
  'pending_review',
  'pending_verification',
  'unknown',
  'unavailable',
  'null',
]);

function isCustomerFacingAttribute(attribute: ProductAttribute): boolean {
  const key = (attribute.attribute_key || '').trim().toLowerCase();
  if (INTERNAL_ATTRIBUTE_KEYS.has(key)) return false;

  const validation = (attribute as ProductAttribute & { validation?: Record<string, unknown> }).validation;
  if (validation?.audience === 'admin') return false;

  const value = attribute.value;
  if (value == null || value === '') return false;
  if (typeof value === 'string' && NON_CUSTOMER_VALUES.has(value.trim().toLowerCase())) return false;
  if (Array.isArray(value) && value.length === 0) return false;
  return true;
}

const displayValue = (value: unknown) => {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).join(' · ');
  return String(value);
};

const variantLabel = (variant: ProductVariant) => variant.name?.trim()
  || (variant.attributes || []).map((attribute) => displayValue(attribute.value) + (attribute.unit ? ' ' + attribute.unit : '')).filter(Boolean).join(' · ')
  || 'Option';

// Variant/package descriptors belong to Options and Specifications, never the
// canonical product title. Only remove descriptors explicitly present on a
// purchasable variant; preserve meaningful product numbers such as SPF ratings.
function customerProductName(product: Product): string {
  let name = product.name.trim();
  const descriptors = (product.variants || []).flatMap((variant) => [
    variant.name,
    ...(variant.attributes || []).map((attribute) => String(attribute.value ?? '') + (attribute.unit ? ' ' + attribute.unit : '')),
  ]).filter((value): value is string => Boolean(value?.trim()));
  for (const descriptor of [...new Set(descriptors)].sort((a, b) => b.length - a.length)) {
    const compactSuffix = descriptor.toLowerCase().replace(/\\s+/g, '');
    const compactName = name.toLowerCase().replace(/\\s+/g, '');
    if (!compactSuffix || !compactName.endsWith(compactSuffix)) continue;
    let index = name.length;
    let matched = 0;
    while (index > 0 && matched < compactSuffix.length) {
      index -= 1;
      if (!/\\s/.test(name[index])) matched += 1;
    }
    name = name.slice(0, index).trim().replace(/[\\s,|/–—-]+$/, '').trim();
  }
  return name || product.name.trim();
}
type MarketplaceProductDetailPageProps = { overlay?: boolean };

export default function MarketplaceProductDetailPage({ overlay = false }: MarketplaceProductDetailPageProps) {
  const { productId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { addToCart } = useGlobalCart();
  const routeState = location.state as { product?: Product; categoryLabel?: string; subcategoryLabel?: string } | null;
  const initial = routeState?.product;
  const categoryLabel = routeState?.categoryLabel || initial?.category_name || 'Marketplace';
  const subcategoryLabel = routeState?.subcategoryLabel || initial?.subcategory_name || '';
  const initialProduct = initial?.id === productId ? initial : null;
  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState('');
  const [variantId, setVariantId] = useState(initialProduct?.variants?.[0]?.id || '');
  const [variantQuantities, setVariantQuantities] = useState<Record<string, number>>({});
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/marketplace-products?id=' + encodeURIComponent(productId), { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Marketplace catalogue unavailable.');
        return Array.isArray(data.products) ? data.products as Product[] : [];
      })
      .then((items) => {
        if (cancelled) return;
        const found = items.find((item) => item.id === productId && item.is_active === true && item.marketplace_visible === true);
        if (!found) {
          setProduct(null);
          setError('This product is no longer available.');
          return;
        }
        const normalized: Product = {
          ...found,
          price: Number(found.price),
          variants: (found.variants || []).map((variant) => ({ ...variant, price: Number(variant.price) })),
        };
        setProduct(normalized);
        setVariantId((current) => normalized.variants?.some((variant) => variant.id === current) ? current : normalized.variants?.[0]?.id || '');
        setError('');
      })
      .catch((reason) => {
        if (!cancelled) {
          // A discovery-card object is only a preview. Never silently present it
          // as a complete product page when the authoritative detail request fails.
          setError(reason instanceof Error ? reason.message : 'Unable to load complete product details.');
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [productId]);

  const selectedVariant = useMemo(
    () => product?.variants?.find((variant) => variant.id === variantId),
    [product, variantId],
  );
  const price = selectedVariant?.price ?? product?.price;
  const displayedAttributes = [...(product?.attributes || []), ...(!product?.variants?.length ? (selectedVariant?.attributes || []) : [])]
    .filter(isCustomerFacingAttribute)
    .filter((attribute) => {
      if (!product?.variants?.length) return true;
      const key = (attribute.attribute_key || '').toLowerCase();
      const label = (attribute.label || '').toLowerCase();
      if (!['items_per_pack', 'units_per_pack', 'pack_quantity'].includes(key)
        && !['items per pack', 'units per pack', 'pack quantity'].includes(label)) return true;
      const value = String(attribute.value).trim().toLowerCase();
      return !(product.variants || []).some((variant) => {
        const option = variantLabel(variant).toLowerCase();
        return option.includes(value) && /piece|pieces|pack|unit|units|count/.test(option);
      });
    });
  const publicDescription = product?.public_description?.trim() || product?.description?.trim() || '';
  const hasVariants = Boolean(product?.variants?.length);\n  const productName = product ? customerProductName(product) : '';
  const selectedVariantCount = (product?.variants || []).reduce((total, variant) => total + (variantQuantities[variant.id] || 0), 0);

  const addProductToCart = () => {
    if (!product) return;
    if (hasVariants) {
      const selected = (product.variants || []).filter((variant) => (variantQuantities[variant.id] || 0) > 0);
      if (!selected.length) {
        toast.error('Choose at least one option');
        return;
      }
      for (const variant of selected) {
        if (!Number.isFinite(variant.price)) {
          toast.error('An option has an unavailable price');
          return;
        }
      }
      selected.forEach((variant) => {
        const variantName = variantLabel(variant);
        addToCart({
          id: product.id,
          variantId: variant.id,
          variantName,
          variantOptions: variant.attributes?.length ? Object.fromEntries(variant.attributes.map((attribute) => [attribute.attribute_key || attribute.label || 'specification', attribute.value])) : null,
          name: productName + ' · ' + variantName,
          price: 'R ' + variant.price.toFixed(2),
          placeholderColor: 'bg-[var(--sf-surface-soft)]',
          image_url: product.image_url ?? null,
          description: product.description ?? null,
          category: product.category_name || 'Marketplace',
          size: null,
          quantity: variantQuantities[variant.id],
        });
      });
      toast.success(selectedVariantCount + ' item' + (selectedVariantCount === 1 ? '' : 's') + ' added to cart');
      navigate('/cart');
      return;
    }
    if (typeof price !== 'number' || !Number.isFinite(price)) {
      toast.error('Price unavailable');
      return;
    }
    addToCart({
      id: product.id,
      variantId: selectedVariant?.id,
      variantName: selectedVariant ? variantLabel(selectedVariant) : null,
      variantOptions: selectedVariant?.attributes?.length ? Object.fromEntries(selectedVariant.attributes.map((attribute) => [attribute.attribute_key || attribute.label || 'specification', attribute.value])) : null,
      name: productName + (selectedVariant ? ' · ' + variantLabel(selectedVariant) : ''),
      price: 'R ' + price.toFixed(2),
      placeholderColor: 'bg-[var(--sf-surface-soft)]',
      image_url: product.image_url ?? null,
      description: product.description ?? null,
      category: product.category_name || 'Marketplace',
      size: null,
      quantity,
    });
    toast.success(quantity + ' × ' + productName + ' added to cart');
    navigate('/cart');
  };

  return (
    <main
      className={overlay ? 'marketplace-product-detail marketplace-product-detail--overlay' : 'marketplace-product-detail'}
      role={overlay ? 'dialog' : undefined}
      aria-modal={overlay ? true : undefined}
      aria-label={overlay ? 'Product details' : undefined}
    >
      <div className="marketplace-product-detail__scroll">
        {loading && <p role="status" className="marketplace-product-detail__status">Loading product…</p>}
        {!loading && error && (
          <section role="alert" className="marketplace-product-detail__error">
            <h1>{error}</h1>
            <button type="button" onClick={() => navigate(-1)}>Go back</button>
          </section>
        )}
        {!loading && !error && product && (
          <>
            <section className="marketplace-product-detail__hero" aria-label={product.name}>
              {product.image_url
                ? <img className="marketplace-product-detail__hero-image" src={product.image_url} alt={product.name} />
                : <div className="marketplace-product-detail__image-fallback">No product image</div>}
              <div className="marketplace-product-detail__hero-shade" />
              <div className="marketplace-product-detail__hero-copy">
                <p>{[product.category_name || categoryLabel, product.subcategory_name || subcategoryLabel].filter(Boolean).join(' / ')}</p>
                <div className="marketplace-product-detail__product-heading">
                  <h1>{productName}</h1>
                  {!hasVariants && <div className="marketplace-product-detail__price">{typeof price === 'number' ? money(price) : 'Price unavailable'}</div>}
                </div>
              </div>
            </section>

            <section className="marketplace-product-detail__information">
              <div className="marketplace-product-detail__section-heading">
                <span>Product details</span>
              </div>
              {publicDescription && (
                <p className="marketplace-product-detail__description">{publicDescription}</p>
              )}

              {hasVariants ? (
                <section className="marketplace-product-detail__options" aria-label="Product options">
                  <h2>Options</h2>
                  <div className="marketplace-product-detail__option-list">
                    {product.variants?.map((variant) => {
                      const optionQuantity = variantQuantities[variant.id] || 0;
                      const label = variantLabel(variant);
                      return (
                        <div className="marketplace-product-detail__option-row" key={variant.id}>
                          <div className="marketplace-product-detail__option-copy">
                            <span className="marketplace-product-detail__option-name">{label}</span>
                            <span className="marketplace-product-detail__option-price">{money(variant.price)}</span>
                          </div>
                          <div className="marketplace-product-detail__stepper marketplace-product-detail__option-stepper" aria-label={`${label} quantity`}>
                            <button type="button" aria-label={`Decrease ${label} quantity`} disabled={optionQuantity === 0} onClick={() => setVariantQuantities((current) => ({ ...current, [variant.id]: Math.max(0, optionQuantity - 1) }))}>−</button>
                            <output aria-live="polite" aria-label={`${label} selected quantity`}>{optionQuantity}</output>
                            <button type="button" aria-label={`Increase ${label} quantity`} disabled={optionQuantity >= 99} onClick={() => setVariantQuantities((current) => ({ ...current, [variant.id]: Math.min(99, optionQuantity + 1) }))}>+</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : (
                <div className="marketplace-product-detail__quantity">
                  <span>Quantity</span>
                  <div className="marketplace-product-detail__stepper">
                    <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
                    <output aria-live="polite">{quantity}</output>
                    <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(99, value + 1))}>+</button>
                  </div>
                </div>
              )}

              {Boolean(displayedAttributes.length) && (
                <section className="marketplace-product-detail__attributes">
                  <h2>Specifications</h2>
                  <dl>
                    {displayedAttributes.map((attribute, index) => (
                      <div key={(attribute.attribute_key || attribute.label || 'attribute') + index}>
                        <dt>{attribute.label || attribute.attribute_key || 'Detail'}</dt>
                        <dd>{displayValue(attribute.value)}{attribute.unit ? ' ' + attribute.unit : ''}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
            </section>
          </>
        )}
      </div>

      {!loading && !error && product && (
        <footer className="marketplace-product-detail__actions" style={{ background: "#111", backgroundColor: "#111" }}>
          <button className="marketplace-product-detail__cancel" type="button" onClick={() => navigate(-1)}>Cancel</button>
          <button className="marketplace-product-detail__add" type="button" onClick={addProductToCart} disabled={hasVariants ? !product.variants?.some((variant) => Number.isFinite(variant.price)) : typeof price !== 'number'}>
            Add to cart
          </button>
        </footer>
      )}

      <style>{`
        .marketplace-product-detail {
          --product-detail-gutter: clamp(16px, 4vw, 36px);
          position: relative;
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100dvh;
          min-height: 0;
          overflow: hidden;
          box-sizing: border-box;
          color: #f4f1ec;
          background: #111;
        }
        .marketplace-product-detail--overlay {
          position: fixed;
          inset: 0;
          z-index: 160;
          width: 100vw;
          height: 100dvh;
          border: 0;
          border-radius: 0;
          background: #111;
          box-shadow: inset 0 1px 0 rgba(255,255,255,.12);
          animation: marketplace-product-detail-enter .24s cubic-bezier(.2,.65,.25,1) both;
        }
        .marketplace-product-detail__scroll {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overflow-x: hidden;
          overscroll-behavior: contain;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .marketplace-product-detail__scroll::-webkit-scrollbar { display: none; }
        .marketplace-product-detail__hero {
          position: relative;
          display: flex;
          align-items: flex-end;
          width: 100%;
          height: clamp(340px, 58dvh, 720px);
          min-height: 340px;
          overflow: hidden;
          background: #191919;
          isolation: isolate;
        }
        .marketplace-product-detail__hero-image {
          position: absolute;
          inset: 0;
          z-index: -2;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
        }
        .marketplace-product-detail__image-fallback {
          position: absolute;
          inset: 0;
          display: grid;
          place-items: center;
          color: rgba(244,241,236,.5);
          font-size: 13px;
        }
        .marketplace-product-detail__hero-shade {
          position: absolute;
          inset: 0;
          z-index: -1;
          background: linear-gradient(180deg,rgba(0,0,0,.04) 18%,rgba(0,0,0,.16) 48%,#111 100%);
        }
        .marketplace-product-detail__hero-copy {
          display: flex;
          flex-direction: column;
          gap: 8px;
          width: 100%;
          padding: 0 var(--product-detail-gutter) clamp(24px,5vh,48px);
        }
        .marketplace-product-detail__hero-copy p {
          margin: 0;
          color: rgba(255,255,255,.72);
          font-size: 10px;
          line-height: 1.3;
          letter-spacing: .12em;
          text-transform: uppercase;
        }
        .marketplace-product-detail__product-heading {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 18px;
          width: 100%;
          margin: 0;
        }
        .marketplace-product-detail__product-heading h1 {
          flex: 1 1 auto;
          min-width: 0;
          margin: 0;
          font-size: clamp(22px,3vw,30px);
          line-height: 1.2;
          font-weight: 500;
          overflow-wrap: anywhere;
        }
        .marketplace-product-detail__price {
          flex: 0 0 auto;
          margin: 0;
          font-size: clamp(22px,3vw,30px);
          line-height: 1.2;
          font-weight: 600;
          white-space: nowrap;
        }
        .marketplace-product-detail__information {
          width: 100%;
          box-sizing: border-box;
          margin: 0 auto;
          padding: 28px var(--product-detail-gutter) 42px;
          background: #111;
        }
        .marketplace-product-detail__section-heading {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 16px;
          font-size: 12px;
          letter-spacing: .12em;
          text-transform: uppercase;
        }
        .marketplace-product-detail__section-heading small {
          color: rgba(244,241,236,.52);
          font-size: 10px;
          letter-spacing: .04em;
        }
        .marketplace-product-detail__description {
          max-width: 760px;
          margin: 18px 0 0;
          color: rgba(244,241,236,.74);
          font-size: 14px;
          line-height: 1.85;
          white-space: pre-wrap;
        }
        .marketplace-product-detail__field {
          display: grid;
          gap: 10px;
          margin-top: 28px;
          font-size: 13px;
        }
        .marketplace-product-detail__field select {
          width: 100%;
          min-height: 48px;
          padding: 0 14px;
          border: 1px solid rgba(255,255,255,.2);
          border-radius: 10px;
          background: rgba(25,25,25,.72);
          color: inherit;
        }
        .marketplace-product-detail__options { margin-top: 28px; }
        .marketplace-product-detail__options h2 {
          margin: 0 0 10px;
          font-size: 13px;
          font-weight: 500;
        }
        .marketplace-product-detail__option-list { border-top: 1px solid rgba(255,255,255,.14); }
        .marketplace-product-detail__option-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          min-height: 76px;
          border-bottom: 1px solid rgba(255,255,255,.1);
          font-size: 14px;
        }
        .marketplace-product-detail__option-copy {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 5px;
          min-width: 0;
        }
        .marketplace-product-detail__option-name { min-width: 0; }
        .marketplace-product-detail__option-price { color: rgba(244,241,236,.78); font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .marketplace-product-detail__option-stepper {
          flex: 0 0 auto;
          margin: 0;
        }
        .marketplace-product-detail__option-stepper button:disabled { opacity: .35; cursor: not-allowed; }
        .marketplace-product-detail__quantity {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          margin-top: 28px;
          font-size: 13px;
        }
        .marketplace-product-detail__stepper {
          display: flex;
          align-items: center;
          gap: 20px;
          padding: 7px 12px;
          border: 1px solid rgba(255,255,255,.2);
          border-radius: 999px;
        }
        .marketplace-product-detail__stepper button {
          min-width: 24px;
          border: 0;
          background: transparent;
          color: inherit;
          font-size: 19px;
          cursor: pointer;
        }
        .marketplace-product-detail__stepper output { min-width: 16px; text-align: center; }
        .marketplace-product-detail__attributes { margin-top: 38px; }
        .marketplace-product-detail__attributes h2 {
          margin: 0 0 14px;
          font-size: 12px;
          letter-spacing: .12em;
          text-transform: uppercase;
          font-weight: 600;
        }
        .marketplace-product-detail__attributes dl { margin: 0; border-top: 1px solid rgba(255,255,255,.13); }
        .marketplace-product-detail__attributes dl > div {
          display: flex;
          justify-content: space-between;
          gap: 20px;
          padding: 13px 0;
          border-bottom: 1px solid rgba(255,255,255,.1);
          font-size: 13px;
        }
        .marketplace-product-detail__attributes dt { color: rgba(244,241,236,.62); }
        .marketplace-product-detail__attributes dd { margin: 0; text-align: right; }
        .marketplace-product-detail__actions {
          position: relative;
          z-index: 5;
          display: grid;
          grid-template-columns: minmax(110px,.72fr) minmax(0,1.28fr);
          gap: 10px;
          flex: 0 0 auto;
          padding: 12px var(--product-detail-gutter) max(12px,env(safe-area-inset-bottom));
          border-top: 1px solid rgba(255,255,255,.14);
          background: #111;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
        }
        .marketplace-product-detail__actions button {
          min-height: 52px;
          border-radius: 999px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }
        .marketplace-product-detail__cancel {
          border: 0;
          background: transparent;
          color: #f4f1ec;
        }
        .marketplace-product-detail__cancel:hover { color: rgba(244,241,236,.72); }
        .marketplace-product-detail__add {
          border: 0;
          background: #f4f1ec;
          color: #111;
        }
        .marketplace-product-detail__add:disabled { opacity: .48; cursor: not-allowed; }
        .marketplace-product-detail__status,
        .marketplace-product-detail__error { margin: 48px auto; padding: 24px; }
        .marketplace-product-detail__error { max-width: 680px; }
        .marketplace-product-detail__error button {
          margin-top: 18px;
          border: 0;
          border-bottom: 1px solid currentColor;
          background: transparent;
          color: inherit;
          padding: 0 0 4px;
        }
        @keyframes marketplace-product-detail-enter {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media(max-width:640px) {
          .marketplace-product-detail__hero { height: 54dvh; min-height: 320px; }
          .marketplace-product-detail__information { padding-top: 24px; }
          .marketplace-product-detail__option-row { gap: 12px; font-size: 13px; }
          .marketplace-product-detail__option-stepper { gap: 12px; padding: 7px 10px; }
          .marketplace-product-detail__option-stepper button { min-width: 24px; }
          .marketplace-product-detail__actions { gap: 8px; padding-inline: 12px; }
          .marketplace-product-detail__actions button { min-height: 50px; }
        }
        @media(prefers-reduced-motion:reduce) {
          .marketplace-product-detail--overlay { animation: none; }
        }
      `}</style>
    </main>
  );
}
, 'i'), '').trim();
  }
  return name.replace(/[\\s,|/–—-]+$/, '').trim() || product.name.trim();
}

type MarketplaceProductDetailPageProps = { overlay?: boolean };

export default function MarketplaceProductDetailPage({ overlay = false }: MarketplaceProductDetailPageProps) {
  const { productId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { addToCart } = useGlobalCart();
  const routeState = location.state as { product?: Product; categoryLabel?: string; subcategoryLabel?: string } | null;
  const initial = routeState?.product;
  const categoryLabel = routeState?.categoryLabel || initial?.category_name || 'Marketplace';
  const subcategoryLabel = routeState?.subcategoryLabel || initial?.subcategory_name || '';
  const initialProduct = initial?.id === productId ? initial : null;
  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState('');
  const [variantId, setVariantId] = useState(initialProduct?.variants?.[0]?.id || '');
  const [variantQuantities, setVariantQuantities] = useState<Record<string, number>>({});
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/marketplace-products?id=' + encodeURIComponent(productId), { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Marketplace catalogue unavailable.');
        return Array.isArray(data.products) ? data.products as Product[] : [];
      })
      .then((items) => {
        if (cancelled) return;
        const found = items.find((item) => item.id === productId && item.is_active === true && item.marketplace_visible === true);
        if (!found) {
          setProduct(null);
          setError('This product is no longer available.');
          return;
        }
        const normalized: Product = {
          ...found,
          price: Number(found.price),
          variants: (found.variants || []).map((variant) => ({ ...variant, price: Number(variant.price) })),
        };
        setProduct(normalized);
        setVariantId((current) => normalized.variants?.some((variant) => variant.id === current) ? current : normalized.variants?.[0]?.id || '');
        setError('');
      })
      .catch((reason) => {
        if (!cancelled) {
          // A discovery-card object is only a preview. Never silently present it
          // as a complete product page when the authoritative detail request fails.
          setError(reason instanceof Error ? reason.message : 'Unable to load complete product details.');
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [productId]);

  const selectedVariant = useMemo(
    () => product?.variants?.find((variant) => variant.id === variantId),
    [product, variantId],
  );
  const price = selectedVariant?.price ?? product?.price;
  const displayedAttributes = [...(product?.attributes || []), ...(!product?.variants?.length ? (selectedVariant?.attributes || []) : [])]
    .filter(isCustomerFacingAttribute)
    .filter((attribute) => {
      if (!product?.variants?.length) return true;
      const key = (attribute.attribute_key || '').toLowerCase();
      const label = (attribute.label || '').toLowerCase();
      if (!['items_per_pack', 'units_per_pack', 'pack_quantity'].includes(key)
        && !['items per pack', 'units per pack', 'pack quantity'].includes(label)) return true;
      const value = String(attribute.value).trim().toLowerCase();
      return !(product.variants || []).some((variant) => {
        const option = variantLabel(variant).toLowerCase();
        return option.includes(value) && /piece|pieces|pack|unit|units|count/.test(option);
      });
    });
  const publicDescription = product?.public_description?.trim() || product?.description?.trim() || '';
  const hasVariants = Boolean(product?.variants?.length);
  const selectedVariantCount = (product?.variants || []).reduce((total, variant) => total + (variantQuantities[variant.id] || 0), 0);

  const addProductToCart = () => {
    if (!product) return;
    if (hasVariants) {
      const selected = (product.variants || []).filter((variant) => (variantQuantities[variant.id] || 0) > 0);
      if (!selected.length) {
        toast.error('Choose at least one option');
        return;
      }
      for (const variant of selected) {
        if (!Number.isFinite(variant.price)) {
          toast.error('An option has an unavailable price');
          return;
        }
      }
      selected.forEach((variant) => {
        const variantName = variantLabel(variant);
        addToCart({
          id: product.id,
          variantId: variant.id,
          variantName,
          variantOptions: variant.attributes?.length ? Object.fromEntries(variant.attributes.map((attribute) => [attribute.attribute_key || attribute.label || 'specification', attribute.value])) : null,
          name: product.name + ' · ' + variantName,
          price: 'R ' + variant.price.toFixed(2),
          placeholderColor: 'bg-[var(--sf-surface-soft)]',
          image_url: product.image_url ?? null,
          description: product.description ?? null,
          category: product.category_name || 'Marketplace',
          size: null,
          quantity: variantQuantities[variant.id],
        });
      });
      toast.success(selectedVariantCount + ' item' + (selectedVariantCount === 1 ? '' : 's') + ' added to cart');
      navigate('/cart');
      return;
    }
    if (typeof price !== 'number' || !Number.isFinite(price)) {
      toast.error('Price unavailable');
      return;
    }
    addToCart({
      id: product.id,
      variantId: selectedVariant?.id,
      variantName: selectedVariant ? variantLabel(selectedVariant) : null,
      variantOptions: selectedVariant?.attributes?.length ? Object.fromEntries(selectedVariant.attributes.map((attribute) => [attribute.attribute_key || attribute.label || 'specification', attribute.value])) : null,
      name: product.name + (selectedVariant ? ' · ' + variantLabel(selectedVariant) : ''),
      price: 'R ' + price.toFixed(2),
      placeholderColor: 'bg-[var(--sf-surface-soft)]',
      image_url: product.image_url ?? null,
      description: product.description ?? null,
      category: product.category_name || 'Marketplace',
      size: null,
      quantity,
    });
    toast.success(quantity + ' × ' + product.name + ' added to cart');
    navigate('/cart');
  };

  return (
    <main
      className={overlay ? 'marketplace-product-detail marketplace-product-detail--overlay' : 'marketplace-product-detail'}
      role={overlay ? 'dialog' : undefined}
      aria-modal={overlay ? true : undefined}
      aria-label={overlay ? 'Product details' : undefined}
    >
      <div className="marketplace-product-detail__scroll">
        {loading && <p role="status" className="marketplace-product-detail__status">Loading product…</p>}
        {!loading && error && (
          <section role="alert" className="marketplace-product-detail__error">
            <h1>{error}</h1>
            <button type="button" onClick={() => navigate(-1)}>Go back</button>
          </section>
        )}
        {!loading && !error && product && (
          <>
            <section className="marketplace-product-detail__hero" aria-label={product.name}>
              {product.image_url
                ? <img className="marketplace-product-detail__hero-image" src={product.image_url} alt={product.name} />
                : <div className="marketplace-product-detail__image-fallback">No product image</div>}
              <div className="marketplace-product-detail__hero-shade" />
              <div className="marketplace-product-detail__hero-copy">
                <p>{[product.category_name || categoryLabel, product.subcategory_name || subcategoryLabel].filter(Boolean).join(' / ')}</p>
                <div className="marketplace-product-detail__product-heading">
                  <h1>{product.name}</h1>
                  {!hasVariants && <div className="marketplace-product-detail__price">{typeof price === 'number' ? money(price) : 'Price unavailable'}</div>}
                </div>
              </div>
            </section>

            <section className="marketplace-product-detail__information">
              <div className="marketplace-product-detail__section-heading">
                <span>Product details</span>
              </div>
              {publicDescription && (
                <p className="marketplace-product-detail__description">{publicDescription}</p>
              )}

              {hasVariants ? (
                <section className="marketplace-product-detail__options" aria-label="Product options">
                  <h2>Options</h2>
                  <div className="marketplace-product-detail__option-list">
                    {product.variants?.map((variant) => {
                      const optionQuantity = variantQuantities[variant.id] || 0;
                      const label = variantLabel(variant);
                      return (
                        <div className="marketplace-product-detail__option-row" key={variant.id}>
                          <div className="marketplace-product-detail__option-copy">
                            <span className="marketplace-product-detail__option-name">{label}</span>
                            <span className="marketplace-product-detail__option-price">{money(variant.price)}</span>
                          </div>
                          <div className="marketplace-product-detail__stepper marketplace-product-detail__option-stepper" aria-label={`${label} quantity`}>
                            <button type="button" aria-label={`Decrease ${label} quantity`} disabled={optionQuantity === 0} onClick={() => setVariantQuantities((current) => ({ ...current, [variant.id]: Math.max(0, optionQuantity - 1) }))}>−</button>
                            <output aria-live="polite" aria-label={`${label} selected quantity`}>{optionQuantity}</output>
                            <button type="button" aria-label={`Increase ${label} quantity`} disabled={optionQuantity >= 99} onClick={() => setVariantQuantities((current) => ({ ...current, [variant.id]: Math.min(99, optionQuantity + 1) }))}>+</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : (
                <div className="marketplace-product-detail__quantity">
                  <span>Quantity</span>
                  <div className="marketplace-product-detail__stepper">
                    <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
                    <output aria-live="polite">{quantity}</output>
                    <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(99, value + 1))}>+</button>
                  </div>
                </div>
              )}

              {Boolean(displayedAttributes.length) && (
                <section className="marketplace-product-detail__attributes">
                  <h2>Specifications</h2>
                  <dl>
                    {displayedAttributes.map((attribute, index) => (
                      <div key={(attribute.attribute_key || attribute.label || 'attribute') + index}>
                        <dt>{attribute.label || attribute.attribute_key || 'Detail'}</dt>
                        <dd>{displayValue(attribute.value)}{attribute.unit ? ' ' + attribute.unit : ''}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
            </section>
          </>
        )}
      </div>

      {!loading && !error && product && (
        <footer className="marketplace-product-detail__actions" style={{ background: "#111", backgroundColor: "#111" }}>
          <button className="marketplace-product-detail__cancel" type="button" onClick={() => navigate(-1)}>Cancel</button>
          <button className="marketplace-product-detail__add" type="button" onClick={addProductToCart} disabled={hasVariants ? !product.variants?.some((variant) => Number.isFinite(variant.price)) : typeof price !== 'number'}>
            Add to cart
          </button>
        </footer>
      )}

      <style>{`
        .marketplace-product-detail {
          --product-detail-gutter: clamp(16px, 4vw, 36px);
          position: relative;
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100dvh;
          min-height: 0;
          overflow: hidden;
          box-sizing: border-box;
          color: #f4f1ec;
          background: #111;
        }
        .marketplace-product-detail--overlay {
          position: fixed;
          inset: 0;
          z-index: 160;
          width: 100vw;
          height: 100dvh;
          border: 0;
          border-radius: 0;
          background: #111;
          box-shadow: inset 0 1px 0 rgba(255,255,255,.12);
          animation: marketplace-product-detail-enter .24s cubic-bezier(.2,.65,.25,1) both;
        }
        .marketplace-product-detail__scroll {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overflow-x: hidden;
          overscroll-behavior: contain;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .marketplace-product-detail__scroll::-webkit-scrollbar { display: none; }
        .marketplace-product-detail__hero {
          position: relative;
          display: flex;
          align-items: flex-end;
          width: 100%;
          height: clamp(340px, 58dvh, 720px);
          min-height: 340px;
          overflow: hidden;
          background: #191919;
          isolation: isolate;
        }
        .marketplace-product-detail__hero-image {
          position: absolute;
          inset: 0;
          z-index: -2;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
        }
        .marketplace-product-detail__image-fallback {
          position: absolute;
          inset: 0;
          display: grid;
          place-items: center;
          color: rgba(244,241,236,.5);
          font-size: 13px;
        }
        .marketplace-product-detail__hero-shade {
          position: absolute;
          inset: 0;
          z-index: -1;
          background: linear-gradient(180deg,rgba(0,0,0,.04) 18%,rgba(0,0,0,.16) 48%,#111 100%);
        }
        .marketplace-product-detail__hero-copy {
          display: flex;
          flex-direction: column;
          gap: 8px;
          width: 100%;
          padding: 0 var(--product-detail-gutter) clamp(24px,5vh,48px);
        }
        .marketplace-product-detail__hero-copy p {
          margin: 0;
          color: rgba(255,255,255,.72);
          font-size: 10px;
          line-height: 1.3;
          letter-spacing: .12em;
          text-transform: uppercase;
        }
        .marketplace-product-detail__product-heading {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 18px;
          width: 100%;
          margin: 0;
        }
        .marketplace-product-detail__product-heading h1 {
          flex: 1 1 auto;
          min-width: 0;
          margin: 0;
          font-size: clamp(22px,3vw,30px);
          line-height: 1.2;
          font-weight: 500;
          overflow-wrap: anywhere;
        }
        .marketplace-product-detail__price {
          flex: 0 0 auto;
          margin: 0;
          font-size: clamp(22px,3vw,30px);
          line-height: 1.2;
          font-weight: 600;
          white-space: nowrap;
        }
        .marketplace-product-detail__information {
          width: 100%;
          box-sizing: border-box;
          margin: 0 auto;
          padding: 28px var(--product-detail-gutter) 42px;
          background: #111;
        }
        .marketplace-product-detail__section-heading {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 16px;
          font-size: 12px;
          letter-spacing: .12em;
          text-transform: uppercase;
        }
        .marketplace-product-detail__section-heading small {
          color: rgba(244,241,236,.52);
          font-size: 10px;
          letter-spacing: .04em;
        }
        .marketplace-product-detail__description {
          max-width: 760px;
          margin: 18px 0 0;
          color: rgba(244,241,236,.74);
          font-size: 14px;
          line-height: 1.85;
          white-space: pre-wrap;
        }
        .marketplace-product-detail__field {
          display: grid;
          gap: 10px;
          margin-top: 28px;
          font-size: 13px;
        }
        .marketplace-product-detail__field select {
          width: 100%;
          min-height: 48px;
          padding: 0 14px;
          border: 1px solid rgba(255,255,255,.2);
          border-radius: 10px;
          background: rgba(25,25,25,.72);
          color: inherit;
        }
        .marketplace-product-detail__options { margin-top: 28px; }
        .marketplace-product-detail__options h2 {
          margin: 0 0 10px;
          font-size: 13px;
          font-weight: 500;
        }
        .marketplace-product-detail__option-list { border-top: 1px solid rgba(255,255,255,.14); }
        .marketplace-product-detail__option-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          min-height: 76px;
          border-bottom: 1px solid rgba(255,255,255,.1);
          font-size: 14px;
        }
        .marketplace-product-detail__option-copy {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 5px;
          min-width: 0;
        }
        .marketplace-product-detail__option-name { min-width: 0; }
        .marketplace-product-detail__option-price { color: rgba(244,241,236,.78); font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .marketplace-product-detail__option-stepper {
          flex: 0 0 auto;
          margin: 0;
        }
        .marketplace-product-detail__option-stepper button:disabled { opacity: .35; cursor: not-allowed; }
        .marketplace-product-detail__quantity {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          margin-top: 28px;
          font-size: 13px;
        }
        .marketplace-product-detail__stepper {
          display: flex;
          align-items: center;
          gap: 20px;
          padding: 7px 12px;
          border: 1px solid rgba(255,255,255,.2);
          border-radius: 999px;
        }
        .marketplace-product-detail__stepper button {
          min-width: 24px;
          border: 0;
          background: transparent;
          color: inherit;
          font-size: 19px;
          cursor: pointer;
        }
        .marketplace-product-detail__stepper output { min-width: 16px; text-align: center; }
        .marketplace-product-detail__attributes { margin-top: 38px; }
        .marketplace-product-detail__attributes h2 {
          margin: 0 0 14px;
          font-size: 12px;
          letter-spacing: .12em;
          text-transform: uppercase;
          font-weight: 600;
        }
        .marketplace-product-detail__attributes dl { margin: 0; border-top: 1px solid rgba(255,255,255,.13); }
        .marketplace-product-detail__attributes dl > div {
          display: flex;
          justify-content: space-between;
          gap: 20px;
          padding: 13px 0;
          border-bottom: 1px solid rgba(255,255,255,.1);
          font-size: 13px;
        }
        .marketplace-product-detail__attributes dt { color: rgba(244,241,236,.62); }
        .marketplace-product-detail__attributes dd { margin: 0; text-align: right; }
        .marketplace-product-detail__actions {
          position: relative;
          z-index: 5;
          display: grid;
          grid-template-columns: minmax(110px,.72fr) minmax(0,1.28fr);
          gap: 10px;
          flex: 0 0 auto;
          padding: 12px var(--product-detail-gutter) max(12px,env(safe-area-inset-bottom));
          border-top: 1px solid rgba(255,255,255,.14);
          background: #111;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
        }
        .marketplace-product-detail__actions button {
          min-height: 52px;
          border-radius: 999px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }
        .marketplace-product-detail__cancel {
          border: 0;
          background: transparent;
          color: #f4f1ec;
        }
        .marketplace-product-detail__cancel:hover { color: rgba(244,241,236,.72); }
        .marketplace-product-detail__add {
          border: 0;
          background: #f4f1ec;
          color: #111;
        }
        .marketplace-product-detail__add:disabled { opacity: .48; cursor: not-allowed; }
        .marketplace-product-detail__status,
        .marketplace-product-detail__error { margin: 48px auto; padding: 24px; }
        .marketplace-product-detail__error { max-width: 680px; }
        .marketplace-product-detail__error button {
          margin-top: 18px;
          border: 0;
          border-bottom: 1px solid currentColor;
          background: transparent;
          color: inherit;
          padding: 0 0 4px;
        }
        @keyframes marketplace-product-detail-enter {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media(max-width:640px) {
          .marketplace-product-detail__hero { height: 54dvh; min-height: 320px; }
          .marketplace-product-detail__information { padding-top: 24px; }
          .marketplace-product-detail__option-row { gap: 12px; font-size: 13px; }
          .marketplace-product-detail__option-stepper { gap: 12px; padding: 7px 10px; }
          .marketplace-product-detail__option-stepper button { min-width: 24px; }
          .marketplace-product-detail__actions { gap: 8px; padding-inline: 12px; }
          .marketplace-product-detail__actions button { min-height: 50px; }
        }
        @media(prefers-reduced-motion:reduce) {
          .marketplace-product-detail--overlay { animation: none; }
        }
      `}</style>
    </main>
  );
}
