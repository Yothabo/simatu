import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MoodboardSearchBar from './MoodboardSearchBar';
import SharedImage from '../../../components/SharedImage';
import MoodboardPredictiveSearch from './MoodboardPredictiveSearch';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from './discovery-taxonomy';

type NetworkProduct = { id: string; name: string; price: number; category: string; subcategory?: string; brand?: string; image_url?: string | null; storeName: string; href: string };
type MockServiceOffering = { id: string; name: string; provider: string; subcategoryId: string; priceLabel: string; image_url: string };
type MockDirectoryEntry = { id: string; name: string; description: string; category: string; subcategoryId: string; kind: 'store' | 'provider'; href: string };
const SERVICE_SUBCATEGORY_IDS = new Set([
  'interior-services', 'beauty-treatments', 'sports-services', 'catering', 'restaurants',
  'mobile-detailing', 'car-wash', 'repairs', 'customisation', 'auto-electrical',
  'pet-care', 'pet-services', 'creative-services', 'weddings', 'event-decor', 'venues', 'event-services',
  'home-services', 'personal-beauty-services', 'professional', 'photography',
  'education-services', 'fitness-services', 'it-technical-services',
  'stays', 'tours', 'experiences', 'business-support', 'marketing', 'finance', 'legal', 'property',
]);
const MOCK_SUBCATEGORY_DIRECTORY: MockDirectoryEntry[] = Object.entries(DISCOVERY_SUBCATEGORIES).flatMap(([categoryId, subcategories]) => {
  const category = DISCOVERY_MARKETS.find((market) => market.id === categoryId)?.category || categoryId;
  return subcategories.flatMap((subcategory) => {
    const isProvider = SERVICE_SUBCATEGORY_IDS.has(subcategory.id);
    const kind = isProvider ? 'provider' as const : 'store' as const;
    const names = isProvider
      ? [`${subcategory.title} Collective`, `${category} ${subcategory.title} Studio`]
      : [`${subcategory.title} House`, `${category} Edit`];
    const descriptions = isProvider
      ? [subcategory.description, `Independent ${subcategory.title.toLowerCase()} specialists offering practical, locally delivered services.`]
      : [`A focused collection of ${subcategory.description.toLowerCase()}.`, `An independent ${subcategory.title.toLowerCase()} shop with a carefully selected range.`];
    return names.map((name, index) => ({
      id: `mock-${kind}-${subcategory.id}-${index + 1}`,
      name,
      description: descriptions[index],
      category,
      subcategoryId: subcategory.id,
      kind,
      href: '/stores',
    }));
  });
});
const MOCK_STORES = MOCK_SUBCATEGORY_DIRECTORY.filter((entry) => entry.kind === 'store');
const MOCK_SERVICE_PROVIDERS = MOCK_SUBCATEGORY_DIRECTORY.filter((entry) => entry.kind === 'provider');

const MOCK_PRODUCT_IMAGE_IDS = [
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=640&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=640&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=640&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=640&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=640&auto=format&fit=crop&q=80',
];
const KIDS_PRODUCT_CATALOGUE: NetworkProduct[] = [
  { id: 'kids-baby-bottle-125', name: 'Baby Feeding Bottle 125ml', price: 60, category: 'kids', subcategory: 'baby', brand: 'Little Beginnings', image_url: 'https://images.unsplash.com/photo-1604917877934-07d8d248d396?w=640&auto=format&fit=crop&q=80', storeName: 'Baby Essentials House', href: '/stores' },
  { id: 'kids-baby-bottle-240', name: 'Baby Feeding Bottle 240ml', price: 69, category: 'kids', subcategory: 'baby', brand: 'Little Beginnings', image_url: 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=640&auto=format&fit=crop&q=80', storeName: 'Baby Essentials House', href: '/stores' },
  { id: 'kids-baby-wrap', name: 'Soft Baby Wrap Carrier', price: 180, category: 'kids', subcategory: 'baby', brand: 'SnugNest', image_url: 'https://images.unsplash.com/photo-1516627145497-ae6968895b74?w=640&auto=format&fit=crop&q=80', storeName: 'Baby Essentials House', href: '/stores' },
  { id: 'kids-baby-nappy-bag', name: 'Multi-pocket Nappy Backpack', price: 208, category: 'kids', subcategory: 'baby', brand: 'Little Beginnings', image_url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=640&auto=format&fit=crop&q=80', storeName: 'Baby Essentials House', href: '/stores' },
  { id: 'kids-baby-bath-set', name: 'Baby Bath & Care Set', price: 249, category: 'kids', subcategory: 'baby', brand: 'TenderCare', image_url: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=640&auto=format&fit=crop&q=80', storeName: 'Baby Essentials House', href: '/stores' },
  { id: 'kids-baby-breast-pump', name: 'Manual Breast Pump', price: 359, category: 'kids', subcategory: 'baby', brand: 'Nurture', image_url: 'https://images.unsplash.com/photo-1584515933487-779824d29309?w=640&auto=format&fit=crop&q=80', storeName: 'Maternity & Nursing Shop', href: '/stores' },
  { id: 'kids-clothing-tee', name: 'Kids Cotton T-shirt', price: 120, category: 'kids', subcategory: 'kids-clothing', brand: 'Little Street', image_url: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=640&auto=format&fit=crop&q=80', storeName: 'Little Streetwear', href: '/stores' },
  { id: 'kids-clothing-set', name: 'Kids Everyday Outfit Set', price: 250, category: 'kids', subcategory: 'kids-clothing', brand: 'Little Street', image_url: 'https://images.unsplash.com/photo-1503919005314-30d93d07d823?w=640&auto=format&fit=crop&q=80', storeName: 'Little Streetwear', href: '/stores' },
  { id: 'kids-clothing-dress', name: 'Girls Casual Dress', price: 299, category: 'kids', subcategory: 'kids-clothing', brand: 'Little Street', image_url: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=640&auto=format&fit=crop&q=80', storeName: 'Little Streetwear', href: '/stores' },
  { id: 'kids-clothing-sneakers', name: 'Kids Everyday Sneakers', price: 399, category: 'kids', subcategory: 'kids-clothing', brand: 'PlaySteps', image_url: 'https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=640&auto=format&fit=crop&q=80', storeName: 'Little Steps Footwear', href: '/stores' },
  { id: 'kids-clothing-school-shoes', name: 'Kids School Shoes', price: 349, category: 'kids', subcategory: 'kids-clothing', brand: 'PlaySteps', image_url: 'https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=640&auto=format&fit=crop&q=80', storeName: 'Little Steps Footwear', href: '/stores' },
  { id: 'kids-clothing-leggings', name: 'Kids Leggings 2-pack', price: 199, category: 'kids', subcategory: 'kids-clothing', brand: 'Little Street', image_url: 'https://images.unsplash.com/photo-1503919005314-30d93d07d823?w=640&auto=format&fit=crop&q=80', storeName: 'Little Streetwear', href: '/stores' },
  { id: 'kids-toys-building', name: 'Colourful Building Blocks Set', price: 249, category: 'kids', subcategory: 'toys', brand: 'PlayLab', image_url: 'https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=640&auto=format&fit=crop&q=80', storeName: 'PlayLab Toy Shop', href: '/stores' },
  { id: 'kids-toys-puzzle', name: 'Wooden Learning Puzzle', price: 159, category: 'kids', subcategory: 'toys', brand: 'BrightMinds', image_url: 'https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?w=640&auto=format&fit=crop&q=80', storeName: 'BrightMinds Toys', href: '/stores' },
  { id: 'kids-toys-boardgame', name: 'Family Board Game', price: 275, category: 'kids', subcategory: 'toys', brand: 'PlayLab', image_url: 'https://images.unsplash.com/photo-1606503153255-59d8b8b821d8?w=640&auto=format&fit=crop&q=80', storeName: 'PlayLab Toy Shop', href: '/stores' },
  { id: 'kids-toys-stacking', name: 'Stacking Cups Activity Set', price: 129, category: 'kids', subcategory: 'toys', brand: 'BrightMinds', image_url: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=640&auto=format&fit=crop&q=80', storeName: 'BrightMinds Toys', href: '/stores' },
  { id: 'kids-toys-outdoor', name: 'Outdoor Play Ball', price: 99, category: 'kids', subcategory: 'toys', brand: 'PlayActive', image_url: 'https://images.unsplash.com/photo-1519861531473-9200262188bf?w=640&auto=format&fit=crop&q=80', storeName: 'PlayActive Toys', href: '/stores' },
  { id: 'kids-toys-doll', name: 'Everyday Play Doll', price: 229, category: 'kids', subcategory: 'toys', brand: 'PlayLab', image_url: 'https://images.unsplash.com/photo-1559454403-b8fb88521f11?w=640&auto=format&fit=crop&q=80', storeName: 'PlayLab Toy Shop', href: '/stores' },
  { id: 'kids-learning-workbook', name: 'Early Numeracy Workbook', price: 85, category: 'kids', subcategory: 'learning', brand: 'BrightStart Learning', image_url: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=640&auto=format&fit=crop&q=80', storeName: 'BrightStart Learning Supplies', href: '/stores' },
  { id: 'kids-learning-handwriting', name: 'Handwriting Practice Workbook', price: 95, category: 'kids', subcategory: 'learning', brand: 'BrightStart Learning', image_url: 'https://images.unsplash.com/photo-1516979187457-637abb4f9353?w=640&auto=format&fit=crop&q=80', storeName: 'BrightStart Learning Supplies', href: '/stores' },
  { id: 'kids-learning-flashcards', name: 'Alphabet & Number Flashcards', price: 69, category: 'kids', subcategory: 'learning', brand: 'Little Learners', image_url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=640&auto=format&fit=crop&q=80', storeName: 'Little Learners Education Shop', href: '/stores' },
  { id: 'kids-learning-stationery', name: 'Grade R Stationery Pack', price: 349, category: 'kids', subcategory: 'learning', brand: 'SchoolReady', image_url: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=640&auto=format&fit=crop&q=80', storeName: 'SchoolReady Supplies', href: '/stores' },
  { id: 'kids-learning-counting', name: 'Counting & Shapes Learning Kit', price: 189, category: 'kids', subcategory: 'learning', brand: 'Little Learners', image_url: 'https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=640&auto=format&fit=crop&q=80', storeName: 'Little Learners Education Shop', href: '/stores' },
  { id: 'kids-learning-reader', name: 'Early Reader Storybook Set', price: 220, category: 'kids', subcategory: 'learning', brand: 'BrightStart Learning', image_url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=640&auto=format&fit=crop&q=80', storeName: 'BrightStart Learning Supplies', href: '/stores' },
  { id: 'kids-nursery-cot', name: 'Compact Baby Cot', price: 1899, category: 'kids', subcategory: 'nursery', brand: 'Little Nest', image_url: 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=640&auto=format&fit=crop&q=80', storeName: 'Little Nest Nursery Store', href: '/stores' },
  { id: 'kids-nursery-bedding', name: 'Cot Bedding Set', price: 399, category: 'kids', subcategory: 'nursery', brand: 'Little Nest', image_url: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=640&auto=format&fit=crop&q=80', storeName: 'Little Nest Nursery Store', href: '/stores' },
  { id: 'kids-nursery-blanket', name: 'Soft Baby Blanket', price: 179, category: 'kids', subcategory: 'nursery', brand: 'TenderCare', image_url: 'https://images.unsplash.com/photo-1516627145497-ae6968895b74?w=640&auto=format&fit=crop&q=80', storeName: 'Little Nest Nursery Store', href: '/stores' },
  { id: 'kids-nursery-monitor', name: 'Baby Monitor', price: 799, category: 'kids', subcategory: 'nursery', brand: 'SafeNest', image_url: 'https://images.unsplash.com/photo-1558008258-3256797b43f3?w=640&auto=format&fit=crop&q=80', storeName: 'SafeNest Baby Tech', href: '/stores' },
  { id: 'kids-nursery-storage', name: 'Nursery Storage Basket', price: 249, category: 'kids', subcategory: 'nursery', brand: 'Little Nest', image_url: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?w=640&auto=format&fit=crop&q=80', storeName: 'Little Nest Nursery Store', href: '/stores' },
  { id: 'kids-nursery-nightlight', name: 'Nursery Night Light', price: 229, category: 'kids', subcategory: 'nursery', brand: 'SafeNest', image_url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=640&auto=format&fit=crop&q=80', storeName: 'SafeNest Baby Tech', href: '/stores' },
];
const KIDS_SERVICE_OFFERINGS: MockServiceOffering[] = [
  { id: 'kids-service-creche', name: 'Creche & Daycare', provider: 'Little Steps Early Learning Centre', subcategoryId: 'nursery', priceLabel: 'From R300/month', image_url: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=640&auto=format&fit=crop&q=80' },
  { id: 'kids-service-preschool', name: 'Preschool Programme', provider: 'Bright Beginnings Preschool', subcategoryId: 'nursery', priceLabel: 'From R300/month', image_url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=640&auto=format&fit=crop&q=80' },
  { id: 'kids-service-ecd', name: 'Early Childhood Development', provider: 'Ubuntu ECD Learning Centre', subcategoryId: 'nursery', priceLabel: 'From R300/month', image_url: 'https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?w=640&auto=format&fit=crop&q=80' },
  { id: 'kids-service-aftercare', name: 'Aftercare Programme', provider: 'Growing Minds Aftercare', subcategoryId: 'nursery', priceLabel: 'From R400/month', image_url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=640&auto=format&fit=crop&q=80' },
  { id: 'kids-service-tutoring', name: 'Private Tutoring', provider: 'BrightStart Tutors', subcategoryId: 'learning', priceLabel: 'From R150/hour', image_url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=640&auto=format&fit=crop&q=80' },
  { id: 'kids-service-online-tutoring', name: 'Online Tutoring', provider: 'LearnAtHome Academy', subcategoryId: 'learning', priceLabel: 'From R120/hour', image_url: 'https://images.unsplash.com/photo-1584697964358-3e14ca57658b?w=640&auto=format&fit=crop&q=80' },
  { id: 'kids-service-learning-support', name: 'Learning Support', provider: 'Little Learners Support Studio', subcategoryId: 'learning', priceLabel: 'From R180/hour', image_url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=640&auto=format&fit=crop&q=80' },
];
const KIDS_PRODUCT_STORE_DIRECTORY: MockDirectoryEntry[] = [
  { id: 'kids-store-baby-essentials', name: 'Baby Essentials House', description: 'Feeding, bathing, changing and everyday baby-care essentials.', category: 'Kids & Family', subcategoryId: 'baby', kind: 'store', href: '/stores' },
  { id: 'kids-store-maternity', name: 'Maternity & Nursing Shop', description: 'Maternity essentials, nursing accessories and products for new parents.', category: 'Kids & Family', subcategoryId: 'baby', kind: 'store', href: '/stores' },
  { id: 'kids-store-little-street', name: 'Little Streetwear', description: 'Everyday clothing, outfits and accessories for children.', category: 'Kids & Family', subcategoryId: 'kids-clothing', kind: 'store', href: '/stores' },
  { id: 'kids-store-little-steps', name: 'Little Steps Footwear', description: 'Comfortable everyday shoes, sneakers and school footwear for kids.', category: 'Kids & Family', subcategoryId: 'kids-clothing', kind: 'store', href: '/stores' },
  { id: 'kids-store-playlab', name: 'PlayLab Toy Shop', description: 'Toys, games and imaginative play for different age groups.', category: 'Kids & Family', subcategoryId: 'toys', kind: 'store', href: '/stores' },
  { id: 'kids-store-brightminds', name: 'BrightMinds Toys', description: 'Puzzles, educational toys and hands-on learning through play.', category: 'Kids & Family', subcategoryId: 'toys', kind: 'store', href: '/stores' },
  { id: 'kids-store-playactive', name: 'PlayActive Toys', description: 'Active play, outdoor toys and recreational equipment for children.', category: 'Kids & Family', subcategoryId: 'toys', kind: 'store', href: '/stores' },
  { id: 'kids-store-brightstart', name: 'BrightStart Learning Supplies', description: 'Workbooks, readers and structured learning resources for young learners.', category: 'Kids & Family', subcategoryId: 'learning', kind: 'store', href: '/stores' },
  { id: 'kids-store-littlelearners', name: 'Little Learners Education Shop', description: 'Flashcards, activity kits and practical educational materials.', category: 'Kids & Family', subcategoryId: 'learning', kind: 'store', href: '/stores' },
  { id: 'kids-store-schoolready', name: 'SchoolReady Supplies', description: 'School stationery packs and classroom essentials.', category: 'Kids & Family', subcategoryId: 'learning', kind: 'store', href: '/stores' },
  { id: 'kids-store-littlenest', name: 'Little Nest Nursery Store', description: 'Cots, bedding, blankets and thoughtful nursery-room essentials.', category: 'Kids & Family', subcategoryId: 'nursery', kind: 'store', href: '/stores' },
  { id: 'kids-store-safenest', name: 'SafeNest Baby Tech', description: 'Baby monitors and practical products for a safer nursery.', category: 'Kids & Family', subcategoryId: 'nursery', kind: 'store', href: '/stores' },
];
const KIDS_SERVICE_PROVIDER_DIRECTORY: MockDirectoryEntry[] = [
  { id: 'kids-provider-creche', name: 'Little Steps Early Learning Centre', description: 'Creche and full-day childcare for young children.', category: 'Kids & Family', subcategoryId: 'nursery', kind: 'provider', href: '/stores' },
  { id: 'kids-provider-preschool', name: 'Bright Beginnings Preschool', description: 'Early learning and preschool programmes for growing minds.', category: 'Kids & Family', subcategoryId: 'nursery', kind: 'provider', href: '/stores' },
  { id: 'kids-provider-ecd', name: 'Ubuntu ECD Learning Centre', description: 'Early Childhood Development and school-readiness support.', category: 'Kids & Family', subcategoryId: 'nursery', kind: 'provider', href: '/stores' },
  { id: 'kids-provider-aftercare', name: 'Growing Minds Aftercare', description: 'Supervised after-school care and enrichment.', category: 'Kids & Family', subcategoryId: 'nursery', kind: 'provider', href: '/stores' },
  { id: 'kids-provider-tutoring', name: 'BrightStart Tutors', description: 'One-to-one tutoring and extra lessons for school learners.', category: 'Kids & Family', subcategoryId: 'learning', kind: 'provider', href: '/stores' },
  { id: 'kids-provider-online', name: 'LearnAtHome Academy', description: 'Flexible online lessons and guided learning support.', category: 'Kids & Family', subcategoryId: 'learning', kind: 'provider', href: '/stores' },
  { id: 'kids-provider-learning-support', name: 'Little Learners Support Studio', description: 'Personalised educational support and learning assessments.', category: 'Kids & Family', subcategoryId: 'learning', kind: 'provider', href: '/stores' },
];
const MOCK_NETWORK_PRODUCTS: NetworkProduct[] = [...Object.entries(DISCOVERY_SUBCATEGORIES).flatMap(([category, subcategories]) =>
  subcategories
    .filter((subcategory) => !SERVICE_SUBCATEGORY_IDS.has(subcategory.id) && !(category === 'kids' && ['baby', 'kids-clothing', 'toys', 'learning', 'nursery'].includes(subcategory.id)))
    .flatMap((subcategory, subcategoryIndex) =>
      Array.from({ length: 3 }, (_, productIndex) => ({
        id: `mock-${category}-${subcategory.id}-${productIndex + 1}`,
        name: [`Everyday ${subcategory.title}`, `Essential ${subcategory.title}`, `Signature ${subcategory.title}`][productIndex],
        price: [349, 599, 899][productIndex],
        category,
        subcategory: subcategory.id,
        brand: 'Simatu Edit',
        image_url: MOCK_PRODUCT_IMAGE_IDS[(subcategoryIndex + productIndex) % MOCK_PRODUCT_IMAGE_IDS.length],
        storeName: MOCK_STORES.find((store) => store.subcategoryId === subcategory.id)?.name || 'Independent Marketplace Store',
        href: '/stores',
      }))
    )
), ...KIDS_PRODUCT_CATALOGUE];

export interface MoodboardItem {
  id: string;
  image: string;
  imageJxl?: string;
  alt: string;
  category: string;
  title: string;
  objectPosition?: string;
  destinationPath?: string;
}

interface KineticMoodboardProps {
  items?: MoodboardItem[];
  columns?: number;
  tileWidth?: number;
  tileHeight?: number;
  gap?: number;
  borderRadius?: number;
  enableWheel?: boolean;
  enableMomentum?: boolean;
  showLabels?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onItemClick?: (item: MoodboardItem) => void;
  colorReveal?: boolean;
  interactive?: boolean;
  onExit?: () => void;
  decorativeOnly?: boolean;
  adminMode?: boolean;
}


const getDiscoverySessionKey = () => {
  try {
    const existing = localStorage.getItem('simatu-discovery-session-key');
    if (existing && /^[a-zA-Z0-9_-]{8,120}$/.test(existing)) return existing;
    const next = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'session-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    localStorage.setItem('simatu-discovery-session-key', next);
    return next;
  } catch { return 'session-' + Date.now(); }
};
const trackDiscoveryEvent = (type: 'impression'|'click'|'save', categorySlug: string, subcategorySlug = '') => {
  if (!categorySlug) return;
  fetch('/api/marketplace-discovery-event', { method:'POST', headers:{'Content-Type':'application/json',Accept:'application/json'}, body:JSON.stringify({event_type:type,category_slug:categorySlug,subcategory_slug:subcategorySlug,session_key:getDiscoverySessionKey()}), keepalive:true }).catch(()=>{});
};
const trackDiscoveryImpressions = (events: Array<{ category_slug: string; subcategory_slug: string; session_key: string }>) => {
  if (!events.length) return;
  fetch('/api/marketplace-discovery-event', {
    method:'POST',
    headers:{'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({events:events.map(event=>({event_type:'impression',...event}))}),
    keepalive:true,
  }).catch(()=>{});
};
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

const KineticMoodboard: React.FC<KineticMoodboardProps> = ({
  items,
  columns = 8,
  tileWidth = 230,
  tileHeight = 290,
  gap = 16,
  borderRadius = 3,
  enableWheel = true,
  enableMomentum = true,
  showLabels = true,
  colorReveal = false,
  interactive = colorReveal,
  onExit,
  decorativeOnly = false,
  adminMode = false,
  className = '',
  style,
  onItemClick,
}) => {
  const navigate = useNavigate();
  const viewportRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const wheelFrameRef = useRef<number | null>(null);
  const pendingDragPositionRef = useRef<{ x: number; y: number } | null>(null);
  const wheelTargetRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, lastX: 0, lastY: 0, lastTime: 0, velocityX: 0, velocityY: 0, moved: false, overscrolled: false, headerDirection: 0 });
  const positionRef = useRef({ x: 0, y: 0 });
  const transformOriginRef = useRef('');
  const boundsRef = useRef({ x: 0, y: 0 });
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDismissed, setSearchDismissed] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const subcategoryScrollTopRef = useRef(0);
  const subcategoryContentRef = useRef<HTMLDivElement>(null);
  const subcategoryTrackMotionRef = useRef<{ scrollLeft: number; resetTimer: ReturnType<typeof setTimeout> | null }>({ scrollLeft: 0, resetTimer: null });
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSubcategoryTrackScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    const track = event.currentTarget;
    const motion = subcategoryTrackMotionRef.current;
    const delta = track.scrollLeft - motion.scrollLeft;
    motion.scrollLeft = track.scrollLeft;
    if (Math.abs(delta) < 0.5) return;

    const stretch = 1 + Math.min(0.085, Math.abs(delta) * 0.0015);
    const origin = delta > 0 ? 'left center' : 'right center';
    Array.from(track.children).forEach((child) => {
      const cell = child as HTMLElement;
      cell.style.transformOrigin = origin;
      cell.style.transform = `scaleX(${stretch})`;
    });

    if (motion.resetTimer !== null) clearTimeout(motion.resetTimer);
    motion.resetTimer = setTimeout(() => {
      Array.from(track.children).forEach((child) => {
        (child as HTMLElement).style.transform = 'scaleX(1)';
      });
      motion.resetTimer = null;
    }, 90);
  }, []);

  useEffect(() => () => {
    const motion = subcategoryTrackMotionRef.current;
    if (motion.resetTimer !== null) clearTimeout(motion.resetTimer);
  }, []);
  const [savedDiscoveries, setSavedDiscoveries] = useState<MoodboardItem[]>(() => {
    try {
      const stored = localStorage.getItem('simatu-saved-discoveries');
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed as MoodboardItem[] : [];
    } catch { return []; }
  });
  const [recentCategoryNames, setRecentCategoryNames] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('simatu-recent-discovery-categories');
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
    } catch { return []; }
  });
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const [showAllSubcategoryProducts, setShowAllSubcategoryProducts] = useState(false);
  const [expandedSubcategorySections, setExpandedSubcategorySections] = useState<Record<string, boolean>>({});
  const [viewAllSection, setViewAllSection] = useState<string | null>(null);
  const viewAllPageRef = useRef<HTMLDivElement>(null);
  const viewAllHistoryState = 'simatuDiscoveryViewAll';
  const openViewAll = (section: string) => {
    window.history.pushState({ ...(window.history.state || {}), [viewAllHistoryState]: true }, '', window.location.href);
    setViewAllSection(section);
  };
  const toggleSubcategorySection = (section: string) => setExpandedSubcategorySections((current) => ({ ...current, [section]: !current[section] }));
  useEffect(() => {
    if (!viewAllSection) return;
    const frame = window.requestAnimationFrame(() => {
      viewAllPageRef.current?.querySelector<HTMLElement>(`[data-view-all-section="${viewAllSection}"]`)?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [viewAllSection, selectedSubcategory]);
  useEffect(() => {
    setShowAllSubcategoryProducts(false);
    setExpandedSubcategorySections({});
    setHeaderVisible(true);
    subcategoryScrollTopRef.current = 0;
    const content = subcategoryContentRef.current;
    if (content) {
      content.scrollTop = 0;
      content.querySelectorAll<HTMLElement>('.kinetic-moodboard__product-track, .kinetic-moodboard__store-track').forEach((track) => {
        track.scrollLeft = 0;
      });
    }
  }, [selectedSubcategory]);
  const recordVisitedCategory = (category: string) => {
    setRecentCategoryNames((current) => {
      const next = [category, ...current.filter((name) => name !== category)].slice(0, 8);
      try { localStorage.setItem('simatu-recent-discovery-categories', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const categoryHistoryState = 'simatuDiscoveryCategory';
  const selectCategory = (category: string) => {
    setSelectedCategory((current) => {
      if (!current && category) {
        window.history.pushState(
          { ...(window.history.state || {}), [categoryHistoryState]: true },
          '',
          window.location.href
        );
      }
      return category;
    });
    setSelectedSubcategory(null);
    setShowAllSubcategoryProducts(false);
    setSearchQuery("");
  };
  const returnToMoodboard = () => {
    if (selectedCategory && window.history.state?.[categoryHistoryState]) {
      window.history.back();
      return;
    }
    setSelectedCategory(null);
    setSearchQuery("");
  };
  const openDiscovery = (item: MoodboardItem) => {
    recordVisitedCategory(item.category);
    selectCategory(item.category);
  };

  useEffect(() => {
    if (!selectedCategory || adminMode) return;
    const handlePopState = () => {
      if (viewAllSection) {
        setViewAllSection(null);
        return;
      }
      setSelectedCategory(null);
      setSelectedSubcategory(null);
      setSearchQuery("");
    };
    const handleKeyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = Boolean(target && (
        target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      ));
      if (isTyping || (event.key !== 'Escape' && event.key !== 'Backspace')) return;
      event.preventDefault();
      returnToMoodboard();
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyboard);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyboard);
    };
  }, [selectedCategory, adminMode, viewAllSection]);
  useEffect(() => { if (colorReveal) setSearchDismissed(false); }, [colorReveal]);
  const [marketItems, setMarketItems] = useState<MoodboardItem[]>(DISCOVERY_MARKETS);
  const [marketSubcategories, setMarketSubcategories] = useState<Record<string, Array<{ id: string; title: string; image: string; imageJxl?: string; alt: string; description: string; terms: string[] }>>>({});
  const [marketDataError, setMarketDataError] = useState('');
  const [discoveryLayoutKeys, setDiscoveryLayoutKeys] = useState<Array<string | null> | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/marketplace-categories', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.categories)) throw new Error('Marketplace categories unavailable');
        const mapped: MoodboardItem[] = data.categories.map((category: { id?: string; slug?: string; name?: string; description?: string; image_url?: string | null; image_jxl_url?: string | null; image_alt_text?: string | null }) => {
          const slug = String(category.slug || '');
          return {
            id: slug === 'home-living' ? 'spaces' : slug,
            image: String(category.image_url || DISCOVERY_MARKETS.find((fallback) => fallback.id === (slug === 'home-living' ? 'spaces' : slug))?.image || ''),
            imageJxl: category.image_jxl_url || undefined,
            alt: String(category.image_alt_text || category.name || 'Marketplace category'),
            category: String(category.name || slug),
            title: String(category.description || ('Discover ' + (category.name || slug))),
          } as MoodboardItem;
        }).filter((item: MoodboardItem) => Boolean(item.id));
        if (!cancelled) setMarketItems(mapped.length ? DISCOVERY_MARKETS.map((fallback) => mapped.find((item) => item.id === fallback.id) || fallback) : DISCOVERY_MARKETS);
      })
      .catch((error) => { if (!cancelled) setMarketDataError(error instanceof Error ? error.message : 'Marketplace categories unavailable'); })

    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/marketplace-subcategories', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.subcategories)) throw new Error('Marketplace subcategories unavailable');
        const grouped: Record<string, Array<{ id: string; title: string; image: string; imageJxl?: string; alt: string; description: string; terms: string[] }>> = {};
        for (const item of data.subcategories as Array<{ id: string; slug: string; name: string; description?: string | null; category_slug: string; image_url?: string | null; image_jxl_url?: string | null; image_alt_text?: string | null }>) {
          const categoryKey = item.category_slug === 'home-living' ? 'spaces' : item.category_slug;
          const entry = {
            id: item.slug || item.id,
            title: item.name,
            image: item.image_url || '',
            imageJxl: item.image_jxl_url || undefined,
            alt: item.image_alt_text || item.name,
            description: item.description || '',
            terms: [item.name.toLowerCase()],
          };
          (grouped[categoryKey] ||= []).push(entry);
        }
        if (!cancelled) {
          const merged: typeof grouped = {};
          for (const market of DISCOVERY_MARKETS) {
            const staticEntries = (DISCOVERY_SUBCATEGORIES[market.id] || []).map((entry) => ({
              id: entry.id, title: entry.title, image: entry.image, imageJxl: entry.imageJxl, alt: entry.alt,
              description: entry.description, terms: entry.terms,
            }));
            const apiEntries = grouped[market.id] || [];
            const apiBySlug = new Map(apiEntries.map((entry) => [entry.id, entry]));
            merged[market.id] = staticEntries.map((entry) => {
              const api = apiBySlug.get(entry.id);
              return api ? { ...entry, image: api.image || entry.image, imageJxl: api.imageJxl || entry.imageJxl, alt: api.alt || entry.alt, description: api.description || entry.description } : entry;
            });
            const known = new Set(staticEntries.map((entry) => entry.id));
            merged[market.id].push(...apiEntries.filter((entry) => !known.has(entry.id) && Boolean(entry.image)));
          }
          setMarketSubcategories(merged);
        }
      })
      .catch((error) => { if (!cancelled) setMarketDataError((current) => current || (error instanceof Error ? error.message : 'Marketplace subcategories unavailable')); })

    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/marketplace-discovery-tiles', { headers: { Accept: 'application/json' } })
      .then(async (response) => {        const data = await response.json();
        if (!response.ok || !Array.isArray(data.tiles)) throw new Error('Discovery tiles unavailable');
        const managed: MoodboardItem[] = data.tiles.map((tile: { category_slug?: string; category_name?: string; image_url?: string; image_jxl_url?: string; alt_text?: string; title?: string; subtitle?: string; sort_order?: number; destination_path?: string }) => ({
          id: String(tile.category_slug || '') === 'home-living' ? 'spaces' : String(tile.category_slug || ''),
          image: String(tile.image_url || ''),
          imageJxl: tile.image_jxl_url || undefined,
          alt: String(tile.alt_text || tile.category_name || 'Marketplace category'),
          category: String(tile.category_name || tile.category_slug || ''),
          title: String(tile.subtitle || tile.title || tile.category_name || ''),
          destinationPath: String(tile.destination_path || ''),
        } as MoodboardItem)).filter((tile: MoodboardItem) => Boolean(tile.id && tile.image));
        if (!cancelled && managed.length) {
          setMarketItems((current) => DISCOVERY_MARKETS.map((fallback) =>
            managed.find((item) => item.id === fallback.id && item.image)
            || current.find((item) => item.id === fallback.id && item.image)
            || fallback
          ));
        }
      })
      .catch((error) => { if (!cancelled) setMarketDataError((current) => current || (error instanceof Error ? error.message : 'Discovery tiles unavailable')); })

    return () => { cancelled = true; };
  }, []);
  const [networkProducts, setNetworkProducts] = useState<NetworkProduct[]>(MOCK_NETWORK_PRODUCTS);
  const [networkLoading, setNetworkLoading] = useState(false);
  const [networkError, setNetworkError] = useState('');
  const restorePositionRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (decorativeOnly) return;
    try {
      const saved = sessionStorage.getItem('simatu-discover-return');
      if (!saved) return;
      sessionStorage.removeItem('simatu-discover-return');
      const context = JSON.parse(saved) as { position?: { x: number; y: number } };
      if (context.position) restorePositionRef.current = context.position;
    } catch {
      sessionStorage.removeItem('simatu-discover-return');
    }
  }, []);

  const sourceItems = items ?? marketItems;
  const boardTilePool = useMemo(() => {
    const subcategoryTiles = marketItems.flatMap((market) =>
      (marketSubcategories[market.id] || []).filter((subcategory) => Boolean(subcategory.image)).map((subcategory) => ({
        id: market.id + '-' + subcategory.id,
        image: subcategory.image,
        imageJxl: subcategory.imageJxl,
        alt: subcategory.alt,
        category: market.category,
        title: subcategory.title,
      } as MoodboardItem))
    );
    return [...sourceItems, ...subcategoryTiles];
  }, [sourceItems, marketItems, marketSubcategories]);
  const allTiles = useMemo(() => {
    const byId = new Map<string, MoodboardItem>();
    const seenImages = new Set<string>();
    for (const item of boardTilePool) {
      const imageKey = item.image.trim();
      if (!item.image || byId.has(item.id) || !imageKey || seenImages.has(imageKey)) continue;
      byId.set(item.id, item);
      seenImages.add(imageKey);
    }
    const unique = Array.from(byId.values());
    const dayKey = new Date().toISOString().slice(0, 10);
    const score = (id: string) => { let hash = 2166136261; const input = dayKey + ':' + id; for (let index = 0; index < input.length; index++) hash = Math.imul(hash ^ input.charCodeAt(index), 16777619); return hash >>> 0; };
    const shuffled = unique.sort((a, b) => score(a.id) - score(b.id));
    if (!discoveryLayoutKeys?.length) return shuffled;
    const keyed = new Map<string, MoodboardItem>();
    const tileById = new Map(boardTilePool.map(tile => [tile.id, tile]));
    for (const market of marketItems) keyed.set(market.id === 'spaces' ? 'home-living' : market.id, market);
    for (const market of marketItems) for (const sub of marketSubcategories[market.id] || []) {
      const tileId = market.id + '-' + sub.id;
      keyed.set((market.id === 'spaces' ? 'home-living' : market.id) + '-' + sub.id, tileById.get(tileId) || ({ id: tileId, image: sub.image, imageJxl: sub.imageJxl, alt: sub.alt, category: market.category, title: sub.title } as MoodboardItem));
    }
    const validIds = new Set(unique.map(tile => tile.id));
    const mapped = discoveryLayoutKeys.map(key => key ? keyed.get(key) : undefined);
    const used = new Set(mapped.filter((tile): tile is MoodboardItem => Boolean(tile && validIds.has(tile.id))).map(tile => tile.id));
    const fallback = shuffled.filter(tile => !used.has(tile.id));
    const arranged = mapped.map(tile => tile && validIds.has(tile.id) ? tile : fallback.shift()).filter((tile): tile is MoodboardItem => Boolean(tile));
    return [...arranged, ...fallback];
  }, [boardTilePool, discoveryLayoutKeys, marketItems, marketSubcategories]);
  useEffect(() => {
    if (adminMode || decorativeOnly || items) return;
    let cancelled = false;
    fetch('/api/marketplace-discovery-layout', { headers: { Accept: 'application/json' } })
      .then(async response => { const data = await response.json(); if (!response.ok || !Array.isArray(data.layout)) throw new Error('Discovery layout unavailable'); if (!cancelled) setDiscoveryLayoutKeys(data.layout.map((key: unknown) => typeof key === 'string' ? key : null)); })
      .catch(() => { if (!cancelled) setDiscoveryLayoutKeys(null); });
    return () => { cancelled = true; };
  }, [adminMode, decorativeOnly, items]);
  const homepageTiles = useMemo(() => allTiles.slice(0, 64), [allTiles]);
  const tiles = useMemo(
    () => adminMode
      ? selectedCategory
        ? boardTilePool.filter((item) => item.category === selectedCategory && !marketItems.some((market) => market.id === item.id))
        : marketItems
      : selectedCategory
        ? allTiles.filter((item) => item.category === selectedCategory)
        : allTiles.slice(0, 64),
    [adminMode, allTiles, boardTilePool, marketItems, selectedCategory]
  );
  const selectedCategoryItem = selectedCategory ? marketItems.find((market) => market.category === selectedCategory) : undefined;
  const selectedCategorySubcategories = selectedCategoryItem ? (marketSubcategories[selectedCategoryItem.id]?.length ? marketSubcategories[selectedCategoryItem.id] : (DISCOVERY_SUBCATEGORIES[selectedCategoryItem.id] || [])) : [];
  useEffect(() => {
    if (adminMode || !selectedCategory || !selectedCategorySubcategories.length) return;
    setSelectedSubcategory((current) => selectedCategorySubcategories.some((subcategory) => subcategory.id === current) ? current : selectedCategorySubcategories[0].id);
  }, [adminMode, selectedCategory, selectedCategorySubcategories]);
  const recentCategories = useMemo(
    () => recentCategoryNames
      .map((name) => marketItems.find((market) => market.category === name))
      .filter((market): market is MoodboardItem => Boolean(market))
      .slice(0, 5),
    [recentCategoryNames, marketItems]
  );

  // Discovery currently runs on a deterministic mock catalogue until real inventory is seeded.
  useEffect(() => {
    setNetworkProducts(MOCK_NETWORK_PRODUCTS);
    setNetworkLoading(false);
    setNetworkError('');
  }, []);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const searchMatches = (value: string) => value.toLowerCase().includes(normalizedSearch);
  const startsWithSearch = (value: string) => value.toLowerCase().startsWith(normalizedSearch);
  const searchableStores = [...MOCK_STORES, ...KIDS_PRODUCT_STORE_DIRECTORY];
  const searchStores = normalizedSearch.length ? searchableStores.filter((store) => startsWithSearch(store.name)).slice(0, 4).map((store) => ({ key: store.id, name: store.name, href: store.href })) : [];
  const searchCategories = normalizedSearch.length ? Array.from(new Set(networkProducts.flatMap((product) => [product.category, product.subcategory || '']).filter(Boolean))).filter((category) => startsWithSearch(category)).slice(0, 6) : [];
  const matchingProducts = normalizedSearch.length ? networkProducts
    .filter((product) => searchMatches(product.name + ' ' + product.category + ' ' + (product.subcategory || '') + ' ' + (product.brand || '') + ' ' + product.storeName))
    .sort((a, b) => {
      const score = (product: NetworkProduct) => startsWithSearch(product.name) ? 0 : startsWithSearch(product.category) || startsWithSearch(product.subcategory || '') ? 1 : startsWithSearch(product.storeName) ? 2 : 3;
      return score(a) - score(b) || a.name.localeCompare(b.name);
    }).slice(0, 8) : [];
  const homepageBoardTilesFallback = adminMode ? tiles : selectedCategory ? [] : homepageTiles;
  const boardColumns = Math.max(1, Math.min(columns, homepageBoardTilesFallback.length));
  const boardRows = Math.ceil(homepageBoardTilesFallback.length / boardColumns);
  const boardWidth = boardColumns * tileWidth + (boardColumns - 1) * gap;
  const boardHeight = boardRows * tileHeight + (boardRows - 1) * gap;

  useEffect(() => {
    if (adminMode || decorativeOnly || !interactive || !viewportRef.current) return;
    const root = viewportRef.current;
    const seen = new Set<string>();
    const pending: Array<{category_slug:string;subcategory_slug:string;session_key:string}> = [];
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      if (flushTimer !== null) clearTimeout(flushTimer);
      flushTimer = null;
      if (pending.length) trackDiscoveryImpressions(pending.splice(0,50));
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const el = entry.target as HTMLElement;
        const categorySlug = el.dataset.discoveryCategory || '';
        const subcategorySlug = el.dataset.discoverySubcategory || '';
        const key = el.dataset.discoveryTileKey || '';
        if (!key || !categorySlug || seen.has(key)) continue;
        seen.add(key);
        pending.push({category_slug:categorySlug,subcategory_slug:subcategorySlug,session_key:getDiscoverySessionKey()});
        observer.unobserve(el);
      }
      if (pending.length >= 12) flush();
      else if (pending.length && flushTimer === null) flushTimer = setTimeout(flush,650);
    }, { root, threshold: [0.5] });
    root.querySelectorAll<HTMLElement>('.kinetic-moodboard__tile[data-discovery-category]').forEach(el => observer.observe(el));
    return () => {
      observer.disconnect();
      flush();
    };
  }, [adminMode, decorativeOnly, interactive, homepageBoardTilesFallback, viewport.width, viewport.height]);
  const applyPosition = useCallback((x: number, y: number) => {
    const minX = Math.min(0, viewport.width - boardWidth);
    const minY = Math.min(0, viewport.height - boardHeight);
    const boundedX = clamp(x, minX, 0);
    const boundedY = clamp(y, minY, 0);
    const overX = x > 0 ? x : x < minX ? minX - x : 0;
    const overY = y > 0 ? y : y < minY ? minY - y : 0;
    const stretchX = 1 + Math.min(0.12, (overX * 0.22) / Math.max(1, viewport.width));
    const stretchY = 1 + Math.min(0.12, (overY * 0.22) / Math.max(1, viewport.height));
    positionRef.current = { x, y };
    if (boardRef.current) {
      const originX = x > 0 ? 'left' : x < minX ? 'right' : 'center';
      const originY = y > 0 ? 'top' : y < minY ? 'bottom' : 'center';
      const nextOrigin = `${originX} ${originY}`;
      if (transformOriginRef.current !== nextOrigin) {
        boardRef.current.style.transformOrigin = nextOrigin;
        transformOriginRef.current = nextOrigin;
      }
      boardRef.current.style.transform = `translate3d(${boundedX}px,${boundedY}px,0) scale(${stretchX},${stretchY})`;
    }
  }, [boardWidth, boardHeight, viewport.width, viewport.height]);

  useEffect(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    applyPosition(0, 0);
  }, [selectedCategory, applyPosition]);

  useEffect(() => {
    const savedPosition = restorePositionRef.current;
    if (!savedPosition || !viewport.width || !viewport.height) return;
    restorePositionRef.current = null;
    applyPosition(savedPosition.x, savedPosition.y);
  }, [viewport.width, viewport.height, applyPosition]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = { width: entry.contentRect.width, height: entry.contentRect.height };
      setViewport((current) => current.width === next.width && current.height === next.height ? current : next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    boundsRef.current = {
      x: Math.min(0, viewport.width - boardWidth),
      y: Math.min(0, viewport.height - boardHeight),
    };
    applyPosition(positionRef.current.x, positionRef.current.y);
  }, [applyPosition, boardWidth, boardHeight, viewport.width, viewport.height]);

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    if (dragFrameRef.current !== null) cancelAnimationFrame(dragFrameRef.current);
    if (wheelFrameRef.current !== null) cancelAnimationFrame(wheelFrameRef.current);
  }, []);

  const stopMotion = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    if (wheelFrameRef.current !== null) cancelAnimationFrame(wheelFrameRef.current);
    wheelFrameRef.current = null;
    wheelTargetRef.current = null;
  };

  const settlePosition = () => {
    stopMotion();
    const step = () => {
      const current = positionRef.current;
      const targetX = clamp(current.x, boundsRef.current.x, 0);
      const targetY = clamp(current.y, boundsRef.current.y, 0);
      const displacementX = targetX - current.x;
      const displacementY = targetY - current.y;

      // Ease the overscrolled board back toward its exact boundary.
      // Snap only when both axes are within a sub-pixel tolerance.
      const nextX = current.x + displacementX * 0.24;
      const nextY = current.y + displacementY * 0.24;
      if (Math.abs(displacementX) <= 0.35 && Math.abs(displacementY) <= 0.35) {
        applyPosition(targetX, targetY);
        frameRef.current = null;
        return;
      }
      applyPosition(nextX, nextY);
      frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
  };

  const startMomentum = (vx: number, vy: number) => {
    if (!enableMomentum) {
      settlePosition();
      return;
    }
    let velocityX = vx;
    let velocityY = vy;
    const step = () => {
      velocityX *= 0.94;
      velocityY *= 0.94;
      const current = positionRef.current;
      const nextX = current.x + velocityX;
      const nextY = current.y + velocityY;
      applyPosition(nextX, nextY);
      const hitHorizontalEdge = nextX > 0 || nextX < boundsRef.current.x;
      const hitVerticalEdge = nextY > 0 || nextY < boundsRef.current.y;
      if (hitHorizontalEdge || hitVerticalEdge) {
        settlePosition();
      } else if (Math.abs(velocityX) > 0.25 || Math.abs(velocityY) > 0.25) {
        frameRef.current = requestAnimationFrame(step);
      } else {
        frameRef.current = null;
      }
    };
    stopMotion();
    frameRef.current = requestAnimationFrame(step);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopMotion();
    if (dragFrameRef.current !== null) cancelAnimationFrame(dragFrameRef.current);
    dragFrameRef.current = null;
    pendingDragPositionRef.current = null;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { active: true, startX: event.clientX, startY: event.clientY, originX: positionRef.current.x, originY: positionRef.current.y, lastX: event.clientX, lastY: event.clientY, lastTime: performance.now(), velocityX: 0, velocityY: 0, moved: false, overscrolled: false, headerDirection: 0 };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    if (Math.abs(dy) > 14) {
      const direction = dy > 0 ? 1 : -1;
      if (direction !== drag.headerDirection) {
        drag.headerDirection = direction;
        setHeaderVisible(direction > 0);
      }
    }
    const now = performance.now();
    const elapsed = Math.max(1, now - drag.lastTime);
    drag.velocityX = (event.clientX - drag.lastX) / elapsed * 16;
    drag.velocityY = (event.clientY - drag.lastY) / elapsed * 16;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;
    const nextX = drag.originX + dx;
    const nextY = drag.originY + dy;
    drag.overscrolled = drag.overscrolled || nextX > 0 || nextX < boundsRef.current.x || nextY > 0 || nextY < boundsRef.current.y;
    pendingDragPositionRef.current = { x: nextX, y: nextY };
    if (dragFrameRef.current === null) {
      dragFrameRef.current = requestAnimationFrame(() => {
        dragFrameRef.current = null;
        const pending = pendingDragPositionRef.current;
        pendingDragPositionRef.current = null;
        if (pending && dragRef.current.active) applyPosition(pending.x, pending.y);
      });
    }
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    drag.active = false;
    if (dragFrameRef.current !== null) cancelAnimationFrame(dragFrameRef.current);
    dragFrameRef.current = null;
    const pending = pendingDragPositionRef.current;
    pendingDragPositionRef.current = null;
    if (pending) applyPosition(pending.x, pending.y);
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const isOverscrolled = drag.overscrolled || positionRef.current.x > 0 || positionRef.current.x < boundsRef.current.x || positionRef.current.y > 0 || positionRef.current.y < boundsRef.current.y;
    // Once this gesture has stretched an edge, release only restores the resting position.
    // Do not hand the release velocity to momentum after the spring.
    if (isOverscrolled) settlePosition();
    else if (drag.moved) startMomentum(drag.velocityX, drag.velocityY);
  };

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!enableWheel || !interactive) return;
    event.preventDefault();
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.height : 1;
    const deltaX = (event.deltaX + (event.shiftKey ? event.deltaY : 0)) * unit;
    const deltaY = (event.shiftKey ? 0 : event.deltaY) * unit;
    const base = wheelTargetRef.current || positionRef.current;
    wheelTargetRef.current = {
      x: clamp(base.x - deltaX, boundsRef.current.x, 0),
      y: clamp(base.y - deltaY, boundsRef.current.y, 0),
    };
    if (wheelFrameRef.current !== null) return;
    const step = () => {
      const target = wheelTargetRef.current;
      if (!target) {
        wheelFrameRef.current = null;
        return;
      }
      const current = positionRef.current;
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      if (Math.abs(dx) < 0.45 && Math.abs(dy) < 0.45) {
        applyPosition(target.x, target.y);
        wheelTargetRef.current = null;
        wheelFrameRef.current = null;
        return;
      }
      applyPosition(current.x + dx * 0.32, current.y + dy * 0.32);
      wheelFrameRef.current = requestAnimationFrame(step);
    };
    wheelFrameRef.current = requestAnimationFrame(step);
  };

  if (marketDataError && !adminMode && !items && marketItems.length === 0) {
    return (
      <section className={`kinetic-moodboard kinetic-moodboard--error ${className}`} style={style} role="status" aria-label="Marketplace discovery unavailable">
        <p>Marketplace discovery is temporarily unavailable. Please try again shortly.</p>
      </section>
    );
  }

  return (
    <section className={`kinetic-moodboard ${decorativeOnly ? 'is-decorative ' : ''}${selectedCategory ? 'has-category-selection ' : ''}${className}${colorReveal ? ' is-color-revealing' : ''}${interactive ? ' is-interactive' : ''}`} style={style} aria-label="Explore the moodboard">
      <style>{`
        .kinetic-moodboard.is-decorative .kinetic-moodboard__tile{opacity:1;transform:none;cursor:default}.kinetic-moodboard.is-decorative .kinetic-moodboard__tile img{filter:grayscale(1)}.kinetic-moodboard.is-decorative .kinetic-moodboard__label,.kinetic-moodboard.is-decorative .kinetic-moodboard__search-header,.kinetic-moodboard.is-decorative .kinetic-moodboard__join-network,.kinetic-moodboard.is-decorative .kinetic-moodboard__search-results{display:none!important}.kinetic-moodboard.is-decorative .kinetic-moodboard__viewport{pointer-events:none;cursor:default}
        .kinetic-moodboard{position:relative;display:block;width:100%;height:100%;min-height:0;margin:0;padding:0;box-sizing:border-box;overflow:hidden;background:transparent;color:var(--hp-color-text);isolation:isolate}.kinetic-moodboard:before{content:"";position:absolute;top:0;left:0;right:0;z-index:8;pointer-events:none;height:clamp(160px,28vh,320px);background:linear-gradient(180,rgba(0,0,0,.82) 0%,rgba(0,0,0,.48) 42%,rgba(0,0,0,0) 100%)}
        .kinetic-moodboard.has-category-selection:before{background:none}
        .kinetic-moodboard__reveal-sentinel{position:absolute;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;transition:opacity 1.25s ease}.kinetic-moodboard.is-color-revealing .kinetic-moodboard__reveal-sentinel{opacity:.01}\n        .kinetic-moodboard__viewport{position:absolute;inset:0;overflow:hidden;cursor:grab;touch-action:none;user-select:none}
        .kinetic-moodboard__viewport.is-dragging{cursor:grabbing}.kinetic-moodboard__viewport.has-selected-category{height:45vh;height:45dvh;inset:0 0 auto;overflow:hidden;transition:height .5s cubic-bezier(.22,.61,.36,1)}.kinetic-moodboard.is-header-collapsed .kinetic-moodboard__viewport.has-selected-category{height:20vh;height:20dvh}.kinetic-moodboard__viewport.has-selected-category:after{content:"";position:absolute;z-index:3;left:0;right:0;bottom:0;height:38%;pointer-events:none;background:linear-gradient(to top,var(--hp-color-background) 0%,color-mix(in srgb,var(--hp-color-background) 78%,transparent) 34%,transparent 100%)}.kinetic-moodboard__category-background{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;overflow:hidden}.kinetic-moodboard__category-background img{display:block;width:100%;height:100%;object-fit:cover;filter:none;opacity:1}.kinetic-moodboard__category-heading-row{position:absolute;z-index:7;left:clamp(20px,4vw,56px);right:clamp(20px,4vw,56px);bottom:clamp(22px,4vh,42px);display:flex;align-items:center;justify-content:space-between;gap:var(--hp-size-16);width:auto;box-sizing:border-box}.kinetic-moodboard__category-actions{position:relative;z-index:1;right:auto;bottom:auto;display:flex;flex:0 0 auto;align-items:center;gap:var(--hp-size-8)}.kinetic-moodboard__category-action{width:var(--hp-size-48);height:var(--hp-size-48);display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--hp-color-border-strong);border-radius:50%;background:transparent;color:var(--hp-color-text);backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:none;cursor:pointer;transition:background .24s ease,color .24s ease,border-color .24s ease,transform .24s ease}.kinetic-moodboard__category-action:hover{background:#fff;border-color:#fff;color:#292929;transform:none}.kinetic-moodboard__category-action:active{transform:scale(.96)}.kinetic-moodboard__category-action:focus-visible{outline:2px solid rgba(255,255,255,.9);outline-offset:3px}.kinetic-moodboard__category-action svg{width:21px;height:21px;stroke:currentColor;stroke-width:1.8;fill:none;stroke-linecap:round;stroke-linejoin:round}@media(max-width:640px){.kinetic-moodboard__category-heading-row{left:var(--hp-size-16);right:var(--hp-size-16);bottom:max(var(--hp-size-14),env(safe-area-inset-bottom));gap:var(--hp-size-10)}.kinetic-moodboard__category-action{width:var(--hp-size-44);height:var(--hp-size-44)}}.kinetic-moodboard__category-title{position:relative;z-index:1;left:auto;bottom:auto;flex:1 1 auto;min-width:0;margin:0;padding:0;max-width:min(88%,900px);color:#fff;font:var(--hp-font-weight-semibold) clamp(24px,4vw,48px)/1.08 var(--hp-font-family);letter-spacing:-.025em;pointer-events:none}.kinetic-moodboard__viewport.has-selected-category .kinetic-moodboard__board{display:none}.kinetic-moodboard__viewport.has-selected-category .kinetic-moodboard__tile{background:transparent}.kinetic-moodboard__viewport.has-selected-category .kinetic-moodboard__tile img{opacity:.78;filter:none}.kinetic-moodboard__subcategory-panel{position:absolute;z-index:6;top:45vh;top:45dvh;right:0;bottom:0;left:0;display:flex;flex-direction:column;gap:var(--hp-size-18);min-height:0;padding:var(--hp-size-22) 0 0;box-sizing:border-box;overflow:hidden;background:var(--hp-color-background);color:var(--hp-color-text);transition:top .5s cubic-bezier(.22,.61,.36,1)}.kinetic-moodboard.is-header-collapsed .kinetic-moodboard__subcategory-panel{top:20vh;top:20dvh}.kinetic-moodboard__subcategory-track,.kinetic-moodboard__subcategory-content{transform:none;transition:none;will-change:auto}.kinetic-moodboard__subcategory-track{display:flex;flex:0 0 auto;align-items:center;gap:var(--hp-size-10);width:100%;padding:0 var(--hp-size-20) var(--hp-size-8);box-sizing:border-box;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y}.kinetic-moodboard__subcategory-track::-webkit-scrollbar{display:none}.kinetic-moodboard__subcategory-chip{flex:0 0 auto;min-height:var(--hp-size-42);padding:0 var(--hp-size-18);border:1px solid var(--hp-color-border-strong);border-radius:var(--hp-radius-pill);background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1 var(--hp-font-family);white-space:nowrap;cursor:pointer;transform:scaleX(1);transform-origin:center;will-change:transform;transition:transform .24s cubic-bezier(.2,.7,.2,1)}.kinetic-moodboard__subcategory-chip[aria-pressed=true]{background:var(--hp-color-text);border-color:var(--hp-color-text);color:var(--hp-color-background)}.kinetic-moodboard__subcategory-chip:focus-visible{outline:2px solid var(--hp-color-border-strong);outline-offset:3px}.kinetic-moodboard__subcategory-content{flex:1;min-height:0;padding:0 0 0 var(--hp-size-20);overflow:auto}.kinetic-moodboard__subcategory-empty{margin:0;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.5 var(--hp-font-family)}.kinetic-moodboard__subcategory-section{width:100%;min-width:0;margin-bottom:var(--hp-size-32)}.kinetic-moodboard__section-heading{display:flex;align-items:center;justify-content:space-between;gap:var(--hp-size-16);margin:0 0 var(--hp-size-18);padding-right:var(--hp-size-20);box-sizing:border-box}.kinetic-moodboard__section-heading.is-sticky{position:sticky;top:0;z-index:5;padding-top:var(--hp-size-8);padding-bottom:var(--hp-size-8);background:var(--hp-color-background)}.kinetic-moodboard__section-heading h2{margin:0;color:var(--hp-color-text);font:var(--hp-font-weight-semibold) var(--hp-font-size-lg)/1.2 var(--hp-font-family)}.kinetic-moodboard__section-view-all{flex:0 0 auto;padding:0;border:0;background:transparent;color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1.2 var(--hp-font-family);cursor:pointer;opacity:.82;transition:opacity .2s ease}.kinetic-moodboard__section-view-all:hover{opacity:1}.kinetic-moodboard__product-track{display:flex;align-items:flex-start;gap:var(--hp-size-16);width:100%;overflow-x:auto;overflow-y:hidden;padding:0 0 var(--hp-size-10);overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y}.kinetic-moodboard__product-track::-webkit-scrollbar{display:none}.kinetic-moodboard__product-track.is-expanded{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));overflow:visible}.kinetic-moodboard__product-card{flex:0 0 clamp(150px,22vw,220px);min-width:0;color:var(--hp-color-text)}.kinetic-moodboard__store-track{display:flex;align-items:stretch;gap:var(--hp-size-16);width:100%;overflow-x:auto;overflow-y:hidden;padding:0 0 var(--hp-size-10);overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y}.kinetic-moodboard__store-track::-webkit-scrollbar{display:none}.kinetic-moodboard__featured-store-card{flex:0 0 clamp(220px,28vw,280px);display:flex;flex-direction:column;align-items:stretch;justify-content:space-between;gap:var(--hp-size-24);min-width:0;min-height:232px;padding:var(--hp-size-24);box-sizing:border-box;border:1px solid var(--hp-color-border-strong);border-radius:${borderRadius}px;overflow:hidden;background:var(--hp-color-surface);color:var(--hp-color-text);text-decoration:none;transition:border-color .2s ease,transform .2s ease}.kinetic-moodboard__featured-store-card-title{display:flex;align-items:flex-start;flex:1;min-height:112px;margin:calc(-1 * var(--hp-size-24)) calc(-1 * var(--hp-size-24)) 0;padding:var(--hp-size-24);box-sizing:border-box;border-radius:${borderRadius}px ${borderRadius}px 0 0;background:var(--hp-color-surface-raised, var(--hp-color-surface));color:var(--hp-color-text)}.kinetic-moodboard__featured-store-card h3{margin:0;text-align:left;color:inherit;font:var(--hp-font-weight-semibold) var(--hp-font-size-lg)/1.2 var(--hp-font-family)}.kinetic-moodboard__featured-store-card-bottom{display:flex;flex-direction:column;align-items:flex-start;gap:var(--hp-size-14)}.kinetic-moodboard__featured-store-card p{margin:0;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-xs)/1.35 var(--hp-font-family)}.kinetic-moodboard__featured-store-visit{display:inline-block;padding:0;border:0;background:transparent;color:#fff;font:var(--hp-font-weight-bold) var(--hp-font-size-sm)/1.2 var(--hp-font-family)}.kinetic-moodboard__product-image{position:relative;width:100%;aspect-ratio:3/4;overflow:hidden;border-radius:${borderRadius}px;background:var(--hp-color-surface)}.kinetic-moodboard__product-image img{display:block;width:100%;height:100%;object-fit:cover}.kinetic-moodboard__product-image-fallback{width:100%;height:100%;background:var(--hp-color-surface)}.kinetic-moodboard__product-card h3{margin:var(--hp-size-10) 0 0;padding:0;font:var(--hp-font-weight-medium) var(--hp-font-size-xs)/1.35 var(--hp-font-family)}.kinetic-moodboard__product-card p{margin:0;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.35 var(--hp-font-family)}@media(max-width:640px){.kinetic-moodboard__subcategory-section{margin-bottom:var(--hp-size-28)}.kinetic-moodboard__section-heading{margin-bottom:var(--hp-size-14);padding-right:var(--hp-size-16)}.kinetic-moodboard__product-track{gap:var(--hp-size-12)}.kinetic-moodboard__product-card{flex-basis:clamp(138px,42vw,190px)}.kinetic-moodboard__store-track{gap:var(--hp-size-12)}.kinetic-moodboard__featured-store-card{flex-basis:min(78vw,270px);min-height:220px;padding:var(--hp-size-20)}.kinetic-moodboard__featured-store-card-title{min-height:104px;margin:calc(-1 * var(--hp-size-20)) calc(-1 * var(--hp-size-20)) 0;padding:var(--hp-size-20)}}@media(max-width:640px){.kinetic-moodboard__subcategory-panel{gap:var(--hp-size-14);padding-top:var(--hp-size-16)}.kinetic-moodboard__subcategory-track{padding-right:var(--hp-size-16);padding-left:var(--hp-size-16)}.kinetic-moodboard__subcategory-content{padding-right:0;padding-left:var(--hp-size-16)}}

        .kinetic-moodboard__view-all-page{position:absolute;z-index:20;inset:0;display:flex;flex-direction:column;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:clamp(16px,3vw,32px);padding-bottom:max(28px,env(safe-area-inset-bottom));box-sizing:border-box;background:var(--hp-color-background);color:var(--hp-color-text);scrollbar-width:none;-webkit-overflow-scrolling:touch}
        .kinetic-moodboard__view-all-page::-webkit-scrollbar{display:none}
        .kinetic-moodboard__view-all-header{position:sticky;top:calc(-1 * clamp(16px,3vw,32px));z-index:6;display:flex;align-items:center;gap:14px;margin:calc(-1 * clamp(16px,3vw,32px)) calc(-1 * clamp(16px,3vw,32px)) 28px;padding:clamp(16px,3vw,32px);background:var(--hp-color-background)}
        .kinetic-moodboard__view-all-header p{margin:0 0 4px;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-xs)/1.3 var(--hp-font-family)}
        .kinetic-moodboard__view-all-header h1{margin:0;color:var(--hp-color-text);font:var(--hp-font-weight-semibold) clamp(22px,3vw,34px)/1.15 var(--hp-font-family)}
        .kinetic-moodboard__view-all-back{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border:1px solid var(--hp-color-border-strong);border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}
        .kinetic-moodboard__view-all-back svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
        .kinetic-moodboard__view-all-sections{display:flex;flex-direction:column;gap:32px;width:100%;max-width:1440px;margin:0 auto}
        .kinetic-moodboard__view-all-section{scroll-margin-top:100px;min-width:0}
        .kinetic-moodboard__view-all-section h2{margin:0 0 18px;color:var(--hp-color-text);font:var(--hp-font-weight-semibold) var(--hp-font-size-lg)/1.2 var(--hp-font-family)}
        .kinetic-moodboard__view-all-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px 16px}
        .kinetic-moodboard__view-all-grid .kinetic-moodboard__product-card{width:100%;min-width:0;flex:none}
        .kinetic-moodboard__view-all-directory{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:14px}
        @media(max-width:900px){.kinetic-moodboard__view-all-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 14px}}
        @media(max-width:640px){.kinetic-moodboard__view-all-page{padding:16px;padding-bottom:max(24px,env(safe-area-inset-bottom))}.kinetic-moodboard__view-all-header{top:-16px;margin:-16px -16px 22px;padding:16px}.kinetic-moodboard__view-all-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 12px}.kinetic-moodboard__view-all-section h2{margin-bottom:14px}}
        .kinetic-moodboard__join-network{position:absolute;z-index:12;right:clamp(var(--hp-size-18),4vw,var(--hp-size-48));bottom:max(clamp(var(--hp-size-20),4vh,var(--hp-size-42)),env(safe-area-inset-bottom));display:inline-flex;align-items:center;justify-content:center;gap:var(--hp-size-12);min-height:var(--hp-size-52);padding:0 clamp(var(--hp-size-20),3vw,var(--hp-size-32));border:0;border-radius:var(--hp-radius-pill);background:rgba(255,255,255,.15);color:#fff;font:var(--hp-font-weight-semibold) var(--hp-font-size-xs)/var(--hp-line-height-normal) var(--hp-font-family);letter-spacing:.16em;text-transform:uppercase;white-space:nowrap;backdrop-filter:blur(26px) saturate(185%);-webkit-backdrop-filter:blur(26px) saturate(185%);box-shadow:0 var(--hp-size-12) var(--hp-size-36) rgba(0,0,0,.16),inset 0 1px 0 rgba(255,255,255,.18),inset 0 -1px 0 rgba(255,255,255,.06);cursor:pointer;transition:background .24s ease,transform .24s ease,box-shadow .24s ease}
         .kinetic-moodboard.is-color-revealing .kinetic-moodboard__join-network{animation:discover-control-in .72s cubic-bezier(.2,.65,.25,1) both;opacity:1}\n        @keyframes discover-control-in{from{transform:translate3d(0,var(--hp-size-12),0)}to{transform:translate3d(0,0,0)}}\n        @keyframes discover-tile-in{from{opacity:0;transform:translate3d(0,-16px,0)}to{opacity:1;transform:translate3d(0,0,0)}}\n        .kinetic-moodboard__join-network:hover{background:rgba(255,255,255,.2);box-shadow:0 var(--hp-size-14) var(--hp-size-40) rgba(0,0,0,.2),inset 0 1px 0 rgba(255,255,255,.24),inset 0 -1px 0 rgba(255,255,255,.08);transform:translateY(-2px)}
        .kinetic-moodboard__join-network:active{transform:scale(.97)}
        .kinetic-moodboard__join-network:focus-visible{outline:2px solid rgba(255,255,255,.85);outline-offset:4px}
        .kinetic-moodboard__join-network span{font-size:var(--hp-font-size-base);letter-spacing:normal}
        @media(max-width:640px){.kinetic-moodboard__join-network{right:max(var(--hp-size-16),env(safe-area-inset-right));bottom:max(var(--hp-size-18),env(safe-area-inset-bottom));min-height:var(--hp-size-48);padding:0 var(--hp-size-20);font-size:var(--hp-font-size-xs)}}

        .kinetic-moodboard__board{position:absolute;top:0;left:0;display:grid;width:${boardWidth}px;height:${boardHeight}px;grid-template-columns:repeat(${boardColumns},${tileWidth}px);grid-template-rows:repeat(${boardRows},${tileHeight}px);gap:${gap}px;padding:0;box-sizing:border-box;will-change:transform;background:transparent}
        
        .kinetic-moodboard__tile{position:relative;display:block;width:${tileWidth}px;height:${tileHeight}px;padding:0;overflow:hidden;border:0;border-radius:${borderRadius}px;background:rgba(128,128,128,.08);color:inherit;text-align:left;cursor:pointer;opacity:1;transform:none;animation:none!important}
        .kinetic-moodboard__tile:nth-child(-n-${boardColumns}){border-top-left-radius:0;border-top-right-radius:0}
        .kinetic-moodboard__tile:nth-child(${boardColumns}n+1){border-top-left-radius:0;border-bottom-left-radius:0}
        .kinetic-moodboard__tile:nth-child(${boardColumns}n){border-top-right-radius:0;border-bottom-right-radius:0}
        .kinetic-moodboard__tile:nth-child(n+${Math.max(1,(boardRows-1)*boardColumns+1)}){border-bottom-left-radius:0;border-bottom-right-radius:0}
        .kinetic-moodboard__tile img{display:block;width:100%;height:100%;object-fit:cover;filter:grayscale(1);transition:filter 1s ease,transform .34s ease}.kinetic-moodboard.is-color-revealing .kinetic-moodboard__tile img{filter:grayscale(0)}
         .kinetic-moodboard__tile:hover img{transform:scale(1.055);filter:brightness(.82)}
         .kinetic-moodboard__search-header{position:absolute;z-index:10;top:0;left:0;right:0;display:flex;justify-content:center;padding:var(--hp-size-18) var(--hp-size-20);transform:translate3d(0,-125%,0);opacity:1;pointer-events:none;transition:transform .72s cubic-bezier(.2,.65,.25,1)}.kinetic-moodboard__search-row{width:min(var(--hp-size-700),calc(100vw - var(--hp-size-40)));display:flex;align-items:center;gap:var(--hp-size-10)}.kinetic-moodboard__search-back{width:var(--hp-size-62);height:var(--hp-size-62);flex:0 0 var(--hp-size-62);display:flex;align-items:center;justify-content:center;border:0;border-radius:50%;background:rgba(128,128,128,.35);color:#fff;backdrop-filter:blur(26px) saturate(185%);-webkit-backdrop-filter:blur(26px) saturate(185%);box-shadow:0 var(--hp-size-12) var(--hp-size-36) rgba(0,0,0,.16),inset 0 1px 0 rgba(255,255,255,.18),inset 0 -1px 0 rgba(255,255,255,.06);cursor:pointer;transition:background .24s ease,transform .24s,box-shadow .24s}.kinetic-moodboard__search-back:hover{background:rgba(150,150,150,.42);color:#fff;box-shadow:0 var(--hp-size-14) var(--hp-size-40) rgba(0,0,0,.2),inset 0 1px 0 rgba(255,255,255,.24),inset 0 -1px 0 rgba(255,255,255,.08);transform:translateY(-2px)}.kinetic-moodboard__search-back:active{transform:scale(.96)}.kinetic-moodboard__search-back:focus-visible{outline:var(--hp-size-xs) solid var(--hp-color-border-strong);outline-offset:var(--hp-size-xs)}.kinetic-moodboard__search-back svg{width:var(--hp-size-18);height:var(--hp-size-18);color:#fff}
         .kinetic-moodboard.is-color-revealing .kinetic-moodboard__search-header{transform:translate3d(0,0,0);transition-delay:0s}.kinetic-moodboard.is-interactive .kinetic-moodboard__search-header{pointer-events:auto}
        .kinetic-moodboard__search-row.menu-expanded .kinetic-moodboard__search-shell{height:var(--hp-size-200);align-items:flex-start;padding-top:var(--hp-size-18);transition:height .3s ease,padding .3s ease}.kinetic-moodboard__search-row.menu-expanded .kinetic-moodboard__search-input{align-self:flex-start}.kinetic-moodboard__search-row.menu-expanded .kinetic-moodboard__menu-button{height:var(--hp-size-200);align-self:stretch;transition:height .3s ease}
        .kinetic-moodboard__search-shell{width:auto;min-width:0;flex:1;height:var(--hp-size-62);display:flex;align-items:center;gap:var(--hp-size-12);padding:0 var(--hp-size-18);border:0;border-radius:var(--hp-radius-pill);background:rgba(128,128,128,.35);backdrop-filter:blur(26px) saturate(185%);-webkit-backdrop-filter:blur(26px) saturate(185%);box-shadow:0 var(--hp-size-12) var(--hp-size-36) rgba(0,0,0,.16),inset 0 1px 0 rgba(255,255,255,.18),inset 0 -1px 0 rgba(255,255,255,.06);color:#fff}
        .kinetic-moodboard__search-input{-webkit-appearance:none;appearance:none;width:100%;min-width:0;margin:0;padding:0;border:0;border-radius:0;outline:none;box-shadow:none;background:transparent!important;color:#fff;font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/var(--hp-line-height-normal) var(--hp-font-family);letter-spacing:.02em;caret-color:var(--hp-color-text-subtle)}
        .kinetic-moodboard__search-input:focus,.kinetic-moodboard__search-input:focus-visible{outline:none!important;border:0!important;box-shadow:none!important;background:transparent!important}
        .kinetic-moodboard__search-input::-webkit-search-decoration,.kinetic-moodboard__search-input::-webkit-search-cancel-button,.kinetic-moodboard__search-input::-webkit-search-results-button,.kinetic-moodboard__search-input::-webkit-search-results-decoration{display:none;-webkit-appearance:none}
        .kinetic-moodboard__search-input:-webkit-autofill,.kinetic-moodboard__search-input:-webkit-autofill:hover,.kinetic-moodboard__search-input:-webkit-autofill:focus{-webkit-text-fill-color:var(--hp-color-text);transition:background-color 9999s ease-out 0s;box-shadow:0 0 0 var(--hp-size-1000) transparent inset}
        .kinetic-moodboard__search-input::placeholder{color:#fff;opacity:.72}
        @media(max-width:640px){.kinetic-moodboard__search-header{padding:var(--hp-size-12)}.kinetic-moodboard__search-row{width:100%;gap:var(--hp-size-8)}.kinetic-moodboard__search-back{width:var(--hp-size-55);height:var(--hp-size-55);flex-basis:var(--hp-size-55)}.kinetic-moodboard__search-shell{height:var(--hp-size-44);padding:0 var(--hp-size-14)}}
        .kinetic-moodboard__tile:after{content:"";position:absolute;z-index:1;inset:38% 0 0;pointer-events:none;background:linear-gradient(to bottom,rgba(0,0,0,0) 0%,rgba(0,0,0,.16) 24%,rgba(0,0,0,.48) 60%,rgba(0,0,0,.76) 100%)}
        .kinetic-moodboard__label{position:absolute;z-index:2;left:var(--hp-size-16);right:var(--hp-size-12);bottom:var(--hp-size-15);display:grid;gap:var(--hp-size-md);pointer-events:none;opacity:0;visibility:hidden;transition:opacity .45s ease,visibility .45s}.kinetic-moodboard.is-color-revealing .kinetic-moodboard__label{opacity:1;visibility:visible}
        .kinetic-moodboard__category{font:var(--hp-font-weight-semibold) var(--hp-font-size-xs)/var(--hp-line-height-normal) var(--hp-font-family);letter-spacing:.18em;text-transform:uppercase;opacity:.75}
        .kinetic-moodboard__title{font:var(--hp-font-weight-medium) var(--hp-font-size-base)/var(--hp-line-height-normal) var(--hp-font-family);letter-spacing:.01em}
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        .kinetic-moodboard__dialog-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-end;justify-content:center;padding:0;overflow:hidden;box-sizing:border-box;background:transparent;backdrop-filter:blur(0);animation:discover-overlay-in .42s cubic-bezier(.32,.72,0,1) forwards}.kinetic-moodboard__dialog-backdrop.is-closing{animation:discover-overlay-out .48s cubic-bezier(.32,.72,0,1) forwards}
        .kinetic-moodboard__dialog{width:100%;max-height:min(90vh,var(--hp-size-950));max-height:min(90dvh,var(--hp-size-950));min-height:0;margin:0;box-sizing:border-box;overscroll-behavior:contain;overflow-x:hidden;overflow-y:auto;border:var(--hp-border-width) solid var(--hp-color-border);border-bottom:0;border-radius:var(--hp-size-22) var(--hp-size-22) 0 0;background:var(--hp-color-surface);color:var(--hp-color-text);padding:0 var(--hp-size-25) calc(var(--hp-size-25) + env(safe-area-inset-bottom));opacity:1;transform:translateY(100%);animation:discover-sheet-in .48s cubic-bezier(.32,.72,0,1) forwards}.kinetic-moodboard__dialog-backdrop.is-closing .kinetic-moodboard__dialog{animation:discover-sheet-out .48s cubic-bezier(.32,.72,0,1) forwards}
        .kinetic-moodboard__dialog-heading{position:sticky;top:0;z-index:5;display:flex;flex-direction:column;align-items:stretch;gap:0;margin:0 -26px 0;padding:var(--hp-size-18) var(--hp-size-25);background:var(--hp-color-background)}.kinetic-moodboard__dialog-title-row{display:flex;align-items:center;justify-content:space-between;gap:var(--hp-size-12);min-width:0}.kinetic-moodboard__dialog-title-row>div{min-width:0;flex:1}
        .kinetic-moodboard__dialog-title{font:var(--hp-font-weight-medium) var(--hp-font-size-display)/var(--hp-line-height-normal) var(--hp-font-family)}
        .kinetic-moodboard__dialog-intro{font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.5 var(--hp-font-family);color:var(--hp-color-text-muted);margin:var(--hp-size-12) 0 var(--hp-size-22)}
        .kinetic-moodboard__store-list{margin-top:var(--hp-size-18)}.kinetic-moodboard__store-card{display:flex;flex-direction:column;align-items:stretch;gap:var(--hp-border-width);padding:var(--hp-size-16) 0;border-bottom:var(--hp-border-width) solid var(--hp-color-border-light);color:var(--hp-color-text);text-decoration:none;opacity:0;transform:translateY(var(--hp-size-12));animation:discover-store-item-in .42s cubic-bezier(.2,.65,.25,1) forwards}.kinetic-moodboard__store-card:last-of-type{border-bottom:0}
        .kinetic-moodboard__store-topline{display:flex;align-items:center;justify-content:space-between;gap:var(--hp-size-12)}
        .kinetic-moodboard__store-link-row{display:block;margin-top:var(--hp-size-md)}
        .kinetic-moodboard__store-name{font:var(--hp-font-weight-medium) var(--hp-font-size-base)/var(--hp-line-height-normal) var(--hp-font-family);color:#fff}
        .kinetic-moodboard__store-description{font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.5 var(--hp-font-family);color:var(--hp-color-text-muted);margin:0;min-width:0;max-width:var(--hp-size-520);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}
        .kinetic-moodboard__store-open{flex:0 0 auto;font:var(--hp-font-weight-medium) var(--hp-font-size-xs)/var(--hp-line-height-normal) var(--hp-font-family);color:#fff;white-space:nowrap}
        @keyframes discover-overlay-in{to{background:var(--hp-color-overlay);backdrop-filter:blur(var(--hp-size-10))}}
        @keyframes discover-overlay-out{0%{background:var(--hp-color-overlay);backdrop-filter:blur(var(--hp-size-10))}100%{background:transparent;backdrop-filter:blur(0)}}
        @keyframes discover-dialog-in{to{opacity:1;transform:translateY(0) scale(1)}}\n        @keyframes discover-sheet-in{from{transform:translateY(100%)}to{transform:translateY(0)}}
        @keyframes discover-dialog-out{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(var(--hp-size-18)) scale(.985)}}\n        @keyframes discover-sheet-out{from{transform:translateY(0)}to{transform:translateY(100%)}}\n        @keyframes discover-store-item-in{from{opacity:0;transform:translateY(var(--hp-size-12))}to{opacity:1;transform:translateY(0)}}\n        \n        @media(prefers-reduced-motion:reduce){.kinetic-moodboard__join-network{animation-duration:.01ms!important;animation-delay:0s!important}.kinetic-moodboard__board,.kinetic-moodboard__tile,.kinetic-moodboard__tile img,.kinetic-moodboard__label,.kinetic-moodboard__search-header{transition-duration:.01ms!important;transition-delay:0s!important;animation-duration:.01ms!important;animation-delay:0s!important}.kinetic-moodboard__dialog-backdrop,.kinetic-moodboard__dialog-backdrop.is-closing,.kinetic-moodboard__dialog,.kinetic-moodboard__dialog-backdrop.is-closing .kinetic-moodboard__dialog,.kinetic-moodboard__store-card{animation-duration:.01ms!important;animation-iteration-count:1!important}}
        .kinetic-moodboard__dialog-close{border:0;border-radius:50%;width:var(--hp-size-36);height:var(--hp-size-36);background:transparent;color:var(--hp-color-text);font-size:var(--hp-size-22);cursor:pointer}
        .kinetic-moodboard__store-sub{color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/var(--hp-line-height-normal) var(--hp-font-family);margin-top:var(--hp-size-md)}
        @media(max-width:640px){.kinetic-moodboard__search-header{padding:var(--hp-size-12)}.kinetic-moodboard__search-shell{height:var(--hp-size-55);width:calc(100vw - var(--hp-size-24))}.kinetic-moodboard__search-results{top:var(--hp-size-80)}.kinetic-moodboard__dialog-backdrop{padding:0;padding-top:max(0px,env(safe-area-inset-top))}.kinetic-moodboard__dialog{width:100%;max-height:min(92vh,900px);max-height:min(92dvh,var(--hp-size-950));padding:0 var(--hp-size-18) calc(var(--hp-size-18) + env(safe-area-inset-bottom));border-radius:var(--hp-size-22) var(--hp-size-22) 0 0;overflow-y:auto;overscroll-behavior:contain}.kinetic-moodboard__dialog-heading{top:0;margin:0 -var(--hp-size-18);padding:var(--hp-size-18)}}
        /* Fixed category layout: keep the first container at 20dvh; the subcategory panel occupies all remaining space. */
        .kinetic-moodboard.has-category-selection{display:flex;flex-direction:column}
        .kinetic-moodboard.has-category-selection .kinetic-moodboard__viewport.has-selected-category{position:relative;inset:auto;flex:0 0 30dvh;width:100%;height:30dvh;min-height:0;transition:none}
        .kinetic-moodboard.has-category-selection .kinetic-moodboard__subcategory-panel{position:relative;inset:auto;top:auto;right:auto;bottom:auto;left:auto;flex:1 1 0%;width:100%;min-height:0;transition:none}
        /* Keep tile painting isolated so image hover/reveal work stays local. */
        .kinetic-moodboard__tile{contain:paint}
        .kinetic-moodboard__board{backface-visibility:hidden;-webkit-backface-visibility:hidden}
        .kinetic-moodboard__tile img{backface-visibility:hidden;-webkit-backface-visibility:hidden}
        .kinetic-moodboard__product-image img{backface-visibility:hidden;-webkit-backface-visibility:hidden}
        /* Mobile GPUs pay heavily for large live backdrop filters; retain the glass treatment with a lighter blur. */
        @media (hover:none) and (pointer:coarse){
          .kinetic-moodboard__search-back,.kinetic-moodboard__search-shell,.kinetic-moodboard__menu-button,.kinetic-moodboard__search-cart,.kinetic-moodboard__join-network,.kinetic-moodboard__search-header.cart-expanded .kinetic-moodboard__search-shell{backdrop-filter:blur(16px) saturate(150%);-webkit-backdrop-filter:blur(16px) saturate(150%)}
        }
        @media (prefers-reduced-motion:reduce){
          .kinetic-moodboard__tile,.kinetic-moodboard__tile img,.kinetic-moodboard__search-header,.kinetic-moodboard__join-network,.kinetic-moodboard__viewport.has-selected-category,.kinetic-moodboard__subcategory-panel,.kinetic-moodboard__category-action,.kinetic-moodboard__product-track,.kinetic-moodboard__section-view-all{animation-duration:.01ms!important;animation-delay:0ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
        }
      `}</style>
      {!adminMode && <MoodboardSearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        onBack={onExit ? () => { setSearchQuery(""); setSearchDismissed(true); onExit(); } : undefined}
        visible={colorReveal && !searchDismissed && (headerVisible || menuOpen || normalizedSearch.length > 0)}
        showMenu
        savedDiscoveries={savedDiscoveries}
        onSavedDiscoverySelect={openDiscovery}
        categories={marketItems}
        recentCategories={recentCategories}
        activeCategory={selectedCategory}
        onCategorySelect={(category) => { recordVisitedCategory(category); selectCategory(category); }}
        onRecentCategorySelect={(category) => {
          const market = marketItems.find((entry) => entry.category === category);
          if (!market) return;
          recordVisitedCategory(market.category);
          selectCategory(market.category);
        }}
        onClearCategory={returnToMoodboard}
        onRandomDiscovery={() => {
          if (tiles.length) openDiscovery(tiles[Math.floor(Math.random() * tiles.length)]);
        }}
        onMenuClick={() => setMenuOpen((open) => !open)}
        className={menuOpen ? "menu-expanded" : ""}
      />}
      <span className="kinetic-moodboard__reveal-sentinel" aria-hidden="true" />
      <div
        ref={viewportRef}
        className={`kinetic-moodboard__viewport${selectedCategory ? ' has-selected-category' : ''}${dragging ? ' is-dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        {selectedCategoryItem && <div className="kinetic-moodboard__category-background" aria-hidden="true"><SharedImage src={selectedCategoryItem.image} jxlSrc={selectedCategoryItem.imageJxl} alt="" loading="eager" decoding="async" /></div>}
        {selectedCategoryItem && <div className="kinetic-moodboard__category-heading-row">
          <h1 className="kinetic-moodboard__category-title">{selectedCategoryItem.category}</h1>
          {!adminMode && <div className="kinetic-moodboard__category-actions" aria-label="Account actions">
          <button type="button" className="kinetic-moodboard__category-action" aria-label="Cart" title="Cart" onClick={() => navigate("/cart")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg></button>
          <button type="button" className="kinetic-moodboard__category-action" aria-label="Profile" title="Profile" onClick={() => navigate("/profile")}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/></svg></button>
          </div>}
        </div>}
        <div ref={boardRef} className="kinetic-moodboard__board" style={{ transform: `translate3d(${positionRef.current.x}px,${positionRef.current.y}px,0)` }}>
          {homepageBoardTilesFallback.map((item, index) => {
            const parent = marketItems.find(m => m.id === item.id || item.id.startsWith(m.id + '-'));
            const categorySlug = parent ? (parent.id === 'spaces' ? 'home-living' : parent.id) : '';
            const subcategorySlug = parent && item.id !== parent.id ? item.id.slice(parent.id.length + 1) : '';
            return (
            <button type="button" className="kinetic-moodboard__tile" key={item.id + '-' + index} data-discovery-category={categorySlug} data-discovery-subcategory={subcategorySlug} data-discovery-tile-key={item.id} onClick={() => { if (dragRef.current.moved) { dragRef.current.moved = false; return; } if (adminMode) { onItemClick?.(item); return; } trackDiscoveryEvent('click', categorySlug, subcategorySlug); openDiscovery(item); }} aria-label={item.category + ': ' + item.title} disabled={!interactive} style={{ '--discover-row': Math.floor(index / boardColumns), gridColumn: (index % boardColumns) + 1, gridRow: Math.floor(index / boardColumns) + 1 } as React.CSSProperties} draggable={false}>
              <SharedImage src={item.image} jxlSrc={item.imageJxl} alt={item.alt} loading="eager" fetchPriority={index < 12 ? 'high' : 'low'} decoding="async" draggable={false} objectPosition={item.objectPosition || 'center'} />
              {showLabels && <span className="kinetic-moodboard__label"><span className="kinetic-moodboard__category">{item.category}</span></span>}
            </button>
            );
          })}
        </div>
      </div>
      {!adminMode && selectedCategoryItem && <div className="kinetic-moodboard__subcategory-panel" aria-label={`${selectedCategoryItem.category} subcategories`}>
        <div className="kinetic-moodboard__subcategory-track" role="group" aria-label="Choose a subcategory" onScroll={handleSubcategoryTrackScroll}>
          {selectedCategorySubcategories.map((subcategory) => <button key={subcategory.id} type="button" className="kinetic-moodboard__subcategory-chip" aria-pressed={selectedSubcategory === subcategory.id} onClick={() => setSelectedSubcategory(subcategory.id)}>{subcategory.title}</button>)}
        </div>
        <div key={`${selectedCategoryItem?.id || ''}-${selectedSubcategory || ''}`} ref={subcategoryContentRef} className="kinetic-moodboard__subcategory-content" aria-live="polite" onScroll={(event) => {
          const nextTop = event.currentTarget.scrollTop;
          const previousTop = subcategoryScrollTopRef.current;
          subcategoryScrollTopRef.current = nextTop;
          // Use stable scroll-position thresholds instead of reacting to every direction change.
          // This prevents touch momentum and tiny scroll deltas from repeatedly reversing the header transition.
          if (nextTop <= 12 && previousTop > 12) setHeaderVisible(true);
          else if (nextTop >= 56 && previousTop < 56) setHeaderVisible(false);
        }}>
          {(() => {
            const activeSubcategory = selectedCategorySubcategories.find((subcategory) => subcategory.id === selectedSubcategory)
              || selectedCategorySubcategories[0];
            const serviceFocused = Boolean(activeSubcategory && SERVICE_SUBCATEGORY_IDS.has(activeSubcategory.id));
            const normalize = (value: unknown) => String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\\s+/g, ' ');
            const products = networkProducts.filter((product) =>
              normalize(product.category) === normalize(selectedCategoryItem?.id)
              || normalize(product.category) === normalize(selectedCategoryItem?.category)
            ).filter((product) => !activeSubcategory || normalize(product.subcategory) === normalize(activeSubcategory.id));
            const mixedKidsSubcategory = selectedCategoryItem?.id === 'kids' && ['learning', 'nursery'].includes(activeSubcategory?.id || '');
            const serviceOfferings = selectedCategoryItem?.id === 'kids' ? KIDS_SERVICE_OFFERINGS.filter((offering) => offering.subcategoryId === activeSubcategory?.id) : [];
            const visible = products.slice(0, 12);
            const title = serviceFocused ? 'Trending services' : 'Trending products';
            return (
              <section className="kinetic-moodboard__subcategory-section" aria-label={title}>
                <div className="kinetic-moodboard__section-heading is-sticky">
                  <h2>{title}</h2>
                  {products.length > 0 && <button type="button" className="kinetic-moodboard__section-view-all" onClick={() => openViewAll('trending')} aria-expanded={showAllSubcategoryProducts}>{showAllSubcategoryProducts ? 'Show less' : 'View all'}</button>}
                </div>
                {products.length ? (
                  <div className={`kinetic-moodboard__product-track${showAllSubcategoryProducts ? ' is-expanded' : ''}`}>
                    {(showAllSubcategoryProducts ? products : visible).map((entry) => (
                      <article className="kinetic-moodboard__product-card" key={entry.id}>
                        <div className="kinetic-moodboard__product-image">
                          {entry.image_url ? <SharedImage src={entry.image_url} alt={entry.name} loading="lazy" decoding="async" /> : <div className="kinetic-moodboard__product-image-fallback" aria-hidden="true" />}
                        </div>
                        <h3>{entry.name}</h3>
                        <p>{new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(Number(entry.price) || 0)}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="kinetic-moodboard__subcategory-empty">{serviceFocused ? 'Bookable services will appear here when providers publish their offerings.' : 'Products will appear here as they become available.'}</p>
                )}
                {mixedKidsSubcategory && serviceOfferings.length > 0 && (
                  <div className="kinetic-moodboard__subcategory-service-list">
                    <div className="kinetic-moodboard__section-heading"><h2>Available services</h2><button type="button" className="kinetic-moodboard__section-view-all" onClick={() => openViewAll('services')} aria-expanded={Boolean(expandedSubcategorySections.services)}>{expandedSubcategorySections.services ? 'Show less' : 'View all'}</button></div>
                    <div className={`kinetic-moodboard__product-track${expandedSubcategorySections.services ? ' is-expanded' : ''}`}>
                      {serviceOfferings.map((offering) => (
                        <article className="kinetic-moodboard__product-card" key={offering.id}>
                          <div className="kinetic-moodboard__product-image"><SharedImage src={offering.image_url} alt={offering.name} loading="lazy" decoding="async" /></div>
                          <h3>{offering.name}</h3>
                          <p>{offering.priceLabel}</p>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            );
          })()}
          {(() => {
            const activeSubcategory = selectedCategorySubcategories.find((subcategory) => subcategory.id === selectedSubcategory)
              || selectedCategorySubcategories[0];
            const serviceFocused = Boolean(activeSubcategory && SERVICE_SUBCATEGORY_IDS.has(activeSubcategory.id));
            const normalize = (value: unknown) => String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\\s+/g, ' ');
            const products = networkProducts.filter((product) =>
              normalize(product.category) === normalize(selectedCategoryItem?.id)
              || normalize(product.category) === normalize(selectedCategoryItem?.category)
            ).filter((product) => !activeSubcategory || normalize(product.subcategory) === normalize(activeSubcategory.id));
            const renderSection = (title: string, entries: NetworkProduct[], sectionKey: string) => (
              <section className="kinetic-moodboard__subcategory-section" aria-label={title}>
                <div className="kinetic-moodboard__section-heading is-sticky"><h2>{title}</h2>{entries.length > 0 && <button type="button" className="kinetic-moodboard__section-view-all" onClick={() => openViewAll(sectionKey)} aria-expanded={Boolean(expandedSubcategorySections[sectionKey])}>{expandedSubcategorySections[sectionKey] ? 'Show less' : 'View all'}</button>}</div>
                {entries.length ? (
                  <div className={`kinetic-moodboard__product-track${expandedSubcategorySections[sectionKey] ? ' is-expanded' : ''}`}>
                    {entries.map((entry) => (
                      <article className="kinetic-moodboard__product-card" key={title + '-' + entry.id}>
                        <div className="kinetic-moodboard__product-image">
                          {entry.image_url ? <SharedImage src={entry.image_url} alt={entry.name} loading="lazy" decoding="async" /> : <div className="kinetic-moodboard__product-image-fallback" aria-hidden="true" />}
                        </div>
                        <h3>{entry.name}</h3>
                        <p>{new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(Number(entry.price) || 0)}</p>
                      </article>
                    ))}
                  </div>
                ) : <p className="kinetic-moodboard__subcategory-empty">{serviceFocused ? 'Bookable services will appear here when providers publish their offerings.' : title + ' will appear here as products become available.'}</p>}
              </section>
            );
            const firstTitle = serviceFocused ? 'Recommended services' : 'Recommended products';
            const secondTitle = serviceFocused ? 'Popular services' : 'Popular products';
            return <>{renderSection(firstTitle, products.slice().reverse().slice(0, 8), 'recommended')}{renderSection(secondTitle, products.slice(0, 8), 'popular')}</>;
          })()}
          {(() => {
            const activeSubcategory = selectedCategorySubcategories.find((subcategory) => subcategory.id === selectedSubcategory)
              || selectedCategorySubcategories[0];
            const serviceFocused = Boolean(activeSubcategory && SERVICE_SUBCATEGORY_IDS.has(activeSubcategory.id));
            const baseDirectory = (serviceFocused ? MOCK_SERVICE_PROVIDERS : MOCK_STORES)
              .filter((entry) => entry.subcategoryId === activeSubcategory?.id);
            const kidsStores = selectedCategoryItem?.id === 'kids' ? KIDS_PRODUCT_STORE_DIRECTORY.filter((entry) => entry.subcategoryId === activeSubcategory?.id) : [];
            const kidsProviders = selectedCategoryItem?.id === 'kids' ? KIDS_SERVICE_PROVIDER_DIRECTORY.filter((entry) => entry.subcategoryId === activeSubcategory?.id) : [];
            const combinedDirectory = selectedCategoryItem?.id === 'kids' ? [...kidsStores, ...kidsProviders] : baseDirectory;
            const sectionTitle = serviceFocused ? 'Service providers' : (kidsProviders.length ? 'Stores & service providers' : 'Stores');
            return (
              <section className="kinetic-moodboard__subcategory-section" aria-label={sectionTitle}>
                <div className="kinetic-moodboard__section-heading is-sticky"><h2>{sectionTitle}</h2>{combinedDirectory.length > 0 && <button type="button" className="kinetic-moodboard__section-view-all" onClick={() => openViewAll('directory')} aria-expanded={Boolean(expandedSubcategorySections.directory)}>{expandedSubcategorySections.directory ? 'Show less' : 'View all'}</button>}</div>
                <div className={`kinetic-moodboard__store-track${expandedSubcategorySections.directory ? ' is-expanded' : ''}`}>
                  {combinedDirectory.map((entry) => (
                    <article className="kinetic-moodboard__featured-store-card" key={entry.id}>
                      <div className="kinetic-moodboard__featured-store-card-title">
                        <h3>{entry.name}</h3>
                      </div>
                      <div className="kinetic-moodboard__featured-store-card-bottom">
                        <p>{entry.description}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })()}
        </div>
      </div>}

      

      {!adminMode && viewAllSection && selectedCategoryItem && (
        <div className="kinetic-moodboard__view-all-page" ref={viewAllPageRef} role="region" aria-label="All subcategory listings">
          <div className="kinetic-moodboard__view-all-header">
            <button type="button" className="kinetic-moodboard__view-all-back" onClick={() => {
              if (window.history.state?.[viewAllHistoryState]) window.history.back();
              else setViewAllSection(null);
            }} aria-label="Back to category">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            </button>
            <div><p>{selectedCategoryItem.category}</p><h1>{selectedCategorySubcategories.find((entry) => entry.id === selectedSubcategory)?.title || 'Discover'}</h1></div>
          </div>
          {(() => {
            const activeSubcategory = selectedCategorySubcategories.find((subcategory) => subcategory.id === selectedSubcategory) || selectedCategorySubcategories[0];
            const serviceFocused = Boolean(activeSubcategory && SERVICE_SUBCATEGORY_IDS.has(activeSubcategory.id));
            const normalize = (value: unknown) => String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\\s+/g, ' ');
            const products = networkProducts.filter((product) =>
              normalize(product.category) === normalize(selectedCategoryItem.id)
              || normalize(product.category) === normalize(selectedCategoryItem.category)
            ).filter((product) => !activeSubcategory || normalize(product.subcategory) === normalize(activeSubcategory.id));
            const mixedKidsSubcategory = selectedCategoryItem.id === 'kids' && ['learning', 'nursery'].includes(activeSubcategory?.id || '');
            const serviceOfferings = selectedCategoryItem.id === 'kids' ? KIDS_SERVICE_OFFERINGS.filter((offering) => offering.subcategoryId === activeSubcategory?.id) : [];
            const baseDirectory = (serviceFocused ? MOCK_SERVICE_PROVIDERS : MOCK_STORES).filter((entry) => entry.subcategoryId === activeSubcategory?.id);
            const kidsStores = selectedCategoryItem.id === 'kids' ? KIDS_PRODUCT_STORE_DIRECTORY.filter((entry) => entry.subcategoryId === activeSubcategory?.id) : [];
            const kidsProviders = selectedCategoryItem.id === 'kids' ? KIDS_SERVICE_PROVIDER_DIRECTORY.filter((entry) => entry.subcategoryId === activeSubcategory?.id) : [];
            const directory = selectedCategoryItem.id === 'kids' ? [...kidsStores, ...kidsProviders] : baseDirectory;
            const money = (price: number) => new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(Number(price) || 0);
            const renderProducts = (entries: NetworkProduct[]) => entries.length ? (
              <div className="kinetic-moodboard__view-all-grid">
                {entries.map((entry) => (
                  <article className="kinetic-moodboard__product-card" key={entry.id}>
                    <div className="kinetic-moodboard__product-image">
                      {entry.image_url ? <SharedImage src={entry.image_url} alt={entry.name} loading="lazy" decoding="async" /> : <div className="kinetic-moodboard__product-image-fallback" aria-hidden="true" />}
                    </div>
                    <h3>{entry.name}</h3><p>{money(entry.price)}</p>
                  </article>
                ))}
              </div>
            ) : <p className="kinetic-moodboard__subcategory-empty">Products will appear here as they become available.</p>;
            const renderServices = () => serviceOfferings.length ? (
              <div className="kinetic-moodboard__view-all-grid">
                {serviceOfferings.map((offering) => (
                  <article className="kinetic-moodboard__product-card" key={offering.id}>
                    <div className="kinetic-moodboard__product-image"><SharedImage src={offering.image_url} alt={offering.name} loading="lazy" decoding="async" /></div>
                    <h3>{offering.name}</h3><p>{offering.priceLabel}</p>
                  </article>
                ))}
              </div>
            ) : <p className="kinetic-moodboard__subcategory-empty">Services will appear here as providers publish their offerings.</p>;
            const renderDirectory = () => directory.length ? (
              <div className="kinetic-moodboard__view-all-directory">
                {directory.map((entry) => <article className="kinetic-moodboard__featured-store-card" key={entry.id}><div className="kinetic-moodboard__featured-store-card-title"><h3>{entry.name}</h3></div><div className="kinetic-moodboard__featured-store-card-bottom"><p>{entry.description}</p></div></article>)}
              </div>
            ) : <p className="kinetic-moodboard__subcategory-empty">Listings will appear here as they become available.</p>;
            return (
              <div className="kinetic-moodboard__view-all-sections">
                <section className="kinetic-moodboard__view-all-section" data-view-all-section="trending"><h2>{serviceFocused ? 'Trending services' : 'Trending products'}</h2>{renderProducts(products)}</section>
                {mixedKidsSubcategory && serviceOfferings.length > 0 && <section className="kinetic-moodboard__view-all-section" data-view-all-section="services"><h2>Available services</h2>{renderServices()}</section>}
                <section className="kinetic-moodboard__view-all-section" data-view-all-section="recommended"><h2>{serviceFocused ? 'Recommended services' : 'Recommended products'}</h2>{serviceFocused ? renderServices() : renderProducts(products.slice().reverse())}</section>
                <section className="kinetic-moodboard__view-all-section" data-view-all-section="popular"><h2>{serviceFocused ? 'Popular services' : 'Popular products'}</h2>{serviceFocused ? renderServices() : renderProducts(products)}</section>
                <section className="kinetic-moodboard__view-all-section" data-view-all-section="directory"><h2>{serviceFocused ? 'Service providers' : (kidsProviders.length ? 'Stores & service providers' : 'Stores')}</h2>{renderDirectory()}</section>
              </div>
            );
          })()}
        </div>
      )}

      {!adminMode && normalizedSearch.length >= 1 && interactive && !searchDismissed && <MoodboardPredictiveSearch query={searchQuery} loading={networkLoading} error={networkError} stores={searchStores.map(store => ({ key: store.key, name: store.name, href: store.href }))} categories={searchCategories} products={matchingProducts} onCategorySelect={setSearchQuery} />}

    </section>
  );
};


export default KineticMoodboard;