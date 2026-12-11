import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useGlobalCart } from '../../../shared/cart/CartContext';

type ProductVariant = { id: string; sku?: string; name?: string; price: number; options?: Record<string, unknown> };
type ProductAttribute = { label?: string; attribute_key?: string; data_type?: string; unit?: string | null; value: unknown };
type Product = {
  id: string; name: string; description?: string | null; price?: number; image_url?: string | null;
  sku?: string | null; is_active?: boolean; marketplace_visible?: boolean;
  category_slug?: string; category_name?: string; subcategory_slug?: string; subcategory_name?: string;
  variants?: ProductVariant[]; attributes?: ProductAttribute[];
};

const money = (value: number) => new Intl.NumberFormat('en-ZA', {
  style: 'currency', currency: 'ZAR', minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(value);

const displayValue = (value: unknown) => {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).join(' · ');
  return String(value);
};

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
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/marketplace-products', { headers: { Accept: 'application/json' } })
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
        if (!cancelled && !initialProduct) setError(reason instanceof Error ? reason.message : 'Unable to load this product.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [productId]);

  const selectedVariant = useMemo(
    () => product?.variants?.find((variant) => variant.id === variantId),
    [product, variantId],
  );
  const price = selectedVariant?.price ?? product?.price;

  const addProductToCart = () => {
    if (!product || typeof price !== 'number' || !Number.isFinite(price)) {
      toast.error('Price unavailable');
      return;
    }
    addToCart({
      id: product.id,
      variantId: selectedVariant?.id,
      variantName: selectedVariant?.name,
      variantOptions: selectedVariant?.options || null,
      name: product.name + (selectedVariant?.name ? ' · ' + selectedVariant.name : ''),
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
    <main className={overlay ? 'marketplace-product-detail marketplace-product-detail--overlay' : 'marketplace-product-detail'} role={overlay ? 'dialog' : undefined} aria-modal={overlay ? true : undefined} aria-label={overlay ? 'Product details' : undefined} style={overlay ? undefined : { minHeight: '100dvh', background: '#111', color: '#f4f1ec', padding: 'max(18px, env(safe-area-inset-top)) 20px 48px' }}>
      <header style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', alignItems: 'center', minHeight: 48 }}>
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" style={{ border: 0, background: 'transparent', color: 'inherit', fontSize: 26, padding: '4px 12px 4px 0', cursor: 'pointer' }}>←</button>
        <span style={{ fontSize: 12, opacity: .62 }}>Marketplace</span>
      </header>

      {loading && <p role="status" style={{ maxWidth: 1120, margin: '48px auto', opacity: .7 }}>Loading product…</p>}
      {!loading && error && (
        <section role="alert" style={{ maxWidth: 1120, margin: '48px auto', padding: 24, border: '1px solid rgba(255,255,255,.12)', borderRadius: 16 }}>
          <h1 style={{ fontSize: 20, fontWeight: 500 }}>{error}</h1>
          <button type="button" onClick={() => navigate('/')} style={{ marginTop: 18, borderBottom: '1px solid currentColor', paddingBottom: 4 }}>Return to discovery</button>
        </section>
      )}

      {!loading && !error && product && (
        <div className="marketplace-product-detail-layout" style={{ maxWidth: 1120, margin: '28px auto 0', display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(280px, .9fr)', gap: 'clamp(28px, 6vw, 76px)', alignItems: 'start' }}>
          <div style={{ minHeight: 'min(68vh, 680px)', display: 'grid', placeItems: 'center', background: '#191919', borderRadius: 18, overflow: 'hidden' }}>
            {product.image_url
              ? <img src={product.image_url} alt={product.name} style={{ width: '100%', height: '100%', maxHeight: 680, objectFit: 'contain' }} />
              : <span style={{ opacity: .45, fontSize: 13 }}>No product image</span>}
          </div>

          <section style={{ paddingTop: 8 }}>
            <p style={{ fontSize: 11, letterSpacing: '.13em', textTransform: 'uppercase', opacity: .58 }}>
              {[product.category_name || categoryLabel, product.subcategory_name || subcategoryLabel].filter(Boolean).join(' / ')}
            </p>
            <h1 style={{ fontSize: 'clamp(26px, 4vw, 38px)', lineHeight: 1.12, fontWeight: 500, margin: '16px 0 12px' }}>{product.name}</h1>
            <p style={{ fontSize: 22, fontWeight: 500, margin: '20px 0 24px' }}>{typeof price === 'number' ? money(price) : 'Price unavailable'}</p>
            <p style={{ fontSize: 14, lineHeight: 1.8, color: 'rgba(244,241,236,.72)', whiteSpace: 'pre-wrap' }}>{product.description || 'Product information will be added soon.'}</p>

            {Boolean(product.variants?.length) && (
              <label style={{ display: 'grid', gap: 10, marginTop: 28, fontSize: 13 }}>
                Option
                <select value={variantId} onChange={(event) => setVariantId(event.target.value)} style={{ width: '100%', minHeight: 48, padding: '0 14px', borderRadius: 10, border: '1px solid rgba(255,255,255,.2)', background: '#191919', color: 'inherit' }}>
                  {product.variants?.map((variant) => <option key={variant.id} value={variant.id}>{variant.name || displayValue(variant.options) || variant.sku || 'Option'} · {money(variant.price)}</option>)}
                </select>
              </label>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, marginTop: 28 }}>
              <span style={{ fontSize: 13, opacity: .75 }}>Quantity</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 20, border: '1px solid rgba(255,255,255,.2)', borderRadius: 999, padding: '7px 12px' }}>
                <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
                <output aria-live="polite" style={{ minWidth: 16, textAlign: 'center', fontSize: 13 }}>{quantity}</output>
                <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(99, value + 1))}>+</button>
              </div>
            </div>

            <button type="button" onClick={addProductToCart} disabled={typeof price !== 'number'} style={{ width: '100%', minHeight: 52, marginTop: 22, border: 0, borderRadius: 999, background: '#f4f1ec', color: '#111', fontSize: 14, fontWeight: 600, cursor: 'pointer', opacity: typeof price === 'number' ? 1 : .5 }}>
              Add to cart
            </button>

            {Boolean(product.attributes?.length || product.sku) && (
              <section style={{ marginTop: 42 }}>
                <h2 style={{ fontSize: 12, letterSpacing: '.12em', textTransform: 'uppercase', opacity: .6, fontWeight: 600 }}>Product information</h2>
                <dl style={{ marginTop: 14, borderTop: '1px solid rgba(255,255,255,.13)' }}>
                  {product.attributes?.map((attribute, index) => (
                    <div key={(attribute.attribute_key || attribute.label || 'attribute') + index} style={{ display: 'flex', justifyContent: 'space-between', gap: 20, padding: '13px 0', borderBottom: '1px solid rgba(255,255,255,.1)', fontSize: 13 }}>
                      <dt style={{ opacity: .62 }}>{attribute.label || attribute.attribute_key || 'Detail'}</dt>
                      <dd style={{ textAlign: 'right', margin: 0 }}>{displayValue(attribute.value)}{attribute.unit ? ' ' + attribute.unit : ''}</dd>
                    </div>
                  ))}
                  {product.sku && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '13px 0', fontSize: 13 }}><dt style={{ opacity: .62 }}>SKU</dt><dd style={{ margin: 0 }}>{product.sku}</dd></div>}
                </dl>
              </section>
            )}
          </section>
        </div>
      )}
      <style>{'.marketplace-product-detail--overlay{position:fixed;inset:12px;z-index:160;min-height:0;height:calc(100dvh - 24px);padding:max(18px,env(safe-area-inset-top)) 20px 48px;overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box;border:1px solid rgba(255,255,255,.16);border-radius:22px;background:rgba(128,128,128,.35);backdrop-filter:blur(26px) saturate(185%);-webkit-backdrop-filter:blur(26px) saturate(185%);box-shadow:0 12px 36px rgba(0,0,0,.16),inset 0 1px 0 rgba(255,255,255,.18),inset 0 -1px 0 rgba(255,255,255,.06);color:#f4f1ec;animation:marketplace-product-detail-enter .24s cubic-bezier(.2,.65,.25,1) both}.marketplace-product-detail--overlay>header{position:sticky;top:0;z-index:20;background:rgba(128,128,128,.16);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}@keyframes marketplace-product-detail-enter{from{opacity:0;transform:translateY(8px) scale(.99)}to{opacity:1;transform:translateY(0) scale(1)}}@media(max-width:720px){.marketplace-product-detail--overlay{inset:8px;height:calc(100dvh - 16px);border-radius:18px;padding:max(12px,env(safe-area-inset-top)) 14px 36px}.marketplace-product-detail-layout{grid-template-columns:1fr!important}.marketplace-product-detail-layout>div:first-child{min-height:42vh!important;max-height:52vh!important}}@media(prefers-reduced-motion:reduce){.marketplace-product-detail--overlay{animation:none}}'}</style>
    </main>
  );
}
