import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MoodboardSearchBar from './MoodboardSearchBar';
import SharedImage from '../../../components/SharedImage';
import MoodboardPredictiveSearch from './MoodboardPredictiveSearch';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from './discovery-taxonomy';

type HomeCampaign = { id: string; title: string; offer: string; subtitle: string; destination: string; cells: Array<[number, number]>; labelCell: [number, number] };
const HOME_CAMPAIGNS: HomeCampaign[] = [
  { id: 'campaign-1', title: 'Nail Studio', offer: '30% OFF', subtitle: 'New client special · Limited offer', destination: '/discover/services', cells: [], labelCell: [0, 0] },
  { id: 'campaign-2', title: 'The Fashion Edit', offer: 'NEW DROP', subtitle: 'Fresh looks, new season', destination: '/discover/fashion', cells: [], labelCell: [0, 0] },
  { id: 'campaign-3', title: 'Food & Experiences', offer: 'EXPLORE', subtitle: 'Made for sharing', destination: '/discover/food', cells: [], labelCell: [0, 0] },
  { id: 'campaign-4', title: 'Move with purpose', offer: 'FIND YOUR RHYTHM', subtitle: 'Fitness, wellness and coaching', destination: '/discover/sports', cells: [], labelCell: [0, 0] },
  { id: 'campaign-5', title: 'Local favourites', offer: 'DISCOVER', subtitle: 'Find something new nearby', destination: '/discover/business', cells: [], labelCell: [0, 0] },
];
type MoodboardGridCell = { kind: 'category'; item: MoodboardItem; sourceIndex: number } | { kind: 'ad'; campaign: HomeCampaign; cell: [number, number]; label: boolean };
const shuffleValues = <T,>(values: T[], random: () => number): T[] => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
};
const normalizeShape = (cells: Array<[number, number]>): Array<[number, number]> => {
  const minX = Math.min(...cells.map(([x]) => x));
  const minY = Math.min(...cells.map(([, y]) => y));
  return cells.map(([x, y]) => [x - minX, y - minY]);
};
const shapeVariants = (cells: Array<[number, number]>): Array<Array<[number, number]>> => {
  const variants = new Map<string, Array<[number, number]>>();
  for (let mirror = 0; mirror < 2; mirror += 1) for (let rotation = 0; rotation < 4; rotation += 1) {
    const transformed = cells.map(([rawX, rawY]) => {
      let x = mirror ? -rawX : rawX; let y = rawY;
      for (let turn = 0; turn < rotation; turn += 1) [x, y] = [-y, x];
      return [x, y] as [number, number];
    });
    const normalized = normalizeShape(transformed).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    variants.set(normalized.map(([x, y]) => x + ',' + y).join(';'), normalized);
  }
  return [...variants.values()];
};
const CAMPAIGN_SHAPES = [
  ...shapeVariants([[0,0],[1,0],[2,0],[3,0],[0,1],[0,2],[0,3],[1,3]]),
  ...shapeVariants([[0,0],[1,0],[2,0],[3,0],[1,1],[2,1],[1,2],[2,2]]),
  ...shapeVariants([[0,0],[1,0],[2,0],[3,0],[0,1],[1,1],[2,1],[3,1]]),
  ...shapeVariants([[0,0],[1,0],[0,1],[1,1]]),
  ...shapeVariants([[0,0],[1,0],[2,0],[1,1]]),
  ...shapeVariants([[0,0],[1,0],[2,0]]),
  ...shapeVariants([[0,0],[1,0]]),
];
const buildHomepageGrid = (items: MoodboardItem[]): MoodboardGridCell[] => {
  if (items.length < 18) return [];
  const shapeCounts = new Map([[8, 3], [4, 3], [3, 2], [2, 2]]);
  const random = Math.random;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const categoryPositions = new Set(shuffleValues(Array.from({ length: 64 }, (_, index) => index), random).slice(0, 18));
    const occupied = new Set(categoryPositions);
    const remaining = new Map(shapeCounts);
    const placements: Array<{ cells: number[]; shape: Array<[number, number]> }> = [];
    let nodes = 0;
    const solve = (): boolean => {
      nodes += 1;
      if (nodes > 65000) return false;
      if ([...remaining.values()].every((count) => count === 0)) return occupied.size === 64;
      let first = 0;
      while (first < 64 && occupied.has(first)) first += 1;
      if (first >= 64) return false;
      const x0 = first % 8; const y0 = Math.floor(first / 8);
      const options: Array<{ cells: number[]; shape: Array<[number, number]>; size: number }> = [];
      for (const [size, count] of remaining) {
        if (!count) continue;
        const variants = CAMPAIGN_SHAPES.filter((shape) => shape.length === size);
        for (const shape of variants) for (const [sx, sy] of shape) {
          const originX = x0 - sx; const originY = y0 - sy;
          const cells = shape.map(([x, y]) => (originY + y) * 8 + originX + x);
          const maxX = Math.max(...shape.map(([x]) => x));
          const maxY = Math.max(...shape.map(([, y]) => y));
          if (originX >= 0 && originY >= 0 && originX + maxX < 8 && originY + maxY < 8 && cells.every((index) => index >= 0 && index < 64 && !occupied.has(index))) options.push({ cells, shape, size });
        }
      }
      for (const option of shuffleValues(options, random)) {
        option.cells.forEach((index) => occupied.add(index));
        remaining.set(option.size, (remaining.get(option.size) || 0) - 1);
        placements.push({ cells: option.cells, shape: option.shape });
        if (solve()) return true;
        placements.pop();
        remaining.set(option.size, (remaining.get(option.size) || 0) + 1);
        option.cells.forEach((index) => occupied.delete(index));
      }
      return false;
    };
    if (!solve()) continue;
    const result: MoodboardGridCell[] = new Array(64);
    const categoryItems = shuffleValues(items.slice(0, 64), random);
    let categoryIndex = 0;
    categoryPositions.forEach((index) => { result[index] = { kind: 'category', item: categoryItems[categoryIndex], sourceIndex: categoryIndex++ }; });
    placements.forEach((placement, campaignIndex) => {
      const campaign = HOME_CAMPAIGNS[campaignIndex % HOME_CAMPAIGNS.length];
      const minX = Math.min(...placement.shape.map(([x]) => x));
      const minY = Math.min(...placement.shape.map(([, y]) => y));
      const maxX = Math.max(...placement.shape.map(([x]) => x));
      const maxY = Math.max(...placement.shape.map(([, y]) => y));
      const labelCell = placement.shape.find(([x, y]) => x === minX + Math.floor((maxX - minX) / 2) && y === minY + Math.floor((maxY - minY) / 2)) || placement.shape[0];
      placement.cells.forEach((index, cellIndex) => {
        const cell = placement.shape[cellIndex];
        result[index] = { kind: 'ad', campaign, cell, label: cell[0] === labelCell[0] && cell[1] === labelCell[1] };
      });
    });
    return result;
  }
  // Guaranteed fallback: create a randomized domino tiling, then reserve nine
  // complete dominoes for the 18 category tiles. The remaining 23 dominoes are ads.
  const random = Math.random;
  const dominoes: number[][] = [];
  const used = new Set<number>();
  const rowsFirst = random() > 0.5;
  for (let y = 0; y < 8; y += rowsFirst ? 2 : 1) for (let x = 0; x < 8; x += rowsFirst ? 1 : 2) {
    const first = y * 8 + x;
    const second = rowsFirst ? (y + 1) * 8 + x : y * 8 + x + 1;
    if (second < 64) { dominoes.push([first, second]); used.add(first); used.add(second); }
  }
  const shuffledDominoes = shuffleValues(dominoes, random);
  const categoryPairs = shuffledDominoes.slice(0, 9);
  const result: MoodboardGridCell[] = new Array(64);
  const categoryItems = shuffleValues(items.slice(0, 64), random);
  let categoryIndex = 0;
  categoryPairs.forEach((pair) => pair.forEach((index) => { result[index] = { kind: 'category', item: categoryItems[categoryIndex++], sourceIndex: categoryIndex }; }));
  shuffledDominoes.slice(9).forEach((pair, placementIndex) => {
    const campaign = HOME_CAMPAIGNS[placementIndex % HOME_CAMPAIGNS.length];
    pair.forEach((index, cellIndex) => { result[index] = { kind: 'ad', campaign, cell: [cellIndex, 0], label: cellIndex === 0 }; });
  });
  return result;
};
type NetworkProduct = { id: string; name: string; price: number; category: string; subcategory?: string; brand?: string; image_url?: string | null; storeKey: 'yotaabo' | 'poshies'; storeName: string; href: string };
const NETWORK_STORES = [{ key: 'yotaabo' as const, name: 'Yotaabo', href: '/yotaabo/catalog', description: 'A curated selection of fragrance, fashion, and spaces for everyday living.', categories: ['His', 'Hers', 'Spaces'] }, { key: 'poshies' as const, name: 'Poshies', href: '/poshies/catalog', description: 'Fashion, accessories, and lifestyle pieces with a bold, expressive point of view.', categories: ['Hers', 'His', 'Lounge'] }];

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
  const dragRef = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, lastX: 0, lastY: 0, lastTime: 0, velocityX: 0, velocityY: 0, moved: false });
  const positionRef = useRef({ x: 0, y: 0 });
  const boundsRef = useRef({ x: 0, y: 0 });
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDismissed, setSearchDismissed] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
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
  const [activeCampaign, setActiveCampaign] = useState<HomeCampaign | null>(null);
  const getDiscoveryPath = (item: MoodboardItem) => '/discover/' + item.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const recordVisitedCategory = (category: string) => {
    setRecentCategoryNames((current) => {
      const next = [category, ...current.filter((name) => name !== category)].slice(0, 8);
      try { localStorage.setItem('simatu-recent-discovery-categories', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const openDiscovery = (item: MoodboardItem) => {
    recordVisitedCategory(item.category);
    try { sessionStorage.setItem('simatu-discover-return', JSON.stringify({ position: positionRef.current })); } catch {}
    navigate(item.destinationPath || getDiscoveryPath(item), { state: { discovery: item, position: positionRef.current } });
  };
  useEffect(() => { if (colorReveal) setSearchDismissed(false); }, [colorReveal]);
  const [marketItems, setMarketItems] = useState<MoodboardItem[]>(DISCOVERY_MARKETS);
  const [marketSubcategories, setMarketSubcategories] = useState<Record<string, Array<{ id: string; title: string; image: string; imageJxl?: string; alt: string; description: string; terms: string[] }>>>({});
  const [marketDataError, setMarketDataError] = useState('');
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
            id: item.id,
            title: item.name,
            image: item.image_url || '',
            imageJxl: item.image_jxl_url || undefined,
            alt: item.image_alt_text || item.name,
            description: item.description || '',
            terms: [item.name.toLowerCase()],
          };
          (grouped[categoryKey] ||= []).push(entry);
        }
        if (!cancelled) setMarketSubcategories(grouped);
      })
      .catch((error) => { if (!cancelled) setMarketDataError((current) => current || (error instanceof Error ? error.message : 'Marketplace subcategories unavailable')); })

    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/marketplace-discovery-tiles', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const data = await response.json();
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
        if (!cancelled && managed.length) setMarketItems(DISCOVERY_MARKETS.map((fallback) => managed.find((item) => item.id === fallback.id && item.image) || marketItems.find((item) => item.id === fallback.id && item.image) || fallback));
      })
      .catch((error) => { if (!cancelled) setMarketDataError((current) => current || (error instanceof Error ? error.message : 'Discovery tiles unavailable')); })

    return () => { cancelled = true; };
  }, []);
  const [networkProducts, setNetworkProducts] = useState<NetworkProduct[]>([]);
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
      (marketSubcategories[market.id] || []).map((subcategory) => ({
        id: `${market.id}-${subcategory.id}`,
        image: subcategory.image,
        imageJxl: subcategory.imageJxl,
        alt: subcategory.alt,
        category: market.category,
        title: subcategory.title,
      } as MoodboardItem))
    );
    return [...sourceItems, ...subcategoryTiles];
  }, [sourceItems, marketItems, marketSubcategories]);
  const allTiles = useMemo(() => Array.from(new Map(boardTilePool.map((item) => [item.id, item])).values()), [boardTilePool]);
  const homepageTiles = useMemo(() => {
    if (allTiles.length >= 64) return allTiles.slice(0, 64);
    const repeatPool = allTiles.filter((item) => !marketItems.some((market) => market.id === item.id));
    const source = repeatPool.length ? repeatPool : allTiles;
    return Array.from({ length: 64 }, (_, index) => allTiles[index] || source[index % source.length]);
  }, [allTiles, marketItems]);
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
  const recentCategories = useMemo(
    () => recentCategoryNames
      .map((name) => marketItems.find((market) => market.category === name))
      .filter((market): market is MoodboardItem => Boolean(market))
      .slice(0, 5),
    [recentCategoryNames, marketItems]
  );

  useEffect(() => {
    if (decorativeOnly || adminMode || !interactive) return;
    let cancelled = false;
    setNetworkLoading(true);
    Promise.all(NETWORK_STORES.map(async (store) => {
      const response = await fetch('/api/products?storefront=' + encodeURIComponent(store.key), { headers: { Accept: 'application/json' } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || ('Unable to load ' + store.name + ' products.'));
      return (Array.isArray(data.products) ? data.products : []).filter((product: any) => product && product.is_active !== false).map((product: any) => ({ ...product, storeKey: store.key, storeName: store.name, href: store.href } as NetworkProduct));
    }))
      .then((results) => { if (!cancelled) { setNetworkProducts(results.flat()); setNetworkError(''); } })
      .catch((error) => { if (!cancelled) setNetworkError(error instanceof Error ? error.message : 'Network search unavailable.'); })
      .finally(() => { if (!cancelled) setNetworkLoading(false); });
    return () => { cancelled = true; };
  }, [interactive, decorativeOnly, adminMode]);
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const searchMatches = (value: string) => value.toLowerCase().includes(normalizedSearch);
  const startsWithSearch = (value: string) => value.toLowerCase().startsWith(normalizedSearch);
  const searchStores = normalizedSearch.length ? NETWORK_STORES.filter((store) => startsWithSearch(store.name)).slice(0, 4) : [];
  const searchCategories = normalizedSearch.length ? Array.from(new Set(networkProducts.flatMap((product) => [product.category, product.subcategory || '']).filter(Boolean))).filter((category) => startsWithSearch(category)).slice(0, 6) : [];
  const matchingProducts = normalizedSearch.length ? networkProducts
    .filter((product) => searchMatches(product.name + ' ' + product.category + ' ' + (product.subcategory || '') + ' ' + (product.brand || '') + ' ' + product.storeName))
    .sort((a, b) => {
      const score = (product: NetworkProduct) => startsWithSearch(product.name) ? 0 : startsWithSearch(product.category) || startsWithSearch(product.subcategory || '') ? 1 : startsWithSearch(product.storeName) ? 2 : 3;
      return score(a) - score(b) || a.name.localeCompare(b.name);
    }).slice(0, 8) : [];
  const campaignsEnabled = !adminMode && !decorativeOnly && !items && !selectedCategory && columns === 8;
  const homepageGrid = useMemo(() => campaignsEnabled ? buildHomepageGrid(homepageTiles) : [], [campaignsEnabled, homepageTiles]);
  const homepageBoardTilesFallback = campaignsEnabled ? homepageTiles : tiles;
  const boardColumns = campaignsEnabled ? 8 : Math.max(1, Math.min(columns, tiles.length));
  const boardRows = campaignsEnabled ? 8 : Math.ceil(tiles.length / boardColumns);
  const boardWidth = boardColumns * tileWidth + (boardColumns - 1) * gap;
  const boardHeight = boardRows * tileHeight + (boardRows - 1) * gap;

  const applyPosition = useCallback((x: number, y: number) => {
    const next = {
      x: clamp(x, Math.min(0, viewport.width - boardWidth), 0),
      y: clamp(y, Math.min(0, viewport.height - boardHeight), 0),
    };
    positionRef.current = next;
    if (boardRef.current) boardRef.current.style.transform = `translate3d(${next.x}px,${next.y}px,0)`;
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
  }, []);

  const stopMotion = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
  };

  const startMomentum = (vx: number, vy: number) => {
    if (!enableMomentum) return;
    let velocityX = vx;
    let velocityY = vy;
    const step = () => {
      velocityX *= 0.94;
      velocityY *= 0.94;
      const current = positionRef.current;
      const nextX = clamp(current.x + velocityX, boundsRef.current.x, 0);
      const nextY = clamp(current.y + velocityY, boundsRef.current.y, 0);
      applyPosition(nextX, nextY);
      if (Math.abs(velocityX) > 0.25 || Math.abs(velocityY) > 0.25) frameRef.current = requestAnimationFrame(step);
      else frameRef.current = null;
    };
    stopMotion();
    frameRef.current = requestAnimationFrame(step);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopMotion();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { active: true, startX: event.clientX, startY: event.clientY, originX: positionRef.current.x, originY: positionRef.current.y, lastX: event.clientX, lastY: event.clientY, lastTime: performance.now(), velocityX: 0, velocityY: 0, moved: false };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const verticalDelta = event.clientY - drag.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    if (Math.abs(verticalDelta) > 2) setHeaderVisible(verticalDelta > 0);
    const now = performance.now();
    const elapsed = Math.max(1, now - drag.lastTime);
    drag.velocityX = (event.clientX - drag.lastX) / elapsed * 16;
    drag.velocityY = (event.clientY - drag.lastY) / elapsed * 16;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;
    applyPosition(drag.originX + dx, drag.originY + dy);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    drag.active = false;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (drag.moved) startMomentum(drag.velocityX, drag.velocityY);
  };

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!enableWheel || !interactive) return;
    event.preventDefault();
    if (!event.shiftKey && Math.abs(event.deltaY) > 2) setHeaderVisible(event.deltaY < 0);
    stopMotion();
    applyPosition(positionRef.current.x - event.deltaX - (event.shiftKey ? event.deltaY : 0), positionRef.current.y - (event.shiftKey ? 0 : event.deltaY));
  };

  if (marketDataError && !adminMode && !items && marketItems.length === 0) {
    return (
      <section className={`kinetic-moodboard kinetic-moodboard--error ${className}`} style={style} role="status" aria-label="Marketplace discovery unavailable">
        <p>Marketplace discovery is temporarily unavailable. Please try again shortly.</p>
      </section>
    );
  }

  return (
    <section className={`kinetic-moodboard ${decorativeOnly ? 'is-decorative ' : ''}${className}${colorReveal ? ' is-color-revealing' : ''}${interactive ? ' is-interactive' : ''}`} style={style} aria-label="Explore the moodboard">
      <style>{`
        .kinetic-moodboard.is-decorative .kinetic-moodboard__tile{opacity:1;transform:none;cursor:default}.kinetic-moodboard.is-decorative .kinetic-moodboard__tile img{filter:grayscale(1)}.kinetic-moodboard.is-decorative .kinetic-moodboard__label,.kinetic-moodboard.is-decorative .kinetic-moodboard__search-header,.kinetic-moodboard.is-decorative .kinetic-moodboard__join-network,.kinetic-moodboard.is-decorative .kinetic-moodboard__search-results{display:none!important}.kinetic-moodboard.is-decorative .kinetic-moodboard__viewport{pointer-events:none;cursor:default}
        .kinetic-moodboard{position:relative;display:block;width:100%;height:100%;min-height:0;margin:0;padding:0;box-sizing:border-box;overflow:hidden;background:transparent;color:var(--hp-color-text);isolation:isolate}.kinetic-moodboard:before{content:"";position:absolute;top:0;left:0;right:0;z-index:8;pointer-events:none;height:clamp(160px,28vh,320px);background:linear-gradient(180,rgba(0,0,0,.82) 0%,rgba(0,0,0,.48) 42%,rgba(0,0,0,0) 100%)}
        .kinetic-moodboard__reveal-sentinel{position:absolute;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;transition:opacity 1.25s ease}.kinetic-moodboard.is-color-revealing .kinetic-moodboard__reveal-sentinel{opacity:.01}\n        .kinetic-moodboard__viewport{position:absolute;inset:0;overflow:hidden;cursor:grab;touch-action:none;user-select:none}
        .kinetic-moodboard__viewport.is-dragging{cursor:grabbing}
        .kinetic-moodboard__join-network{position:absolute;z-index:12;right:clamp(var(--hp-size-18),4vw,var(--hp-size-48));bottom:max(clamp(var(--hp-size-20),4vh,var(--hp-size-42)),env(safe-area-inset-bottom));display:inline-flex;align-items:center;justify-content:center;gap:var(--hp-size-12);min-height:var(--hp-size-52);padding:0 clamp(var(--hp-size-20),3vw,var(--hp-size-32));border:0;border-radius:var(--hp-radius-pill);background:rgba(255,255,255,.15);color:#fff;font:var(--hp-font-weight-semibold) var(--hp-font-size-xs)/var(--hp-line-height-normal) var(--hp-font-family);letter-spacing:.16em;text-transform:uppercase;white-space:nowrap;backdrop-filter:blur(26px) saturate(185%);-webkit-backdrop-filter:blur(26px) saturate(185%);box-shadow:0 var(--hp-size-12) var(--hp-size-36) rgba(0,0,0,.16),inset 0 1px 0 rgba(255,255,255,.18),inset 0 -1px 0 rgba(255,255,255,.06);cursor:pointer;transition:background .24s ease,transform .24s ease,box-shadow .24s ease}
         .kinetic-moodboard.is-color-revealing .kinetic-moodboard__join-network{animation:discover-control-in .72s cubic-bezier(.2,.65,.25,1) both;opacity:1}\n        @keyframes discover-control-in{from{transform:translate3d(0,var(--hp-size-12),0)}to{transform:translate3d(0,0,0)}}\n        @keyframes discover-tile-in{from{opacity:0;transform:translate3d(0,-16px,0)}to{opacity:1;transform:translate3d(0,0,0)}}\n        .kinetic-moodboard__join-network:hover{background:rgba(255,255,255,.2);box-shadow:0 var(--hp-size-14) var(--hp-size-40) rgba(0,0,0,.2),inset 0 1px 0 rgba(255,255,255,.24),inset 0 -1px 0 rgba(255,255,255,.08);transform:translateY(-2px)}
        .kinetic-moodboard__join-network:active{transform:scale(.97)}
        .kinetic-moodboard__join-network:focus-visible{outline:2px solid rgba(255,255,255,.85);outline-offset:4px}
        .kinetic-moodboard__join-network span{font-size:var(--hp-font-size-base);letter-spacing:normal}
        @media(max-width:640px){.kinetic-moodboard__join-network{right:max(var(--hp-size-16),env(safe-area-inset-right));bottom:max(var(--hp-size-18),env(safe-area-inset-bottom));min-height:var(--hp-size-48);padding:0 var(--hp-size-20);font-size:var(--hp-font-size-xs)}}

        .kinetic-moodboard__board{position:absolute;top:0;left:0;display:grid;grid-template-columns:repeat(${boardColumns},${tileWidth}px);grid-template-rows:repeat(${boardRows},${tileHeight}px);gap:${gap}px;will-change:transform;background:#292929}
        .kinetic-moodboard__campaign-cell{position:relative;display:block;width:${tileWidth}px;height:${tileHeight}px;min-width:0;min-height:0;padding:0;overflow:hidden;border:0;border-radius:0;background:#292929!important;background-image:none!important;color:#fff;cursor:pointer}.kinetic-moodboard__campaign-cell:after{display:none}
        
        .kinetic-moodboard__campaign-cell:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(0,0,0,.6) 100%);pointer-events:none}
        .kinetic-moodboard__campaign-label{position:absolute;z-index:1;left:12px;right:8px;bottom:12px;display:flex;flex-direction:column;gap:3px;color:#fff;text-align:left;pointer-events:none}
        .kinetic-moodboard__campaign-label strong{font-size:clamp(11px,1.6vw,18px);font-weight:700;letter-spacing:.05em}
        .kinetic-moodboard__campaign-label small{font-size:clamp(8px,1vw,12px);letter-spacing:.12em;text-transform:uppercase;opacity:.85}
        .kinetic-moodboard__campaign-modal{position:fixed;inset:0;z-index:1200;display:flex;align-items:stretch;justify-content:stretch;background:var(--hp-color-overlay);backdrop-filter:blur(10px);padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
        .kinetic-moodboard__campaign-modal-content{position:relative;display:flex;align-items:flex-end;width:100%;min-height:100%;background-size:cover;background-position:center;background-repeat:no-repeat;color:#fff}
        .kinetic-moodboard__campaign-close{position:absolute;top:max(18px,env(safe-area-inset-top));right:18px;width:46px;height:46px;border:1px solid rgba(255,255,255,.3);border-radius:50%;background:rgba(0,0,0,.25);color:#fff;font-size:30px;line-height:1;backdrop-filter:blur(16px);cursor:pointer}
        .kinetic-moodboard__campaign-copy{width:min(760px,100%);padding:clamp(24px,6vw,64px);display:flex;flex-direction:column;align-items:flex-start;gap:12px}
        .kinetic-moodboard__campaign-copy>span{font-size:11px;letter-spacing:.2em;font-weight:600}
        .kinetic-moodboard__campaign-copy h2{margin:0;font-size:clamp(32px,7vw,76px);line-height:1.04;font-weight:600}
        .kinetic-moodboard__campaign-copy h3{margin:0;font-size:clamp(24px,5vw,54px);line-height:1.05}
        .kinetic-moodboard__campaign-copy p{margin:0;font-size:clamp(14px,2vw,20px);max-width:520px}
        .kinetic-moodboard__campaign-cta{margin-top:12px;padding:14px 28px;border:0;border-radius:999px;background:#fff;color:#161616;font-weight:600;cursor:pointer}
        @media(max-width:640px){.kinetic-moodboard__campaign-label{left:8px;right:6px;bottom:8px}.kinetic-moodboard__campaign-copy{padding:24px 18px calc(32px + env(safe-area-inset-bottom))}}
        .kinetic-moodboard__tile{position:relative;display:block;width:${tileWidth}px;height:${tileHeight}px;padding:0;overflow:hidden;border:0;border-radius:${borderRadius}px;background:transparent;color:inherit;text-align:left;cursor:pointer;opacity:1;transform:none}.kinetic-moodboard.is-color-revealing .kinetic-moodboard__tile{animation:discover-tile-in .72s cubic-bezier(.2,.65,.25,1) both;animation-delay:calc(var(--discover-row, 0) * 42ms)}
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
        onCategorySelect={(category) => { recordVisitedCategory(category); setSelectedCategory(category); setSearchQuery(""); }}
        onRecentCategorySelect={(category) => {
          const market = marketItems.find((entry) => entry.category === category);
          if (!market) return;
          try { sessionStorage.setItem('simatu-discover-return', JSON.stringify({ position: positionRef.current })); } catch {}
          navigate('/discover/' + market.id, { state: { discovery: market, position: positionRef.current } });
        }}
        onClearCategory={() => setSelectedCategory(null)}
        onRandomDiscovery={() => {
          if (tiles.length) openDiscovery(tiles[Math.floor(Math.random() * tiles.length)]);
        }}
        onMenuClick={() => setMenuOpen((open) => !open)}
        className={menuOpen ? "menu-expanded" : ""}
      />}
      <span className="kinetic-moodboard__reveal-sentinel" aria-hidden="true" />
      <div
        ref={viewportRef}
        className={`kinetic-moodboard__viewport${dragging ? ' is-dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        <div ref={boardRef} className="kinetic-moodboard__board" style={{ transform: `translate3d(${positionRef.current.x}px,${positionRef.current.y}px,0)` }}>
          {campaignsEnabled && homepageGrid.length === 64 ? homepageGrid.map((cell, index) => cell.kind === 'category' ? (
            <button type="button" className="kinetic-moodboard__tile" key={`category-${cell.item.id}-${index}`} onClick={() => { if (dragRef.current.moved) { dragRef.current.moved = false; return; } openDiscovery(cell.item); }} aria-label={`${cell.item.category}: ${cell.item.title}`} disabled={!interactive} data-reveal-final={index === 63 ? "true" : "false"} style={{ '--discover-row': Math.floor(index / 8), gridColumn: (index % 8) + 1, gridRow: Math.floor(index / 8) + 1 } as React.CSSProperties} draggable={false}>
              <SharedImage src={cell.item.image} jxlSrc={cell.item.imageJxl} alt={cell.item.alt} loading={index < 18 ? 'eager' : 'lazy'} decoding="async" draggable={false} objectPosition={cell.item.objectPosition || 'center'} />
              {showLabels && <span className="kinetic-moodboard__label"><span className="kinetic-moodboard__category">{cell.item.category}</span></span>}
            </button>
          ) : (
            <button type="button" className="kinetic-moodboard__campaign-cell" key={`ad-${cell.campaign.id}-${index}`} aria-label={cell.campaign.title + ' — ' + cell.campaign.offer} onClick={() => setActiveCampaign(cell.campaign)} style={{ gridColumn: (index % 8) + 1, gridRow: Math.floor(index / 8) + 1 }}>
              {cell.label && <span className="kinetic-moodboard__campaign-label"><strong>{cell.campaign.offer}</strong><small>{cell.campaign.title}</small></span>}
            </button>
          )) : homepageBoardTilesFallback.map((item, index) => (
            <button type="button" className="kinetic-moodboard__tile" key={`${item.id}-${index}`} onClick={() => { if (dragRef.current.moved) { dragRef.current.moved = false; return; } if (adminMode) { onItemClick?.(item); return; } openDiscovery(item); }} aria-label={`${item.category}: ${item.title}`} disabled={!interactive} style={{ '--discover-row': Math.floor(index / columns), gridColumn: (index % columns) + 1, gridRow: Math.floor(index / columns) + 1 } as React.CSSProperties} draggable={false}>
              <SharedImage src={item.image} jxlSrc={item.imageJxl} alt={item.alt} loading={index < 18 ? 'eager' : 'lazy'} decoding="async" draggable={false} objectPosition={item.objectPosition || 'center'} />
              {showLabels && <span className="kinetic-moodboard__label"><span className="kinetic-moodboard__category">{item.category}</span></span>}
            </button>
          ))}
        </div>
      </div>


      
      {!adminMode && activeCampaign && <div className="kinetic-moodboard__campaign-modal" role="dialog" aria-modal="true" aria-label={activeCampaign.title} onClick={() => setActiveCampaign(null)}>
        <div className="kinetic-moodboard__campaign-modal-content" onClick={(event) => event.stopPropagation()} style={{ backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,.12) 15%, rgba(0,0,0,.76) 100%)' }}>
          <button type="button" className="kinetic-moodboard__campaign-close" aria-label="Close campaign" onClick={() => setActiveCampaign(null)}>×</button>
          <div className="kinetic-moodboard__campaign-copy"><span>FEATURED CAMPAIGN</span><h2>{activeCampaign.title}</h2><h3>{activeCampaign.offer}</h3><p>{activeCampaign.subtitle}</p><button type="button" className="kinetic-moodboard__campaign-cta" onClick={() => { setActiveCampaign(null); navigate(activeCampaign.destination); }}>Explore</button></div>
        </div>
      </div>}
      {!adminMode && normalizedSearch.length >= 1 && interactive && !searchDismissed && <MoodboardPredictiveSearch query={searchQuery} loading={networkLoading} error={networkError} stores={searchStores.map(store => ({ key: store.key, name: store.name, href: store.href }))} categories={searchCategories} products={matchingProducts} onCategorySelect={setSearchQuery} />}

    </section>
  );
};


export default KineticMoodboard;
