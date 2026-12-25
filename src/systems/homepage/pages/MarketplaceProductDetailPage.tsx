import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useGlobalCart } from '../../../shared/cart/CartContext';
import { getMarketplaceProduct, getMarketplaceProducts, type MarketplaceProductRecord } from '../../../shared/marketplace/marketplaceProducts';
import MarketplaceProductCard from '../discover/MarketplaceProductCard';

type ProductVariant = { id: string; name?: string; price: number; attributes?: ProductAttribute[] };
type ProductAttribute = { label?: string; attribute_key?: string; data_type?: string; unit?: string | null; value: unknown };
type Product = {
  id: string; name: string; description?: string | null; public_description?: string | null; price?: number; image_url?: string | null;
  images?: Array<string | { url?: string; image_url?: string; alt?: string; id?: string }>;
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
    const compactSuffix = descriptor.toLowerCase().replace(/\s+/g, '');
    const compactName = name.toLowerCase().replace(/\s+/g, '');
    if (!compactSuffix || !compactName.endsWith(compactSuffix)) continue;
    let index = name.length;
    let matched = 0;
    while (index > 0 && matched < compactSuffix.length) {
      index -= 1;
      if (!/\s/.test(name[index])) matched += 1;
    }
    name = name.slice(0, index).trim().replace(/[\s,|/–—-]+$/, '').trim();
  }
  return name || product.name.trim();
}
type MarketplaceProductDetailPageProps = { overlay?: boolean };

export default function MarketplaceProductDetailPage({ overlay = false }: MarketplaceProductDetailPageProps) {
  const { productId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { addToCart } = useGlobalCart();
  const routeState = location.state as {
    product?: Product;
    entryOrigin?: 'search' | 'subcategory';
    searchQuery?: string;
    categoryLabel?: string;
    subcategoryLabel?: string;
    backgroundLocation?: { pathname: string; search?: string; hash?: string; state?: unknown };
  } | null;
  const initial = routeState?.product;
  const returnToDiscovery = () => {
    const background = routeState?.backgroundLocation;
    if (background?.pathname) {
      navigate(
        { pathname: background.pathname, search: background.search || '', hash: background.hash || '' },
        { replace: true, state: background.state },
      );
      return;
    }
    navigate(-1);
  };
  const categoryLabel = routeState?.categoryLabel || initial?.category_name || 'Marketplace';
  const subcategoryLabel = routeState?.subcategoryLabel || initial?.subcategory_name || '';
  const initialProduct = initial?.id === productId ? initial : null;
  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState('');
  const [variantId, setVariantId] = useState(initialProduct?.variants?.[0]?.id || '');
  const [variantQuantities, setVariantQuantities] = useState<Record<string, number>>({});
  const [quantity, setQuantity] = useState(1);
  const [quantityValidationError, setQuantityValidationError] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState<MarketplaceProductRecord[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isWishlisted, setIsWishlisted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMarketplaceProduct(productId)
      .then((found) => {
        if (cancelled) return;
        if (!found || found.is_active !== true || found.marketplace_visible !== true) {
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
        setActiveImageIndex(0);
        setVariantId((current) => normalized.variants?.some((variant) => variant.id === current) ? current : normalized.variants?.[0]?.id || '');
        setError('');
      })
      .catch((reason) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Unable to load complete product details.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [productId]);


  useEffect(() => {
    if (routeState?.entryOrigin !== 'search') {
      setRelatedProducts([]);
      return;
    }
    let cancelled = false;
    getMarketplaceProducts()
      .then((items) => {
        if (cancelled || !product) return;
        const currentCategory = String(product.category_slug || '').toLowerCase();
        const currentSubcategory = String(product.subcategory_slug || '').toLowerCase();
        const related = items.filter((item) => {
          if (!item || item.id === productId || item.is_active !== true || item.marketplace_visible !== true) return false;
          const category = String(item.category_slug || '').toLowerCase();
          const subcategory = String(item.subcategory_slug || '').toLowerCase();
          return currentSubcategory
            ? category === currentCategory && subcategory === currentSubcategory
            : Boolean(currentCategory && category === currentCategory);
        }).slice(0, 8);
        setRelatedProducts(related);
      })
      .catch(() => { if (!cancelled) setRelatedProducts([]); });
    return () => { cancelled = true; };
  }, [product, productId, routeState?.entryOrigin]);

  const openRelatedProduct = (related: MarketplaceProductRecord) => {
    navigate('/product/' + encodeURIComponent(related.id), {
      state: {
        product: related,
        entryOrigin: 'search',
        searchQuery: routeState?.searchQuery,
        categoryLabel: String(related.category_name || categoryLabel),
        subcategoryLabel: String(related.subcategory_name || subcategoryLabel),
        backgroundLocation: routeState?.backgroundLocation,
      },
    });
  };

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
  const productName = product ? customerProductName(product) : '';
  const galleryImages = useMemo(() => {
    if (!product) return [];
    const supplied = Array.isArray(product.images) ? product.images : [];
    const normalized = supplied.map((image, index) => {
      if (typeof image === 'string') return { src: image, alt: product.name + ' image ' + (index + 1), key: image + index };
      const src = image?.url || image?.image_url || '';
      return { src, alt: image?.alt || product.name + ' image ' + (index + 1), key: image?.id || src + index };
    }).filter((image) => image.src.startsWith('https://') || image.src.startsWith('http://'));
    if (product.image_url && !normalized.some((image) => image.src === product.image_url)) {
      normalized.unshift({ src: product.image_url, alt: product.name, key: 'primary-' + product.image_url });
    }
    return normalized;
  }, [product]);
  const activeGalleryImage = galleryImages[activeImageIndex] || galleryImages[0];

  useEffect(() => {
    if (!product?.id || typeof window === 'undefined') return;
    try {
      const saved = JSON.parse(window.localStorage.getItem('simatu:marketplace:wishlist') || '[]');
      setIsWishlisted(Array.isArray(saved) && saved.some((item) => item?.id === product.id));
    } catch {
      setIsWishlisted(false);
    }
  }, [product?.id]);

  const toggleWishlist = () => {
    if (!product) return;
    try {
      const stored = JSON.parse(window.localStorage.getItem('simatu:marketplace:wishlist') || '[]');
      const items = Array.isArray(stored) ? stored.filter((item) => item?.id !== product.id) : [];
      const next = isWishlisted ? items : [...items, {
        id: product.id,
        name: productName,
        price: typeof price === 'number' ? price : null,
        image_url: product.image_url || null,
        category_name: product.category_name || categoryLabel,
        subcategory_name: product.subcategory_name || subcategoryLabel,
      }];
      window.localStorage.setItem('simatu:marketplace:wishlist', JSON.stringify(next));
      setIsWishlisted(!isWishlisted);
      window.dispatchEvent(new CustomEvent('simatu:wishlist-change', { detail: { items: next } }));
      toast.success(isWishlisted ? 'Removed from wishlist' : 'Added to wishlist');
    } catch {
      toast.error('Unable to update wishlist');
    }
  };
  const selectedVariantCount = (product?.variants || []).reduce((total, variant) => total + (variantQuantities[variant.id] || 0), 0);

  const addProductToCart = (goToCart = false) => {
    if (!product) return;
    if (hasVariants) {
      const selected = (product.variants || []).filter((variant) => (variantQuantities[variant.id] || 0) > 0);
      if (!selected.length) {
        setQuantityValidationError(true);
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
      if (goToCart) navigate('/cart');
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
    if (goToCart) navigate('/cart');
  };

  return (
    <main
      className={overlay ? 'marketplace-product-detail marketplace-product-detail--overlay' : 'marketplace-product-detail'}
      role={overlay ? 'dialog' : undefined}
      aria-modal={overlay ? true : undefined}
      aria-label={overlay ? 'Product details' : undefined}
    >
      {!loading && !error && product && (
        <header className="marketplace-product-detail__header">
          <button className="marketplace-product-detail__header-action" type="button" onClick={returnToDiscovery} aria-label="Back to marketplace">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <span className="marketplace-product-detail__header-title">Details</span>
          <button className="marketplace-product-detail__header-action" type="button" onClick={toggleWishlist} aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={isWishlisted}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.1-8.8 11-8.8 11s-8.8-5.9-8.8-11A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.8 2.4Z" /></svg>
          </button>
        </header>
      )}
      <div className="marketplace-product-detail__scroll">
        {loading && <p role="status" className="marketplace-product-detail__status">Loading product…</p>}
        {!loading && error && (
          <section role="alert" className="marketplace-product-detail__error">
            <h1>{error}</h1>
            <button type="button" onClick={returnToDiscovery}>Go back</button>
          </section>
        )}
        {!loading && !error && product && (
          <>
            <section className="marketplace-product-detail__hero" aria-label={product.name}>
              <div className="marketplace-product-detail__gallery" aria-label="Product image gallery">
                <div className="marketplace-product-detail__gallery-content">
                  <div className="marketplace-product-detail__gallery-main">
                    {activeGalleryImage
                      ? <img className="marketplace-product-detail__hero-image" src={activeGalleryImage.src} alt={activeGalleryImage.alt} />
                      : <div className="marketplace-product-detail__image-fallback">No product image</div>}
                  </div>
                  <div className="marketplace-product-detail__hero-copy">
                    <div className="marketplace-product-detail__product-heading">
                      <h1>{productName}</h1>
                      {!hasVariants && <div className="marketplace-product-detail__price">{typeof price === 'number' ? money(price) : 'Price unavailable'}</div>}
                    </div>
                  </div>
                </div>
                {galleryImages.length > 0 && (
                  <div className="marketplace-product-detail__thumbnails" role="group" aria-label="More product images">
                    {galleryImages.map((image, index) => (
                      <button
                        key={image.key}
                        type="button"
                        className={index === activeImageIndex ? 'marketplace-product-detail__thumbnail is-active' : 'marketplace-product-detail__thumbnail'}
                        aria-label={'Show product image ' + (index + 1)}
                        aria-pressed={index === activeImageIndex}
                        onClick={() => setActiveImageIndex(index)}
                      >
                        <img src={image.src} alt="" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="marketplace-product-detail__information">
              {publicDescription && (
                <p className="marketplace-product-detail__description">{publicDescription}</p>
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

              <div className="marketplace-product-detail__purchase-panel">
                <div className="marketplace-product-detail__purchase-controls">
                  {hasVariants ? (
                    <section className="marketplace-product-detail__options" aria-label="Product options">
                      <h2>Options</h2>
                      <div className="marketplace-product-detail__option-list">
                        {product.variants?.map((variant) => {
                          const optionQuantity = variantQuantities[variant.id] || 0;
                          const label = variantLabel(variant);
                          return (
                            <div className="marketplace-product-detail__option-row" key={variant.id}>
                              <span className="marketplace-product-detail__option-name">{label}</span>
                              <span className="marketplace-product-detail__option-price">{money(variant.price)}</span>
                              <div className="marketplace-product-detail__stepper marketplace-product-detail__option-stepper" aria-label={`${label} quantity`} aria-invalid={quantityValidationError && selectedVariantCount === 0} style={quantityValidationError && selectedVariantCount === 0 ? { border: '1px solid #dc2626' } : undefined}>
                                <button type="button" aria-label={`Decrease ${label} quantity`} disabled={optionQuantity === 0} onClick={() => { setQuantityValidationError(false); setVariantQuantities((current) => ({ ...current, [variant.id]: Math.max(0, optionQuantity - 1) })); }}>−</button>
                                <output aria-live="polite" aria-label={`${label} selected quantity`}>{optionQuantity}</output>
                                <button type="button" aria-label={`Increase ${label} quantity`} disabled={optionQuantity >= 99} onClick={() => { setQuantityValidationError(false); setVariantQuantities((current) => ({ ...current, [variant.id]: Math.min(99, optionQuantity + 1) })); }}>+</button>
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
                </div>
                <div className="marketplace-product-detail__purchase-actions">
                  <button
                    className="marketplace-product-detail__shop-now"
                    type="button"
                    onClick={() => addProductToCart(true)}
                    disabled={hasVariants ? !product.variants?.some((variant) => Number.isFinite(variant.price)) : typeof price !== 'number'}
                  >
                    Shop now
                  </button>
                  <button
                    className="marketplace-product-detail__add"
                    type="button"
                    onClick={() => addProductToCart()}
                    disabled={hasVariants ? !product.variants?.some((variant) => Number.isFinite(variant.price)) : typeof price !== 'number'}
                  >
                    Add to cart
                  </button>
                </div>
              </div>

              {routeState?.entryOrigin === 'search' && relatedProducts.length > 0 && (
                <section className="marketplace-product-detail__related" aria-label="Discover more products">
                  <div className="marketplace-product-detail__section-heading">
                    <span>Related items</span>
                  </div>
                  <div className="marketplace-product-detail__related-grid">
                    {relatedProducts.map((related) => (
                      <MarketplaceProductCard
                        key={related.id}
                        product={{
                          id: related.id,
                          name: related.name,
                          price: Number.isFinite(Number(related.price)) ? Number(related.price) : null,
                          image_url: related.image_url,
                        }}
                        className="marketplace-product-detail__related-card"
                        onClick={() => openRelatedProduct(related)}
                      />
                    ))}
                  </div>
                </section>
              )}

            </section>
          </>
        )}
      </div>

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
          top: 50%;
          left: 50%;
          z-index: 160;
          width: min(1120px, calc(100vw - 48px));
          height: min(900px, calc(100dvh - 48px));
          max-height: calc(100dvh - 48px);
          border: 1px solid rgba(255,255,255,.14);
          border-radius: 24px;
          background: #111;
          box-shadow: 0 28px 90px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.12);
          transform: translate(-50%, -50%);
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
          display: flex;
          flex-direction: column;
          width: 100%;
          overflow: hidden;
          background: #111;
        }
        .marketplace-product-detail__gallery {
          --gallery-card-radius: 14px;
          display: grid;
          grid-template-columns: minmax(0, 1fr) 88px;
          align-items: stretch;
          gap: 12px;
          width: 100%;
          height: clamp(360px, 62dvh, 680px);
          padding: 10px var(--product-detail-gutter) 0;
          box-sizing: border-box;
        }
        .marketplace-product-detail__gallery-content {
          display: flex;
          flex-direction: column;
          min-width: 0;
          min-height: 0;
        }
        .marketplace-product-detail__gallery-main {
          display: grid;
          flex: 1 1 auto;
          min-width: 0;
          min-height: 0;
          place-items: center;
          overflow: hidden;
          border-radius: var(--gallery-card-radius);
          background: #191919;
        }
        .marketplace-product-detail__hero-image {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
        }
        .marketplace-product-detail__thumbnails {
          display: flex;
          flex-direction: column;
          gap: 10px;
          min-height: 0;
          overflow-y: auto;
          scrollbar-width: none;
        }
        .marketplace-product-detail__thumbnails::-webkit-scrollbar { display: none; }
        .marketplace-product-detail__thumbnail {
          display: block;
          position: relative;
          flex: 0 0 82px;
          width: 100%;
          min-width: 0;
          height: 82px;
          padding: 0;
          overflow: hidden;
          box-sizing: border-box;
          appearance: none;
          --thumbnail-border-width: 1px;
          border: var(--thumbnail-border-width) solid rgba(255,255,255,.16);
          border-radius: var(--gallery-card-radius);
          background: #191919;
          cursor: pointer;
          transition: border-color .16s ease, outline-color .16s ease, opacity .16s ease;
        }
        .marketplace-product-detail__thumbnail img {
          display: block;
          width: 100%;
          height: 100%;
          border-radius: max(0px, calc(var(--gallery-card-radius) - var(--thumbnail-border-width)));
          object-fit: cover;
          object-position: center;
        }
        .marketplace-product-detail__thumbnail.is-active {
          --thumbnail-border-width: 2px;
          border-width: var(--thumbnail-border-width);
          border-color: #f4f1ec;
        }
        .marketplace-product-detail__thumbnail:focus-visible {
          outline: 2px solid rgba(244,241,236,.72);
          outline-offset: 2px;
        }
        .marketplace-product-detail__thumbnail.is-active:focus-visible {
          outline-color: #f4f1ec;
        }
        .marketplace-product-detail__purchase-panel {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: start;
          gap: 24px;
          margin-top: 30px;
        }
        .marketplace-product-detail__purchase-controls { min-width: 0; }
        .marketplace-product-detail__options,
        .marketplace-product-detail__quantity { margin-top: 0; }
        .marketplace-product-detail__attributes,
        .marketplace-product-detail__related { margin-top: 30px; }
        .marketplace-product-detail__purchase-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 26px;
        }
        .marketplace-product-detail__shop-now,
        .marketplace-product-detail__add {
          min-width: 148px;
          min-height: 52px;
          padding: 0 22px;
          border: 1px solid #f4f1ec;
          border-radius: 999px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
        }
        .marketplace-product-detail__shop-now {
          background: transparent;
          color: #f4f1ec;
        }
        .marketplace-product-detail__add {
          background: #f4f1ec;
          color: #111;
        }
        .marketplace-product-detail__shop-now:disabled,
        .marketplace-product-detail__add:disabled { opacity: .48; cursor: not-allowed; }
        .marketplace-product-detail__related .marketplace-product-detail__section-heading { margin-bottom: 14px; }
        .marketplace-product-detail__image-fallback {
          display: grid;
          width: 100%;
          height: 100%;
          min-height: 260px;
          place-items: center;
          color: rgba(244,241,236,.5);
          font-size: 13px;
        }
        .marketplace-product-detail__header {
          position: relative;
          z-index: 20;
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          width: 100%;
          padding: 10px var(--product-detail-gutter);
          box-sizing: border-box;
          border-bottom: 1px solid rgba(255,255,255,.1);
          background: #111;
        }
        .marketplace-product-detail__header-title {
          flex: 1 1 auto;
          color: #f4f1ec;
          font-size: 14px;
          font-weight: 600;
          letter-spacing: .02em;
          text-align: center;
        }
        .marketplace-product-detail__header-action {
          display: inline-flex;
          flex: 0 0 48px;
          align-items: center;
          justify-content: center;
          width: 48px;
          height: 48px;
          padding: 0;
          border: 1px solid transparent;
          border-radius: 50%;
          background: transparent;
          color: inherit;
          cursor: pointer;
          transition: color .2s ease, transform .2s ease;
        }
        .marketplace-product-detail__header-action:hover {
          border-color: transparent;
          background: transparent;
          color: inherit;
        }
        .marketplace-product-detail__header-action:active { transform: scale(.96); }
        .marketplace-product-detail__header-action:focus-visible {
          outline: 2px solid rgba(244,241,236,.85);
          outline-offset: 3px;
        }
        .marketplace-product-detail__header-action svg {
          width: 21px;
          height: 21px;
          fill: none;
          stroke: currentColor;
          stroke-width: 1.8;
          stroke-linecap: round;
          stroke-linejoin: round;
        }
        .marketplace-product-detail__header-action[aria-pressed="true"] svg {
          fill: currentColor;
        }
        .marketplace-product-detail__hero-copy {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 7px;
          min-width: 0;
          padding: 18px 2px 0;
          box-sizing: border-box;
          text-align: left;
        }
        .marketplace-product-detail__hero-copy p {
          margin: 0;
          color: rgba(255,255,255,.82);
          font-size: 10px;
          line-height: 1.25;
          letter-spacing: .1em;
          text-transform: uppercase;
        }
        .marketplace-product-detail__product-heading {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 18px;
          width: 100%;
          margin: 0;
          text-align: left;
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
        }
        .marketplace-product-detail__section-heading,
        .marketplace-product-detail__options h2,
        .marketplace-product-detail__attributes h2 {
          color: #f4f1ec;
          font-size: 12px;
          font-weight: 600;
          line-height: 1.4;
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
          margin-top: 30px;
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
        .marketplace-product-detail__options h2 {
          margin: 0 0 14px;
        }
        .marketplace-product-detail__option-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .marketplace-product-detail__option-row {
          display: grid;
          grid-template-columns: minmax(0,1fr) minmax(88px,auto) minmax(112px,auto);
          align-items: center;
          column-gap: 16px;
          min-height: 60px;
          padding: 8px 0 8px 14px;
          color: #f4f1ec;
          font-size: 13px;
          line-height: 1.5;
        }
        .marketplace-product-detail__option-name {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        .marketplace-product-detail__option-price {
          color: #f4f1ec;
          font-size: 13px;
          font-variant-numeric: tabular-nums;
          text-align: right;
          white-space: nowrap;
        }
        .marketplace-product-detail__option-stepper {
          justify-self: end;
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
        .marketplace-product-detail__attributes h2 {
          margin: 0 0 14px;
        }
        .marketplace-product-detail__attributes dl {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin: 0;
        }
        .marketplace-product-detail__attributes dl > div {
          display: flex;
          justify-content: space-between;
          gap: 20px;
          padding: 8px 0 8px 14px;
          font-size: 13px;
        }
        .marketplace-product-detail__attributes dt { color: rgba(244,241,236,.62); }
        .marketplace-product-detail__attributes dd { margin: 0; text-align: right; }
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
          from { opacity: 0; transform: translate(-50%, -48%) scale(.98); }
          to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
        }
        @media(max-width:640px) {
          .marketplace-product-detail--overlay {
            top: 0;
            left: 0;
            width: 100vw;
            height: 100dvh;
            max-height: none;
            border: 0;
            border-radius: 0;
            transform: none;
            animation-name: marketplace-product-detail-enter-mobile;
          }
          .marketplace-product-detail__gallery {
            --gallery-card-radius: 12px;
            grid-template-columns: minmax(0, 1fr) 68px;
            grid-template-rows: minmax(0, 1fr);
            height: clamp(320px, 54dvh, 560px);
            gap: 8px;
            padding: 12px 12px 0;
          }
          .marketplace-product-detail__gallery-main { min-height: 0; }
          .marketplace-product-detail__thumbnails {
            flex-direction: column;
            gap: 8px;
            overflow-x: hidden;
            overflow-y: auto;
            padding: 1px 2px 1px 0;
          }
          .marketplace-product-detail__thumbnail { flex: 0 0 68px; width: 68px; height: 68px; }
          .marketplace-product-detail__header { gap: 10px; padding: 8px 16px; }
          .marketplace-product-detail__header-action { flex-basis: 44px; width: 44px; height: 44px; }
          .marketplace-product-detail__gallery { padding-top: 8px; }
          .marketplace-product-detail__hero-copy { padding: 14px 2px 0; gap: 5px; }
          .marketplace-product-detail__product-heading { gap: 10px; }
          .marketplace-product-detail__product-heading h1,
          .marketplace-product-detail__price { font-size: clamp(18px,5vw,24px); }
          .marketplace-product-detail__information { padding-top: 24px; }
          .marketplace-product-detail__option-row { grid-template-columns: minmax(0,1fr) minmax(76px,auto) minmax(104px,auto); column-gap: 8px; }
          .marketplace-product-detail__option-row { font-size: 13px; }
          .marketplace-product-detail__option-stepper { gap: 12px; padding: 7px 10px; }
          .marketplace-product-detail__option-stepper button { min-width: 24px; }
          .marketplace-product-detail__purchase-panel {
            grid-template-columns: minmax(0, 1fr);
            gap: 16px;
          }
          .marketplace-product-detail__purchase-actions {
            justify-content: flex-end;
            flex-wrap: wrap;
            margin-top: 0;
          }
          .marketplace-product-detail__shop-now,
          .marketplace-product-detail__add {
            min-width: 132px;
            flex: 1 1 132px;
          }
          .marketplace-product-detail__quantity { margin-top: 0; }
        }
        @media(prefers-reduced-motion:reduce) {
          .marketplace-product-detail--overlay { animation: none; }
        }
        @keyframes marketplace-product-detail-enter-mobile {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </main>
  );
}
