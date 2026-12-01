import React, { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FaThLarge, FaOpencart, FaHeart, FaUser, FaCog, FaBookmark, FaShareAlt } from 'react-icons/fa';
import { useGlobalCart } from '../../../shared/cart/CartContext';
import { Swiper, SwiperSlide } from 'swiper/react';
import { A11y, Keyboard } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import './DiscoveryCategoryPage.motion.css';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import type { MoodboardItem } from '../discover/KineticMoodboard';
import MoodboardPredictiveSearch from '../discover/MoodboardPredictiveSearch';
import { DISCOVERY_MARKETS, getMarketById, getSubcategories } from '../discover/discovery-taxonomy';
import { getFashionMockProducts, FASHION_MOCK_PRODUCTS } from '../discover/marketplace-fashion-mock';
import { rotateByDay } from '../discover/discovery-engine';

const fallback: MoodboardItem = DISCOVERY_MARKETS[0];
type CategoryProduct = { id: string; name: string; storefront: string; productSource?: 'store' | 'marketplace'; variants?: Array<{ id: string; sku: string; name?: string; price: number; options?: Record<string, unknown> }>; attributes?: Array<{ label: string; data_type: string; unit?: string | null; value: unknown }>; marketplace_subcategory_id?: string | null; sku?: string | null; sizes?: string[]; category?: string; subcategory?: string; brand?: string; description?: string | null; storeName: string; href: string; price?: number; image_url?: string | null };
const panel: React.CSSProperties = { padding: '0 12px 100px', background: '#111', color: '#f4f1ec', fontFamily: 'inherit' };

export default function DiscoveryCategoryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { categoryId = '' } = useParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [ageContinueClicked, setAgeContinueClicked] = useState(false);
  const { addToCart } = useGlobalCart();

  const [products, setProducts] = useState<CategoryProduct[]>([]);
  const [marketplaceSubcategories, setMarketplaceSubcategories] = useState<Array<{ id: string; slug: string; category_slug: string }>>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const [featuredWishlist, setFeaturedWishlist] = useState<string[]>([]);
  useEffect(() => { try { setFeaturedWishlist(JSON.parse(localStorage.getItem('simatu-featured-wishlist') || '[]').map((entry: { name?: string }) => entry.name || '')); } catch { setFeaturedWishlist([]); } }, []);
  const swiperRef = useRef<any>(null);
  const [selectedProductGroup, setSelectedProductGroup] = useState<{ id: string; name: string; image_url: string | null; offers: CategoryProduct[] } | null>(null);
  const [purchaseSelections, setPurchaseSelections] = useState<Record<string, { quantity: number; sizeQuantities: Record<string, number> }>>({});
  const market = getMarketById(categoryId);
  const marketplaceCategorySlug = categoryId === 'spaces' ? 'home-living' : categoryId;
  const item = (location.state as { discovery?: MoodboardItem } | null)?.discovery || market || fallback;
  const dayKey = new Date().toISOString().slice(0, 10);
  const subcategories = useMemo(() => rotateByDay(getSubcategories(market?.id || categoryId), (market?.id || categoryId) + ':' + dayKey), [categoryId, market?.id, dayKey]);
  const selected = subcategories.find((sub) => sub.id === selectedSubcategory);

  useEffect(() => {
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

  // Discovery loads marketplace-native products only. Store product APIs are deliberately disconnected.
  useEffect(() => {
    let cancelled = false;
    setProductsLoading(true);
    setProductsError('');
    fetch('/api/marketplace-products', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Catalogue unavailable');
        return Array.isArray(data.products) ? data.products : [];
      })
      .then((marketplaceProducts) => {
        if (cancelled) return;
        const mappedMarketplaceProducts = marketplaceProducts
          .filter((product: any) => product && product.is_active !== false && product.marketplace_visible === true && typeof product.id === 'string')
          .map((product: any) => ({
            ...product,
            price: Number(product.price),
            image_url: product.image_url || product.image || product.images?.[0] || product.image_urls?.[0] || product.primary_image_url || null,
            productSource: 'marketplace' as const,
            storefront: 'marketplace',
            storeName: 'Simatu Marketplace',
            href: '/marketplace',
          }));
        setProducts(mappedMarketplaceProducts);
        setProductsError('');
      })
      .catch((error) => {
        if (!cancelled) {
          setProducts(categoryId === 'fashion' ? getFashionMockProducts('clothing') : []);
          setProductsError(categoryId === 'fashion' ? '' : error instanceof Error ? error.message : 'Unable to load products');
        }
      })
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  // Discovery is independent of storefronts and store product records.
  const marketProducts = useMemo(() => products, [products]);

  const selectedMarketplaceSubcategoryId = useMemo(() => {
    if (!selected) return null;
    return marketplaceSubcategories.find((subcategory) => subcategory.category_slug === marketplaceCategorySlug && subcategory.slug === selected.id)?.id ?? null;
  }, [selected, marketplaceSubcategories, marketplaceCategorySlug]);


  const scopedProducts = useMemo<CategoryProduct[]>(() => {
    const categoryProducts = marketProducts.filter((product) => {
      const category = String(product.category || '').toLowerCase().replace(/\\s+/g, '-');
      return category === marketplaceCategorySlug || category === categoryId || category.includes(marketplaceCategorySlug);
    });
    const baseProducts = categoryProducts.length ? categoryProducts : categoryId === 'fashion' ? getFashionMockProducts('clothing') : [];
    if (!selected) return baseProducts;
    const apiScoped = selectedMarketplaceSubcategoryId ? baseProducts.filter((product) => product.marketplace_subcategory_id === selectedMarketplaceSubcategoryId) : [];
    if (apiScoped.length) return apiScoped;
    return categoryId === 'fashion' ? getFashionMockProducts(selected.id) : [];
  }, [marketProducts, selected, selectedMarketplaceSubcategoryId, marketplaceCategorySlug, categoryId]);

  const offerSelectionKey = (product: CategoryProduct) => 'marketplace:' + product.id;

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
    toast.error('Unsupported marketplace product source');
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const feedProducts = useMemo(() => {
    if (!normalizedQuery) return scopedProducts;
    return scopedProducts.filter((product) => [product.name, product.category, product.subcategory, product.brand, product.description].filter(Boolean).join(' ').toLowerCase().includes(normalizedQuery));
  }, [scopedProducts, normalizedQuery]);

  const mockSectionGroups = useMemo(() => FASHION_MOCK_PRODUCTS.slice(0, 12).map((product) => ({ id: 'mock-section:' + product.id, name: product.name, image_url: product.image_url, offers: [product], })), []);

  const marketplaceGroups = useMemo(() => feedProducts.map((product) => ({
    id: product.storefront + ':' + product.id,
    name: product.name,
    image_url: product.image_url || null,
    offers: [product],
  })), [feedProducts]);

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

  if (categoryId === 'age-restricted') {
    return <main className="discovery-category-page" style={{ minHeight: '100dvh', background: '#111', color: '#f4f1ec', padding: 'clamp(24px,5vw,72px)', display: 'grid', placeItems: 'center' }}>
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

  return <main className="discovery-category-page discovery-category-page--catalogue" style={{ minHeight: '100dvh', backgroundColor: '#111', color: '#f4f1ec', overflowX: 'hidden', paddingBottom: 82, position: 'relative' }}>
    <header className="discovery-catalogue-header" style={{ padding: '18px 16px 10px', display: 'grid', gap: 10, background: 'transparent', position: 'relative', zIndex: 2 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><h1 style={{ margin: '3px 0 0', color: '#777', fontFamily: 'inherit', fontSize: 'clamp(28px,7vw,44px)', fontWeight: 600, letterSpacing: '-.04em', lineHeight: 1 }}>{item.category}</h1><div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><button type="button" aria-label="Save category to Moodboard" title="Save category" onClick={() => { try { const key = 'simatu-saved-discoveries'; const saved = JSON.parse(localStorage.getItem(key) || '[]') as MoodboardItem[]; if (saved.some(entry => entry.id === item.id)) { toast('Already saved to Moodboard'); return; } const next = [{ ...item }, ...saved].slice(0, 5); localStorage.setItem(key, JSON.stringify(next)); toast.success('Category saved to Moodboard'); } catch { toast.error('Could not save category'); } }} style={{ border: 0, padding: 4, background: 'transparent', color: '#f4f1ec', fontSize: 20, cursor: 'pointer' }}><FaBookmark /></button><button type="button" aria-label="Share category" title="Share category" onClick={async () => { const shareData = { title: item.category, url: window.location.href }; try { if (navigator.share) await navigator.share(shareData); else { await navigator.clipboard.writeText(shareData.url); toast.success('Category link copied'); } } catch (error) { if ((error as Error)?.name !== 'AbortError') toast.error('Unable to share category'); } }} style={{ border: 0, padding: 4, background: 'transparent', color: '#f4f1ec', fontSize: 20, cursor: 'pointer' }}><FaShareAlt /></button></div></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><div style={{ position: 'relative', flex: 1, minWidth: 0 }}><input type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder={'Search ' + item.category.toLowerCase() + '...'} aria-label={'Search ' + item.category} style={{ width: '100%', boxSizing: 'border-box', height: 46, borderRadius: 12, border: '1px solid rgba(255,255,255,.12)', background: '#202020', color: '#f4f1ec', padding: '0 14px', font: 'inherit' }} />{normalizedQuery && <MoodboardPredictiveSearch query={searchQuery} loading={productsLoading} error={productsError} products={matchingProducts} className="category-search-results" ariaLabel={item.category + ' search suggestions'} />}</div><button type="button" aria-label="Open cart" onClick={() => navigate('/cart')} style={{ width: 46, height: 46, flex: '0 0 46px', display: 'grid', placeItems: 'center', borderRadius: 12, border: '1px solid rgba(255,255,255,.12)', background: '#202020', color: '#f4f1ec', fontSize: 20, cursor: 'pointer' }}><FaOpencart /></button></div>
    </header>
    <section className="discovery-category-content" style={{ ...panel, background: 'transparent', position: 'relative', zIndex: 2 }}>
      

      <Swiper
        modules={[A11y, Keyboard]}
        onSwiper={(swiper) => { swiperRef.current = swiper; }}
        slidesPerView="auto"
        slidesPerGroup={1}
        spaceBetween={10}
        speed={520}
        threshold={6}
        resistanceRatio={0.85}
        roundLengths
        watchSlidesProgress
        keyboard={{ enabled: true, onlyInViewport: true }}
        grabCursor
        watchOverflow
        loop={false}
        aria-label={item.category + ' interests'}
        className="discovery-subcategory-swiper"
        style={{ paddingBottom: 0, overflow: 'visible', '--swiper-theme-color': '#f4f1ec' } as React.CSSProperties}
      >
        {subcategories.map((sub, index) => (
          <SwiperSlide key={sub.id}>
            <button type="button" onClick={() => { const next = selectedSubcategory === sub.id ? null : sub.id; setSelectedSubcategory(next); swiperRef.current?.slideTo(index, 360); }} aria-pressed={selectedSubcategory === sub.id} className="discovery-subcategory-chip" style={{ border: selectedSubcategory === sub.id ? '1px solid #f4f1ec' : '1px solid rgba(255,255,255,.14)', borderRadius: 999, padding: '9px 15px', whiteSpace: 'nowrap', background: selectedSubcategory === sub.id ? '#f4f1ec' : '#202020', color: selectedSubcategory === sub.id ? '#111' : '#f4f1ec', font: 'inherit', fontSize: 13, cursor: 'pointer' }}>{sub.title}</button>
          </SwiperSlide>
        ))}
      </Swiper>

      <div className="category-mock-sections" style={{ display: 'grid', gap: 0, padding: '0 0 100px', background: 'transparent', color: '#f4f1ec' }}>
        <section aria-label="Designer collection" style={{ display: 'block', background: 'transparent' }}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:12}}><h2 style={{margin:0,color:"#777",fontSize:"clamp(20px,5vw,28px)",fontWeight:600,letterSpacing:"-.03em",lineHeight:1.1}}>Featured</h2><button type="button" onClick={() => navigate("/marketplace")} style={{border:0,background:"transparent",color:"#f4f1ec",padding:"6px 0",font:"inherit",fontSize:12,whiteSpace:"nowrap",cursor:"pointer"}}>View all →</button></div>
          
            <Swiper modules={[A11y, Keyboard]} slidesPerView="auto" spaceBetween={12} grabCursor touchStartPreventDefault={false} watchOverflow keyboard={{ enabled: true, onlyInViewport: true }} className="discovery-product-carousel" style={{ paddingBottom: 4 }}>
              {[{name:'Black lotion',price:199.95,image:'photo-1594035910387-fea47794261f'},{name:'Black spray',price:299.95,image:'photo-1592945403244-b3fbafd7f539'},{name:'Black candle',price:249.95,image:'photo-1603006905003-be475563bc59'},{name:'Black diffuser',price:349.95,image:'photo-1608571423902-eedb9a6d4a1f'}].map(product=><article className="swiper-slide" key={product.name} style={{ width: "clamp(178px,42vw,220px)", flex: "0 0 auto" }} flex: "0 0 clamp(178px,42vw,220px)", scrollSnapAlign: "start", position: "relative", aspectRatio: "1 / 1", borderRadius: 12, overflow: "hidden", color: "#f4f1ec" }}>
                <img src={`https://images.unsplash.com/${product.image}?auto=format&fit=crop&w=600&q=85`} alt={product.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                <div aria-hidden="true" style={{ position: 'absolute', inset: 'auto 0 0', height: '52%', background: 'linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,.94))' }} />
                <button type="button" aria-label={featuredWishlist.includes(product.name) ? 'Remove ' + product.name + ' from wishlist' : 'Add ' + product.name + ' to wishlist'} aria-pressed={featuredWishlist.includes(product.name)} onClick={() => { const isSaved = featuredWishlist.includes(product.name); const next = isSaved ? featuredWishlist.filter(name => name !== product.name) : [...featuredWishlist, product.name]; setFeaturedWishlist(next); try { const current = JSON.parse(localStorage.getItem('simatu-featured-wishlist') || '[]'); const updated = isSaved ? current.filter((entry: { name?: string }) => entry.name !== product.name) : [...current.filter((entry: { name?: string }) => entry.name !== product.name), { name: product.name, price: product.price, image: product.image, category: item.category }]; localStorage.setItem('simatu-featured-wishlist', JSON.stringify(updated)); toast.success(isSaved ? 'Removed from wishlist' : 'Added to wishlist'); } catch { toast.error('Could not update wishlist'); } }} style={{ position: 'absolute', top: 10, right: 10, zIndex: 2, width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', border: 0, background: 'transparent', color: featuredWishlist.includes(product.name) ? '#ff5b7f' : '#fff', fontSize: 18, cursor: 'pointer', filter: 'drop-shadow(0 0 1px rgba(0,0,0,.95))' }}><FaHeart /></button>
                <div style={{ position: 'absolute', inset: 'auto 12px 12px', display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 8, zIndex: 1, fontSize: 12, fontWeight: 550, lineHeight: 1.2 }}>
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{product.name}</span><span style={{ whiteSpace: 'nowrap' }}>R{product.price.toFixed(2)}</span>
                </div>
              </article></SwiperSlide>) }
            </div>
            <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', gap: 4, paddingTop: 4 }}><span style={{ width: 4, height: 4, borderRadius: '50%', background: '#eee' }}/>{[0,1,2,3].map(dot=><span key={dot} style={{ width: 4, height: 4, borderRadius: '50%', background: '#555' }}/>)}</Swiper>
          </section>
        <section aria-label="Recommended products" style={{display:"block",background:"transparent"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:12}}><h2 style={{margin:0,color:"#777",fontSize:"clamp(20px,5vw,28px)",fontWeight:600,letterSpacing:"-.03em",lineHeight:1.1}}>Recommended</h2><button type="button" onClick={() => navigate("/marketplace")} style={{border:0,background:"transparent",color:"#f4f1ec",padding:"6px 0",font:"inherit",fontSize:12,whiteSpace:"nowrap",cursor:"pointer"}}>View all →</button></div>
          <Swiper modules={[A11y, Keyboard]} slidesPerView="auto" spaceBetween={12} grabCursor touchStartPreventDefault={false} watchOverflow keyboard={{ enabled: true, onlyInViewport: true }} className="discovery-product-carousel" style={{ paddingBottom: 4 }}>
            {[{name:'Soft Knit Cardigan',price:520,image:'photo-1434389677669-e08b4cac3105'},{name:'Crossbody Bag',price:420,image:'photo-1548036328-c9fa89d128fa'},{name:'Minimal Flats',price:460,image:'photo-1515347618082-69a7d1c5b1a4'},{name:'Linen Blend Shirt',price:390,image:'photo-1529139574466-a303027c1d8b'},{name:'Everyday Sneakers',price:799,image:'photo-1542291026-7eec264c27ff'}].map(product=><article className="swiper-slide" key={product.name} style={{ width: "clamp(178px,42vw,220px)", flex: "0 0 auto" }} flex: "0 0 clamp(178px,42vw,220px)", scrollSnapAlign: "start", position: "relative", aspectRatio: "1 / 1", borderRadius: 12, overflow: "hidden", color: "#f4f1ec" }}>
              <img src={'https://images.unsplash.com/'+product.image+'?auto=format&fit=crop&w=600&q=85'} alt={product.name} loading='lazy' style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}/>
              <div aria-hidden="true" style={{position:'absolute',inset:'auto 0 0',height:'52%',background:'linear-gradient(to bottom,rgba(0,0,0,0),rgba(0,0,0,.94))'}}/>
              <div style={{position:"absolute",inset:"auto 12px 12px",display:"flex",alignItems:"end",justifyContent:"space-between",gap:8,zIndex:1,fontSize:12,fontWeight:550,lineHeight:1.2}}><span style={{minWidth:0,overflow:"hidden",textOverflow:"ellipsis"}}>{product.name}</span><span style={{whiteSpace:"nowrap"}}>R{product.price.toFixed(2)}</span></div>
            </article></SwiperSlide>) }
          </Swiper>
        </section>
        <section aria-label="Popular" style={{display:"block",background:"transparent"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:12}}><h2 style={{margin:0,color:"#777",fontSize:"clamp(20px,5vw,28px)",fontWeight:600,letterSpacing:"-.03em",lineHeight:1.1}}>Popular</h2><button type="button" onClick={() => navigate("/marketplace")} style={{border:0,background:"transparent",color:"#f4f1ec",padding:"6px 0",font:"inherit",fontSize:12,whiteSpace:"nowrap",cursor:"pointer"}}>View all →</button></div>
          <Swiper modules={[A11y, Keyboard]} slidesPerView="auto" spaceBetween={12} grabCursor touchStartPreventDefault={false} watchOverflow keyboard={{ enabled: true, onlyInViewport: true }} className="discovery-product-carousel" style={{ paddingBottom: 4 }}>
            {[{name:'Everyday Sneakers',price:799,image:'photo-1542291026-7eec264c27ff'},{name:'Structured Handbag',price:890,image:'photo-1584917865442-de89df76afd3'},{name:'Graphic Hoodie',price:650,image:'photo-1556821840-6f4f3f1a5b2'},{name:'Weekend Duffel',price:560,image:'photo-1553062407-98eeb64c6a62'}].map(product=><article className="swiper-slide" key={product.name} style={{ width: "clamp(178px,42vw,220px)", flex: "0 0 auto" }} flex: "0 0 clamp(178px,42vw,220px)", scrollSnapAlign: "start", position: "relative", aspectRatio: "1 / 1", borderRadius: 12, overflow: "hidden", color: "#f4f1ec" }}>
              <img src={'https://images.unsplash.com/'+product.image+'?auto=format&fit=crop&w=600&q=85'} alt={product.name} loading='lazy' style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}/>
              <div aria-hidden="true" style={{position:'absolute',inset:'auto 0 0',height:'52%',background:'linear-gradient(to bottom,rgba(0,0,0,0),rgba(0,0,0,.94))'}}/>
              <div style={{position:"absolute",inset:"auto 12px 12px",display:"flex",alignItems:"end",justifyContent:"space-between",gap:8,zIndex:1,fontSize:12,fontWeight:550,lineHeight:1.2}}><span style={{minWidth:0,overflow:"hidden",textOverflow:"ellipsis"}}>{product.name}</span><span style={{whiteSpace:"nowrap"}}>R{product.price.toFixed(2)}</span></div>
            </article></SwiperSlide>) }
          </Swiper>
        </section>
        <section aria-label="Featured stores" style={{display:"block",background:"transparent"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:12}}><h2 style={{margin:0,color:"#777",fontSize:"clamp(20px,5vw,28px)",fontWeight:600,letterSpacing:"-.03em",lineHeight:1.1}}>Featured stores</h2><button type="button" onClick={() => navigate("/marketplace")} style={{border:0,background:"transparent",color:"#f4f1ec",padding:"6px 0",font:"inherit",fontSize:12,whiteSpace:"nowrap",cursor:"pointer"}}>View all →</button></div>
          <Swiper modules={[A11y, Keyboard]} slidesPerView="auto" spaceBetween={12} grabCursor touchStartPreventDefault={false} watchOverflow keyboard={{ enabled: true, onlyInViewport: true }} className="discovery-product-carousel" style={{ paddingBottom: 4 }}>
            {[{name:'Poshies',caption:'Style for every day',image:'photo-1483985988355-763728e1935b'},{name:'Street Form',caption:'Urban essentials',image:'photo-1529139574466-a303027c1d8b'},{name:'Carry Studio',caption:'Carry your world',image:'photo-1548036328-c9fa89d128fa'},{name:'Urban Step',caption:'Step into your style',image:'photo-1542291026-7eec264c27ff'}].map(store=><article className="swiper-slide" key={store.name} style={{ width: "clamp(178px,42vw,220px)", flex: "0 0 auto" }} flex: "0 0 clamp(178px,42vw,220px)", scrollSnapAlign: "start", position: "relative", aspectRatio: "1 / 1", borderRadius: 12, overflow: "hidden", color: "#f4f1ec" }}>
              <img src={'https://images.unsplash.com/'+store.image+'?auto=format&fit=crop&w=600&q=85'} alt={store.name} loading='lazy' style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}/>
              <div aria-hidden="true" style={{position:'absolute',inset:'auto 0 0',height:'52%',background:'linear-gradient(to bottom,rgba(0,0,0,0),rgba(0,0,0,.94))'}}/>
              <div style={{position:"absolute",inset:"auto 12px 12px",display:"grid",gap:4,zIndex:1}}><strong style={{fontSize:12,fontWeight:550,lineHeight:1.2}}>{store.name}</strong><span style={{fontSize:11,opacity:.78}}>{store.caption}</span></div>
            </article></SwiperSlide>) }
          </Swiper>
        </section>
      </div>
    </section>
    <nav aria-label="Marketplace navigation" className="discovery-bottom-nav" style={{ position: 'fixed', zIndex: 120, left: 0, right: 0, bottom: 0, display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', padding: '9px 4px calc(9px + env(safe-area-inset-bottom))', background: 'rgba(17,17,17,.96)', borderTop: '1px solid rgba(255,255,255,.12)', backdropFilter: 'blur(14px)' }}>
      {[{label:'Moodboard',icon:<FaThLarge />,to:'/'},{label:'Cart',icon:<FaOpencart />,to:'/cart'},{label:'Wishlist',icon:<FaHeart />,to:'/wishlist'},{label:'Profile',icon:<FaUser />,to:'/profile'},{label:'Settings',icon:<FaCog />,to:'/settings'}].map(link => <button key={link.label} type="button" onClick={() => navigate(link.to)} style={{ display:'grid', justifyItems:'center', gap:4, border:0, background:'transparent', color:'#c5c5c5', font: 'inherit', fontSize:10, padding:4 }}><span style={{fontSize:18,lineHeight:1}}>{link.icon}</span>{link.label}</button>)}
    </nav>
      {selectedProductGroup && <div
        role="presentation"
        onClick={() => setSelectedProductGroup(null)}
        style={{ position: 'fixed', inset: 0, zIndex: 2147483000, display: 'grid', placeItems: 'center', padding: 16, background: 'rgba(0,0,0,.76)', backdropFilter: 'blur(12px)' }}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="marketplace-product-modal-title"
          onClick={(event) => event.stopPropagation()}
          style={{ position: 'relative', isolation: 'isolate', width: '100%', maxWidth: 720, maxHeight: 'min(92dvh,820px)', overflowY: 'auto', border: '1px solid rgba(255,255,255,.12)', borderRadius: 12, background: '#111', color: '#f4f1ec', boxShadow: '0 32px 120px rgba(0,0,0,.8)' }}
        >
          <button type="button" onClick={() => setSelectedProductGroup(null)} aria-label="Close product details" style={{ position: 'absolute', zIndex: 5, top: 14, right: 14, width: 38, height: 38, border: '1px solid rgba(255,255,255,.35)', borderRadius: '50%', background: 'rgba(17,17,17,.88)', color: '#fff', fontSize: 22, cursor: 'pointer' }}>×</button>
          <div className="marketplace-product-modal-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, .9fr) minmax(0, 1.1fr)' }}>
            <div className="marketplace-product-modal-image" style={{ position: 'relative', minHeight: 320, background: '#222', overflow: 'hidden' }}>
              {selectedProductGroup.image_url
                ? <img src={selectedProductGroup.image_url} alt={selectedProductGroup.name} style={{ display: 'block', width: '100%', height: '100%', minHeight: 320, maxHeight: 520, objectFit: 'cover' }} />
                : <div style={{ minHeight: 320, display: 'grid', placeItems: 'center', color: 'rgba(244,241,236,.35)', fontSize: 12 }}>Image unavailable</div>}
              <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg,rgba(0,0,0,.88) 0%,rgba(0,0,0,.28) 34%,transparent 72%)' }} />
              <h2 id="marketplace-product-modal-title" style={{ position: 'absolute', left: 22, right: 22, bottom: 22, zIndex: 1, margin: 0, fontSize: 'clamp(24px,4vw,36px)', lineHeight: 1.08, fontWeight: 550 }}>{selectedProductGroup.name}</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', padding: 'clamp(20px,4vw,30px)' }}>
              {selectedProductGroup.offers[0]?.description && <p style={{ margin: '0 0 18px', fontSize: 13, lineHeight: 1.65, opacity: .76 }}>{selectedProductGroup.offers[0].description}</p>}
              {selectedProductGroup.offers[0]?.productSource === 'marketplace' && ((selectedProductGroup.offers[0]?.attributes?.length ?? 0) + (selectedProductGroup.offers[0]?.variants?.length ?? 0)) > 0 && <div style={{ display: 'grid', gap: 14, marginBottom: 18 }}>
                {selectedProductGroup.offers[0]?.attributes?.length ? <div><h3 style={{ margin: '0 0 8px', fontSize: 12, opacity: .65, textTransform: 'uppercase', letterSpacing: '.08em' }}>Product details</h3><dl style={{ display: 'grid', gap: 7, margin: 0 }}>{selectedProductGroup.offers[0].attributes.map((attribute, index) => <div key={index} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12 }}><dt style={{ opacity: .7 }}>{attribute.label}</dt><dd style={{ margin: 0, textAlign: 'right' }}>{String(attribute.value)}{attribute.unit ? ' ' + attribute.unit : ''}</dd></div>)}</dl></div> : null}
                {selectedProductGroup.offers[0]?.variants?.length ? <div><h3 style={{ margin: '0 0 8px', fontSize: 12, opacity: .65, textTransform: 'uppercase', letterSpacing: '.08em' }}>Available variants</h3><div style={{ display: 'grid', gap: 6 }}>{selectedProductGroup.offers[0].variants.map((variant) => <div key={variant.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12 }}><span>{variant.name || Object.values(variant.options || {}).join(' · ') || variant.sku}</span><span>R{Number(variant.price).toFixed(2)}</span></div>)}</div></div> : null}
              </div>}
              {selectedProductGroup.offers[0]?.brand && <p style={{ margin: '0 0 18px', fontSize: 12, opacity: .62 }}>{selectedProductGroup.offers[0].brand}</p>}
              {selectedProductGroup.offers.map((offer) => {
                const selection = purchaseSelections[offerSelectionKey(offer)] || { quantity: 1, sizeQuantities: {} };
                const hasSizes = (offer.sizes?.length || 0) > 0;
                const hasAllocatedSizeQuantity = Object.values(selection.sizeQuantities).some((quantity) => quantity > 0);
                const marketplaceVariants = offer.productSource === 'marketplace' ? (offer.variants || []) : [];
                const hasMarketplaceVariantQty = marketplaceVariants.some((variant) => (selection.sizeQuantities[variant.id] || 0) > 0);
                const validSelection = typeof offer.price === 'number' && (marketplaceVariants.length ? hasMarketplaceVariantQty : (!hasSizes || hasAllocatedSizeQuantity)) && (offer.productSource !== 'marketplace' || marketplaceVariants.length > 0 || selection.quantity > 0);
                const updateQuantity = (size: string | null, nextQuantity: number) => {
                  setPurchaseSelections((current) => {
                    const previous = current[offerSelectionKey(offer)] || { quantity: 1, sizeQuantities: {} };
                    return {
                      ...current,
                      [offerSelectionKey(offer)]: size
                        ? { ...previous, sizeQuantities: { ...previous.sizeQuantities, [size]: Math.max(0, nextQuantity) } }
                        : { ...previous, quantity: Math.max(offer.productSource === 'marketplace' ? 0 : 1, nextQuantity) },
                    };
                  });
                };
                const quantityControl = (quantity: number, label: string, onDecrease: () => void, onIncrease: () => void) => (
                  <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid rgba(255,255,255,.25)', borderRadius: 7, overflow: 'hidden' }}>
                    <button type="button" aria-label={'Decrease ' + label} disabled={quantity <= 0} onClick={onDecrease} style={{ width: 38, height: 38, border: 0, background: 'transparent', color: '#f4f1ec', fontSize: 18, cursor: quantity > 0 ? 'pointer' : 'not-allowed', opacity: quantity > 0 ? 1 : .35 }}>−</button>
                    <output aria-live="polite" style={{ minWidth: 30, textAlign: 'center', fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>{quantity}</output>
                    <button type="button" aria-label={'Increase ' + label} onClick={onIncrease} style={{ width: 38, height: 38, border: 0, background: 'transparent', color: '#f4f1ec', fontSize: 18, cursor: 'pointer' }}>+</button>
                  </div>
                );
                return <div key={offer.storefront + '-' + offer.id} style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 20 }}>
                  <strong style={{ fontSize: 22, fontWeight: 550, fontVariantNumeric: 'tabular-nums' }}>{typeof offer.price === 'number' ? 'R' + offer.price.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'Price unavailable'}</strong>
                  {marketplaceVariants.length > 0
                    ? <div role="group" aria-label="Marketplace variant quantities" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
                        {marketplaceVariants.map((variant) => { const quantity = selection.sizeQuantities[variant.id] || 0; const variantLabel = variant.name || Object.values(variant.options || {}).join(' · ') || variant.sku; return <div key={variant.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: 12, padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,.12)' }}><span style={{ fontSize: 13, fontWeight: 550 }}>{variantLabel}<small style={{ display: 'block', opacity: .65 }}>R{variant.price.toFixed(2)}</small></span>{quantityControl(quantity, variantLabel + ' quantity', () => updateQuantity(variant.id, quantity - 1), () => updateQuantity(variant.id, quantity + 1))}</div>; })}
                      </div>
                    : hasSizes
                    ? <div role="group" aria-label="Quantity by size" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
                        {offer.sizes?.map((size) => {
                          const quantity = selection.sizeQuantities[size] || 0;
                          return <div key={size} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: 12, padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,.12)' }}>
                            <span style={{ fontSize: 13, fontWeight: 550 }}>{size}</span>
                            {quantityControl(quantity, size + ' quantity', () => updateQuantity(size, quantity - 1), () => updateQuantity(size, quantity + 1))}
                          </div>;
                        })}
                      </div>
                    : <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: 12 }}>
                        <span style={{ fontSize: 13, fontWeight: 550 }}>Quantity</span>
                        {quantityControl(selection.quantity, 'quantity', () => updateQuantity(null, selection.quantity - 1), () => updateQuantity(null, selection.quantity + 1))}
                      </div>}
                  <button type="button" onClick={() => { if (!validSelection) { toast.error(marketplaceVariants.length || hasSizes ? 'Choose a quantity for at least one option' : 'Choose a quantity'); return; } addProductToCart(offer); setSelectedProductGroup(null); }} disabled={!validSelection} style={{ minHeight: 46, padding: '0 20px', border: 0, borderRadius: 999, background: validSelection ? '#f4f1ec' : 'rgba(244,241,236,.18)', color: validSelection ? '#111' : 'rgba(244,241,236,.42)', font: 'inherit', fontSize: 12, fontWeight: 700, cursor: validSelection ? 'pointer' : 'not-allowed' }}>Add to cart</button>

                </div>;
              })}
            </div>
          </div>
        </section>
      </div>}

</main>;
}
