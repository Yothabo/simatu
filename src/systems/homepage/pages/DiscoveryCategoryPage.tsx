import React, { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useGlobalCart } from '../../../shared/cart/CartContext';
import { Swiper, SwiperSlide } from 'swiper/react';
import { A11y, Keyboard, Navigation, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import './DiscoveryCategoryPage.motion.css';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import type { MoodboardItem } from '../discover/KineticMoodboard';
import MoodboardSearchBar from '../discover/MoodboardSearchBar';
import MoodboardPredictiveSearch from '../discover/MoodboardPredictiveSearch';
import MarketplaceProductMoodboard from '../discover/MarketplaceProductMoodboard';
import { DISCOVERY_MARKETS, getMarketById, getSubcategories } from '../discover/discovery-taxonomy';
import { rotateByDay } from '../discover/discovery-engine';

const fallback: MoodboardItem = DISCOVERY_MARKETS[0];
type CategoryProduct = { id: string; name: string; storefront: string; productSource?: 'store' | 'marketplace'; variants?: Array<{ id: string; sku: string; name?: string; price: number; options?: Record<string, unknown> }>; attributes?: Array<{ label: string; data_type: string; unit?: string | null; value: unknown }>; marketplace_subcategory_id?: string | null; sku?: string | null; sizes?: string[]; category?: string; subcategory?: string; brand?: string; description?: string | null; storeName: string; href: string; price?: number; image_url?: string | null };
const panel: React.CSSProperties = { padding: 'clamp(24px,5vw,72px)', background: '#111', color: '#f4f1ec', fontFamily: 'inherit' };

export default function DiscoveryCategoryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { categoryId = '' } = useParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [ageContinueClicked, setAgeContinueClicked] = useState(false);
  const { addToCart } = useGlobalCart();
  const [savedDiscoveries, setSavedDiscoveries] = useState<MoodboardItem[]>(() => {
    try {
      const stored = localStorage.getItem('simatu-saved-discoveries');
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed as MoodboardItem[] : [];
    } catch { return []; }
  });
  const [products, setProducts] = useState<CategoryProduct[]>([]);
  const [marketplaceSubcategories, setMarketplaceSubcategories] = useState<Array<{ id: string; slug: string; category_slug: string }>>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const carouselRef = useRef<HTMLElement | null>(null);
  const [outgoingStoreTitle, setOutgoingStoreTitle] = useState<string | null>(null);
  const [selectedProductGroup, setSelectedProductGroup] = useState<{ id: string; name: string; image_url: string | null; offers: CategoryProduct[] } | null>(null);
  const [purchaseSelections, setPurchaseSelections] = useState<Record<string, { quantity: number; sizeQuantities: Record<string, number> }>>({});
  const market = getMarketById(categoryId);
  const marketplaceCategorySlug = categoryId === 'spaces' ? 'home-living' : categoryId;
  const item = (location.state as { discovery?: MoodboardItem } | null)?.discovery || market || fallback;
  const dayKey = new Date().toISOString().slice(0, 10);
  const subcategories = useMemo(() => rotateByDay(getSubcategories(market?.id || categoryId), (market?.id || categoryId) + ':' + dayKey), [categoryId, market?.id, dayKey]);
  const selected = subcategories.find((sub) => sub.id === selectedSubcategory);

  useEffect(() => {
    setOutgoingStoreTitle(null);
    setSelectedSubcategory(null);

    const visitedCategory = market?.category || item.category;
    if (visitedCategory) {
      try {
        const stored = localStorage.getItem('simatu-recent-discovery-categories');
        const previous = stored ? JSON.parse(stored) : [];
        const recent = Array.isArray(previous)
          ? previous.filter((value): value is string => typeof value === 'string' && value !== visitedCategory)
          : [];
        localStorage.setItem('simatu-recent-discovery-categories', JSON.stringify([visitedCategory, ...recent].slice(0, 8)));
      } catch {
        // Browsing the category should continue even when browser storage is unavailable.
      }
    }
  }, [categoryId]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/marketplace-subcategories', { headers: { Accept: 'application/json' } })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Taxonomy unavailable'); return Array.isArray(data.subcategories) ? data.subcategories : []; })
      .then((data) => { if (!cancelled) setMarketplaceSubcategories(data); })
      .catch((error) => { if (!cancelled) console.warn('[Discovery] Platform taxonomy lookup unavailable', error); });
    return () => { cancelled = true; };
  }, [categoryId]);

  useEffect(() => {
    let cancelled = false;
    setProductsLoading(true);
    Promise.all([
      fetch('/api/products?scope=marketplace', { headers: { Accept: 'application/json' } }).then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load store marketplace products.');
        return Array.isArray(data.products) ? data.products : [];
      }),
      fetch('/api/marketplace-products', { headers: { Accept: 'application/json' } }).then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load Simatu catalogue products.');
        return Array.isArray(data.products) ? data.products : [];
      }),
    ])
      .then(([storeProducts, independentProducts]) => {
        if (cancelled) return;
        const mappedStoreProducts = storeProducts
          .filter((product: any) => product && product.is_active !== false && typeof product.storefront === 'string')
          .map((product: any) => ({
            ...product,
            productSource: 'store',
            price: Number(product.price),
            storeName: product.storefront === 'poshies' ? 'Poshies' : product.storefront === 'yotaabo' ? 'Yotaabo' : product.storefront,
            href: '/' + product.storefront + '/catalog',
          } as CategoryProduct));
        const mappedIndependentProducts = independentProducts
          .filter((product: any) => product && product.is_active !== false && product.marketplace_visible === true && typeof product.id === 'string')
          .map((product: any) => ({
            ...product,
            productSource: 'marketplace',
            storefront: 'marketplace',
            category: product.category_name,
            subcategory: product.subcategory_name,
            marketplace_subcategory_id: product.marketplace_subcategory_id,
            price: Number(product.price),
            storeName: 'Simatu Marketplace',
            href: '/discover',
            sizes: [],
          } as CategoryProduct));
        setProducts([...mappedStoreProducts, ...mappedIndependentProducts]);
        setProductsError('');
      })
      .catch((error) => { if (!cancelled) setProductsError(error instanceof Error ? error.message : 'Discovery is unavailable.'); })
      .finally(() => { if (!cancelled) setProductsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Marketplace products are sourced from the public product API and classified by
  // their marketplace subcategory. Store participation cards are supplementary and
  // must not gate product visibility.
  const marketProducts = useMemo(() => products, [products]);

  const selectedMarketplaceSubcategoryId = useMemo(() => {
    if (!selected) return null;
    return marketplaceSubcategories.find((subcategory) => subcategory.category_slug === marketplaceCategorySlug && subcategory.slug === selected.id)?.id ?? null;
  }, [selected, marketplaceSubcategories, marketplaceCategorySlug]);


  const scopedProducts = useMemo(() => {
    if (!selected) return marketProducts;
    if (!selectedMarketplaceSubcategoryId) return [];
    return marketProducts.filter((product) => product.marketplace_subcategory_id === selectedMarketplaceSubcategoryId);
  }, [marketProducts, selected, selectedMarketplaceSubcategoryId]);

  const offerSelectionKey = (product: CategoryProduct) => product.storefront + ':' + product.id;

  const openProductGroup = (group: { id: string; name: string; image_url: string | null; offers: CategoryProduct[] }) => {
    setPurchaseSelections((current) => {
      const next = { ...current };
      group.offers.forEach((offer) => {
        const key = offerSelectionKey(offer);
        if (!next[key]) next[key] = { quantity: offer.productSource === 'marketplace' ? 0 : 1, sizeQuantities: {} };
      });
      return next;
    });
    setSelectedProductGroup(group);
  };

  const addProductToCart = (product: CategoryProduct) => {
    if (product.productSource === 'marketplace') {
      const selection = purchaseSelections[offerSelectionKey(product)] || { quantity: 0, sizeQuantities: {} };
      const variants = product.variants || [];
      if (variants.length) {
        const chosen = variants.filter((variant) => (selection.sizeQuantities[variant.id] || 0) > 0);
        if (!chosen.length) { toast.error('Select a quantity for at least one variant'); return; }
        chosen.forEach((variant) => addToCart({
          id: product.id, variantId: variant.id, variantName: variant.name || Object.values(variant.options || {}).join(' · '),
          variantOptions: variant.options || null, name: product.name + (variant.name ? ' · ' + variant.name : ''),
          price: 'R ' + variant.price.toFixed(2), placeholderColor: 'bg-[var(--sf-surface-soft)]', image_url: product.image_url ?? null,
          description: product.description ?? null, category: product.category || item.category, storefront: 'marketplace', storeName: 'Simatu Marketplace', size: null,
          quantity: selection.sizeQuantities[variant.id],
        }));
        toast.success('Selected variants added to your cart');
        return;
      }
      if (typeof product.price !== 'number' || selection.quantity < 1) { toast.error('Choose a quantity'); return; }
      addToCart({ id:product.id,name:product.name,price:'R '+product.price.toFixed(2),placeholderColor:'bg-[var(--sf-surface-soft)]',image_url:product.image_url??null,description:product.description??null,category:product.category||item.category,storefront:'marketplace',storeName:'Simatu Marketplace',size:null,quantity:selection.quantity });
      toast.success(selection.quantity+' × '+product.name+' added to cart');
      return;
    }
    if (!product.storefront || typeof product.price !== 'number') return;
    const selection = purchaseSelections[offerSelectionKey(product)] || { quantity: 1, sizeQuantities: {} };
    const hasSizes = (product.sizes?.length || 0) > 0;
    const allocations = hasSizes
      ? Object.entries(selection.sizeQuantities).filter(([, quantity]) => quantity > 0)
      : [[ '', selection.quantity ] as [string, number]];

    if (hasSizes && allocations.length === 0) {
      toast.error('Choose a quantity for at least one size');
      return;
    }

    allocations.forEach(([size, quantity]) => {
      addToCart({
        id: product.id,
        name: product.name,
        price: 'R ' + product.price!.toFixed(2),
        placeholderColor: 'bg-[#f1f1ee]',
        image_url: product.image_url ?? null,
        description: product.description ?? null,
        category: product.category || item.category,
        storefront: product.storefront,
        storeName: product.storeName,
        size: size || null,
        quantity,
      });
    });

    const allocatedQuantity = allocations.reduce((sum, [, quantity]) => sum + quantity, 0);
    toast.success(allocatedQuantity + ' × ' + product.name + ' added to your shared cart');
  };

  const marketplaceGroups = useMemo(() => scopedProducts.map((product) => ({
    id: product.storefront + ':' + product.id,
    name: product.name,
    image_url: product.image_url || null,
    offers: [product],
  })), [scopedProducts]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchingProducts = useMemo(() => {
    if (!normalizedQuery) return [];
    return scopedProducts.filter((product) => [product.name, product.category, product.subcategory, product.brand, product.storeName].filter(Boolean).join(' ').toLowerCase().includes(normalizedQuery))
      .sort((a, b) => a.name.localeCompare(b.name)).slice(0, 8);
  }, [normalizedQuery, scopedProducts]);

  useEffect(() => {
    if (!selectedProductGroup) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedProductGroup(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedProductGroup]);

  const isSaved = savedDiscoveries.some((saved) => saved.id === item.id);

  const toggleSavedDiscovery = () => {
    setSavedDiscoveries((current) => {
      const next = current.some((saved) => saved.id === item.id)
        ? current.filter((saved) => saved.id !== item.id)
        : [item, ...current];
      try { localStorage.setItem('simatu-saved-discoveries', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const shareDiscovery = async () => {
    const url = window.location.origin + window.location.pathname;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: item.title, text: 'Discover ' + item.title + ' on Simatu', url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        window.prompt('Copy this discovery link:', url);
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        try { window.prompt('Copy this discovery link:', url); } catch {}
      }
    }
  };

  const goBack = () => {
    try { sessionStorage.setItem('simatu-discover-return', JSON.stringify({ position: (location.state as any)?.position || null })); } catch {}
    navigate('/', { state: { revealMoodboard: true } });
  };

  if (categoryId === 'age-restricted') {
    return <main className={"discovery-category-page" + (selectedSubcategory ? " discovery-category-page--products" : "")} style={{ minHeight: '100dvh', background: '#111', color: '#f4f1ec', padding: 'clamp(24px,5vw,72px)', display: 'grid', placeItems: 'center' }}>
      <section style={{ maxWidth: 560, width: '100%', border: '1px solid rgba(255,255,255,.16)', borderRadius: 12, padding: 'clamp(24px,5vw,48px)' }}>
        <p style={{ letterSpacing: '.14em', textTransform: 'uppercase', opacity: .65, fontSize: 12 }}>Simatu · Restricted destination</p>
        <h1 style={{ fontSize: 'clamp(32px,6vw,56px)', lineHeight: 1.05, margin: '18px 0' }}>Age-Restricted</h1>
        <p style={{ fontSize: 16, lineHeight: 1.6, opacity: .78 }}>This destination is intended for adults aged 18 and over. Restricted listings will be kept separate from general marketplace categories and discovery.</p>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, margin: '24px 0', fontSize: 14, lineHeight: 1.5 }}>
          <input type="checkbox" checked={ageConfirmed} onChange={(event) => { setAgeConfirmed(event.target.checked); setAgeContinueClicked(false); }} style={{ marginTop: 4 }} />
          I confirm that I am 18 years of age or older.
        </label>
        <button type="button" disabled={!ageConfirmed} onClick={() => setAgeContinueClicked(true)} style={{ width: '100%', minHeight: 48, border: 0, borderRadius: 999, background: ageConfirmed ? '#f4f1ec' : '#555', color: '#111', fontWeight: 650, cursor: ageConfirmed ? 'pointer' : 'not-allowed' }}>Continue</button>
        <p role="status" style={{ fontSize: 13, lineHeight: 1.5, opacity: .65, marginTop: 18 }}>{ageContinueClicked ? 'Age confirmation noted for this screen. Restricted listings remain unavailable until secure age verification and backend access controls are implemented.' : ageConfirmed ? 'Select Continue to proceed.' : 'Age confirmation is required to continue.'}</p>
        <button type="button" onClick={() => navigate('/discover')} style={{ marginTop: 8, background: 'transparent', color: '#f4f1ec', border: '1px solid rgba(255,255,255,.25)', borderRadius: 999, padding: '10px 16px', cursor: 'pointer' }}>Return to discovery</button>
      </section>
  </main>;
}
