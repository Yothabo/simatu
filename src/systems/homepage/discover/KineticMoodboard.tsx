import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SharedImage from '../../../shared/components/SharedImage';
import { advanceMoodboardMomentum, clampMoodboardPosition, parseMoodboardPosition, serializeMoodboardPosition } from './kinetic-moodboard-physics';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from './discovery-taxonomy';
import ServiceRequestComposer from './ServiceRequestComposer';

export interface MoodboardItem {
  id: string;
  image: string;
  imageJxl?: string;
  alt: string;
  category: string;
  title: string;
  objectPosition?: string;
  destinationPath?: string;
  position?: { row: number; column: number };
  shape?: { rows: number; columns: number };
  destination?: { kind: 'category' | 'subcategory'; categorySlug: string; subcategorySlug?: string };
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
  subcategoryBoard?: boolean;
}


const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const MOMENTUM_TIME_CONSTANT_MS = 440;
const MAX_FLING_VELOCITY = 3600;
const SETTLE_TIME_CONSTANT_MS = 70;
const MOODBOARD_RETURN_POSITION_KEY = 'simatu-discover-return';
const MOODBOARD_TILE_COUNT = 64;

export const MOODBOARD_SUBCATEGORY_TILE_MANIFEST: MoodboardItem[] = (() => {
  const selected: MoodboardItem[] = [];
  const selectedKeys = new Set<string>();
  const selectedTitles = new Set<string>();
  for (let round = 0; selected.length < MOODBOARD_TILE_COUNT; round += 1) {
    let foundInRound = false;
    for (const market of DISCOVERY_MARKETS) {
      const subcategory = DISCOVERY_SUBCATEGORIES[market.id]?.[round];
      if (!subcategory) continue;
      const key = `${market.id}-${subcategory.id}`;
      const titleKey = subcategory.title.trim().toLocaleLowerCase();
      if (selectedKeys.has(key) || selectedTitles.has(titleKey)) continue;
      selectedKeys.add(key);
      selectedTitles.add(titleKey);
      const index = selected.length;
      selected.push({
        id: key,
        image: subcategory.image,
        imageJxl: subcategory.imageJxl,
        alt: subcategory.alt,
        category: market.category,
        title: subcategory.title,
        position: { row: Math.floor(index / 8), column: index % 8 },
        shape: { rows: 1, columns: 1 },
        destination: { kind: 'subcategory', categorySlug: market.id, subcategorySlug: subcategory.id },
      });
      foundInRound = true;
      if (selected.length >= MOODBOARD_TILE_COUNT) break;
    }
    if (!foundInRound) break;
  }
  return selected;
})();

const HAIR_SERVICE_TILES: MoodboardItem[] = [
  { id: 'wash-and-blow-dry', title: 'Wash & Blow-dry', image: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=720&q=85', alt: 'Hair stylist working in a salon', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 0, column: 0 }, shape: { rows: 1, columns: 1 } },
  { id: 'haircuts-and-trims', title: 'Haircuts & Trims', image: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=720&q=85', alt: 'Professional haircut in a salon', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 0, column: 1 }, shape: { rows: 1, columns: 1 } },
  { id: 'silk-press', title: 'Silk Press', image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=720&q=85', alt: 'Silk press hairstyle', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 0, column: 2 }, shape: { rows: 1, columns: 1 } },
  { id: 'hair-treatments', title: 'Hair Treatments', image: 'https://images.unsplash.com/photo-1519699047748-de8e457a634e?auto=format&fit=crop&w=720&q=85', alt: 'Hair treatment and styling', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 0, column: 3 }, shape: { rows: 1, columns: 1 } },
  { id: 'wig-installation', title: 'Wig Installation', image: 'https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?auto=format&fit=crop&w=720&q=85', alt: 'Professionally styled wig', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 0, column: 4 }, shape: { rows: 1, columns: 1 } },
  { id: 'loc-maintenance', title: 'Loc Maintenance', image: 'https://images.unsplash.com/photo-1582095133179-bfd08e2fc6b3?auto=format&fit=crop&w=720&q=85', alt: 'Natural loc hairstyle', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 0, column: 5 }, shape: { rows: 1, columns: 1 } },
  { id: 'braiding', title: 'Braiding', image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=720&q=85', alt: 'Intricate braided hairstyle', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 1, column: 0 }, shape: { rows: 1, columns: 1 } },
  { id: 'knotless-braids', title: 'Knotless Braids', image: 'https://images.unsplash.com/photo-1595475884562-073c30d45670?auto=format&fit=crop&w=720&q=85', alt: 'Knotless braids', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 1, column: 1 }, shape: { rows: 1, columns: 1 } },
  { id: 'box-braids', title: 'Box Braids', image: 'https://images.unsplash.com/photo-1605980776566-0486c3ac7617?auto=format&fit=crop&w=720&q=85', alt: 'Box braided hair', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 1, column: 2 }, shape: { rows: 1, columns: 1 } },
  { id: 'cornrows', title: 'Cornrows', image: 'https://images.unsplash.com/photo-1616683693504-3ea7e9ad6fec?auto=format&fit=crop&w=720&q=85', alt: 'Cornrow hairstyle', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 1, column: 3 }, shape: { rows: 1, columns: 1 } },
  { id: 'french-braids', title: 'French Braids', image: 'https://www.freundin.de/sites/default/files/styles/media_small_m/public/images/2016-05/8990497_576f054878.jpg?itok=JXLKW3BL', alt: 'French braided hair', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 1, column: 4 }, shape: { rows: 1, columns: 1 } },
  { id: 'twist-styles', title: 'Twist Styles', image: 'https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=720&q=85', alt: 'Twist hairstyle', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 1, column: 5 }, shape: { rows: 1, columns: 1 } },
  { id: 'passion-twists', title: 'Passion Twists', image: 'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=720&q=85', alt: 'Passion twists', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 2, column: 0 }, shape: { rows: 1, columns: 1 } },
  { id: 'senegalese-twists', title: 'Senegalese Twists', image: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=720&q=85', alt: 'Senegalese twists', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 2, column: 1 }, shape: { rows: 1, columns: 1 } },
  { id: 'faux-locs', title: 'Faux Locs', image: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?auto=format&fit=crop&w=720&q=85', alt: 'Faux locs', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 2, column: 2 }, shape: { rows: 1, columns: 1 } },
  { id: 'starter-locs', title: 'Starter Locs', image: 'https://images.unsplash.com/photo-1562004760-aceed7bb0fe3?auto=format&fit=crop&w=720&q=85', alt: 'Starter locs', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 2, column: 3 }, shape: { rows: 1, columns: 1 } },
  { id: 'loc-retwist', title: 'Loc Retwist', image: 'https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?auto=format&fit=crop&w=720&q=85', alt: 'Freshly retwisted locs', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 2, column: 4 }, shape: { rows: 1, columns: 1 } },
  { id: 'loc-styling', title: 'Loc Styling', image: 'https://images.unsplash.com/photo-1592647420148-bfcc177e2117?auto=format&fit=crop&w=720&q=85', alt: 'Styled locs', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 2, column: 5 }, shape: { rows: 1, columns: 1 } },
  { id: 'natural-hair-styling', title: 'Natural Hair Styling', image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=720&q=85', alt: 'Natural hair styling', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 3, column: 0 }, shape: { rows: 1, columns: 1 } },
  { id: 'wash-and-go', title: 'Wash & Go', image: 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=720&q=85', alt: 'Wash and go curls', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 3, column: 1 }, shape: { rows: 1, columns: 1 } },
  { id: 'twist-out', title: 'Twist-out', image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=720&q=85', alt: 'Defined twist-out curls', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 3, column: 2 }, shape: { rows: 1, columns: 1 } },
  { id: 'braid-out', title: 'Braid-out', image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=720&q=85', alt: 'Defined braid-out curls', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 3, column: 3 }, shape: { rows: 1, columns: 1 } },
  { id: 'blowout', title: 'Hair Blowout', image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=720&q=85', alt: 'Smooth salon blowout', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 3, column: 4 }, shape: { rows: 1, columns: 1 } },
  { id: 'hair-colouring', title: 'Hair Colouring', image: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=720&q=85', alt: 'Professional hair colouring', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 3, column: 5 }, shape: { rows: 1, columns: 1 } },
  { id: 'highlights', title: 'Highlights', image: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=720&q=85', alt: 'Hair highlights', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 4, column: 0 }, shape: { rows: 1, columns: 1 } },
  { id: 'balayage', title: 'Balayage', image: 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=720&q=85', alt: 'Balayage hair colour', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 4, column: 1 }, shape: { rows: 1, columns: 1 } },
  { id: 'relaxer-treatment', title: 'Relaxer Treatment', image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=720&q=85', alt: 'Relaxed hair styling', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 4, column: 2 }, shape: { rows: 1, columns: 1 } },
  { id: 'keratin-treatment', title: 'Keratin Treatment', image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=720&q=85', alt: 'Keratin smoothing treatment', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 4, column: 3 }, shape: { rows: 1, columns: 1 } },
  { id: 'deep-conditioning', title: 'Deep Conditioning', image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=720&q=85', alt: 'Deep conditioning treatment', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 4, column: 4 }, shape: { rows: 1, columns: 1 } },
  { id: 'scalp-treatment', title: 'Scalp Treatment', image: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=720&q=85', alt: 'Scalp care treatment', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 4, column: 5 }, shape: { rows: 1, columns: 1 } },
  { id: 'hair-extensions', title: 'Hair Extensions', image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=720&q=85', alt: 'Hair extensions', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 5, column: 0 }, shape: { rows: 1, columns: 1 } },
  { id: 'extension-removal', title: 'Extension Removal', image: 'https://images.unsplash.com/photo-1521119989659-a83eee488004?auto=format&fit=crop&w=720&q=85', alt: 'Hair extension removal', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 5, column: 1 }, shape: { rows: 1, columns: 1 } },
  { id: 'fringe-trim', title: 'Fringe Trim', image: 'https://i2.wp.com/www.hadviser.com/wp-content/uploads/2021/08/20-long-bangs-for-a-big-forehead-COTPOGlgmg5.jpg?resize=978%2C1102&ssl=1', alt: 'Fringe haircut', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 5, column: 2 }, shape: { rows: 1, columns: 1 } },
  { id: 'bridal-hairstyling', title: 'Bridal Hairstyling', image: 'https://images.unsplash.com/photo-1527980965255-d3b416303d12?auto=format&fit=crop&w=720&q=85', alt: 'Bridal hair styling', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 5, column: 3 }, shape: { rows: 1, columns: 1 } },
  { id: 'event-hairstyling', title: 'Event Hairstyling', image: 'https://images.unsplash.com/photo-1512316609839-ce289d3eba0a?auto=format&fit=crop&w=720&q=85', alt: 'Special event hairstyle', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 5, column: 4 }, shape: { rows: 1, columns: 1 } },
  { id: 'protective-styling', title: 'Protective Styling', image: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=720&q=85', alt: 'Protective hairstyle', category: 'Hair Styling & Treatment', destination: { kind: 'subcategory', categorySlug: 'beauty-grooming', subcategorySlug: 'hair-styling-and-treatment' }, position: { row: 5, column: 5 }, shape: { rows: 1, columns: 1 } },
];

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
  subcategoryBoard = false,
  className = '',
  style,
  onItemClick,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const wheelFrameRef = useRef<number | null>(null);
  const pendingDragPositionRef = useRef<{ x: number; y: number } | null>(null);
  const wheelTargetRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, lastX: 0, lastY: 0, lastTime: 0, velocityX: 0, velocityY: 0, moved: false });
  const positionRef = useRef({ x: 0, y: 0 });
  const categoryReturnPositionRef = useRef<{ x: number; y: number } | null>(null);
  const transformOriginRef = useRef('');
  const boundsRef = useRef({ x: 0, y: 0 });
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const subcategoryScrollTopRef = useRef(0);
  const subcategoryContentRef = useRef<HTMLDivElement>(null);
  const subcategoryTrackMotionRef = useRef<{ scrollLeft: number; resetTimer: ReturnType<typeof setTimeout> | null }>({ scrollLeft: 0, resetTimer: null });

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
  const [carouselEntrySubcategory, setCarouselEntrySubcategory] = useState<string | null>(null);
  useEffect(() => {
    subcategoryScrollTopRef.current = 0;
    const content = subcategoryContentRef.current;
    if (content) {
      content.scrollTop = 0;
    }
  }, [selectedSubcategory]);
  const recordVisitedCategory = (category: string) => {
    setRecentCategoryNames((current) => {
      const next = [category, ...current.filter((name) => name !== category)].slice(0, 50);
      try { localStorage.setItem('simatu-recent-discovery-categories', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const categoryHistoryState = 'simatuDiscoveryCategory';
  const selectCategory = (category: string) => {
    if (!selectedCategory && category) {
      const position = { ...positionRef.current };
      categoryReturnPositionRef.current = position;
      try {
        sessionStorage.setItem(MOODBOARD_RETURN_POSITION_KEY, serializeMoodboardPosition(position));
      } catch {
        // In-memory restoration remains available when session storage is blocked.
      }
    }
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
    setCarouselEntrySubcategory(null);
  };
  const returnToMoodboard = () => {
    if (selectedCategory && window.history.state?.[categoryHistoryState]) {
      window.history.back();
      return;
    }
    setSelectedCategory(null);
    try { sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY); } catch {}
  };
  const openDiscovery = (item: MoodboardItem) => {
    recordVisitedCategory(item.category);
    selectCategory(item.category);
    const subcategoryId = item.destination?.subcategorySlug || null;
    setCarouselEntrySubcategory(subcategoryId);
    setSelectedSubcategory(subcategoryId);
  };

  useEffect(() => {
    if (!selectedCategory || adminMode) return;
    const handlePopState = () => {
      setSelectedCategory(null);
      setSelectedSubcategory(null);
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
  }, [selectedCategory, adminMode]);
  // The canonical local taxonomy and 64-tile manifest are the render source.
  // Database discovery metadata may decorate these tiles, but never gates them.
  const [marketItems, setMarketItems] = useState<MoodboardItem[]>(DISCOVERY_MARKETS);
  const [marketSubcategories, setMarketSubcategories] = useState<Record<string, Array<{ id: string; title: string; image: string; imageJxl?: string; alt: string; description: string; terms: string[] }>>>(DISCOVERY_SUBCATEGORIES);
  // Database metadata is an optional overlay only. The local taxonomy and tile manifest
  // render synchronously and remain complete when Supabase is unavailable.
  useEffect(() => {
    if (subcategoryBoard) return;
    let cancelled = false;
    fetch('/api/moodboard-taxonomy', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Optional Moodboard metadata unavailable');
        const data = await response.json();
        if (!Array.isArray(data.categories) || !Array.isArray(data.subcategories)) return;
        if (cancelled) return;
        const categoryBySlug = new Map(data.categories.map((item: any) => [String(item.slug || ''), item]));
        setMarketItems(DISCOVERY_MARKETS.map((fallback) => {
          const item = categoryBySlug.get(fallback.id) as any;
          return item ? {
            ...fallback,
            category: String(item.name || fallback.category),
            title: String(item.description || fallback.title),
            image: String(item.image_url || fallback.image),
            imageJxl: item.image_jxl_url || fallback.imageJxl,
            alt: String(item.image_alt_text || fallback.alt),
          } : fallback;
        }));
        const subcategoriesByCategory = new Map<string, any[]>();
        for (const item of data.subcategories) {
          const key = String(item.category_slug || '');
          if (!key) continue;
          const entries = subcategoriesByCategory.get(key) || [];
          entries.push(item);
          subcategoriesByCategory.set(key, entries);
        }
        setMarketSubcategories(Object.fromEntries(DISCOVERY_MARKETS.map((category) => {
          const apiBySlug = new Map((subcategoriesByCategory.get(category.id) || []).map((item: any) => [String(item.slug || ''), item]));
          const entries = (DISCOVERY_SUBCATEGORIES[category.id] || []).map((fallback) => {
            const item = apiBySlug.get(fallback.id) as any;
            return item ? {
              ...fallback,
              title: String(item.name || fallback.title),
              description: String(item.description || fallback.description),
              image: String(item.image_url || fallback.image),
              imageJxl: item.image_jxl_url || fallback.imageJxl,
              alt: String(item.image_alt_text || fallback.alt),
            } : fallback;
          });
          return [category.id, entries];
        })));
      })
      .catch(() => {
        // Deliberately silent: the bundled taxonomy is the complete availability fallback.
      });
    return () => { cancelled = true; };
  }, [subcategoryBoard]);

  const restorePositionRef = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (decorativeOnly) return;
    try {
      const saved = sessionStorage.getItem(MOODBOARD_RETURN_POSITION_KEY);
      const position = parseMoodboardPosition(saved);
      if (position) restorePositionRef.current = position;
      else if (saved) sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY);
    } catch {
      // Session storage can be unavailable in restricted browsing contexts.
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
    if (items) return items;
    if (adminMode) return boardTilePool;
    const visibleCategories = new Set(marketItems.map((market) => market.id));
    return MOODBOARD_SUBCATEGORY_TILE_MANIFEST.filter((item) => {
      const categorySlug = item.destination?.categorySlug || '';
      return visibleCategories.has(categorySlug);
    }).map((item) => {
      const market = marketItems.find((entry) => entry.id === item.destination?.categorySlug);
      return market ? { ...item, category: market.category } : item;
    });
  }, [adminMode, boardTilePool, items, marketItems]);
  const homepageTiles = useMemo(() => allTiles.slice(0, MOODBOARD_TILE_COUNT), [allTiles]);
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
  const isSelectedCategorySaved = Boolean(selectedCategoryItem && savedDiscoveries.some((item) => item.id === selectedCategoryItem.id));
  const toggleSelectedCategorySave = () => {
    if (!selectedCategoryItem) return;
    setSavedDiscoveries((current) => {
      const next = current.some((item) => item.id === selectedCategoryItem.id)
        ? current.filter((item) => item.id !== selectedCategoryItem.id)
        : [...current, selectedCategoryItem];
      try { localStorage.setItem('simatu-saved-discoveries', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const shareSelectedCategory = async () => {
    if (!selectedCategoryItem) return;
    const shareData = {
      title: selectedCategoryItem.category,
      text: `Explore ${selectedCategoryItem.category} services on Simatu.`,
      url: window.location.href,
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
    } catch {
      // A dismissed share sheet or unavailable clipboard should not interrupt discovery.
    }
  };
  const selectedCategorySubcategories = selectedCategoryItem
    ? (marketSubcategories[selectedCategoryItem.id]?.length ? marketSubcategories[selectedCategoryItem.id] : (DISCOVERY_SUBCATEGORIES[selectedCategoryItem.id] || []))
    : [];

  useEffect(() => {
    if (adminMode || !selectedCategory || !selectedCategorySubcategories.length) return;
    setSelectedSubcategory((current) => selectedCategorySubcategories.some((subcategory) => subcategory.id === current) ? current : selectedCategorySubcategories[0].id);
  }, [adminMode, selectedCategory, selectedCategorySubcategories]);
  const orderedSelectedCategorySubcategories = useMemo(() => {
    if (!carouselEntrySubcategory) return selectedCategorySubcategories;
    const entrySubcategory = selectedCategorySubcategories.find((subcategory) => subcategory.id === carouselEntrySubcategory);
    if (!entrySubcategory) return selectedCategorySubcategories;
    return [entrySubcategory, ...selectedCategorySubcategories.filter((subcategory) => subcategory.id !== carouselEntrySubcategory)];
  }, [selectedCategorySubcategories, carouselEntrySubcategory]);

  const recentCategories = useMemo(
    () => recentCategoryNames
      .map((name) => marketItems.find((market) => market.category === name))
      .filter((market): market is MoodboardItem => Boolean(market))
      .slice(0, 5),
    [recentCategoryNames, marketItems]
  );

  const homepageBoardTilesFallback = adminMode ? tiles : selectedCategory ? [] : homepageTiles;
  const hasFixedManifestLayout = !adminMode && !items && homepageBoardTilesFallback.length === MOODBOARD_TILE_COUNT;
  const boardColumns = hasFixedManifestLayout ? 8 : Math.max(1, Math.min(columns, homepageBoardTilesFallback.length));
  const boardRows = Math.ceil(homepageBoardTilesFallback.length / boardColumns);
  const boardWidth = boardColumns * tileWidth + (boardColumns - 1) * gap;
  const boardHeight = boardRows * tileHeight + (boardRows - 1) * gap;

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

    if (selectedCategory) {
      applyPosition(0, 0);
      return;
    }

    const returnPosition = categoryReturnPositionRef.current;
    categoryReturnPositionRef.current = null;
    if (returnPosition) {
      const restoredPosition = clampMoodboardPosition(returnPosition, viewport, {
        width: boardWidth,
        height: boardHeight,
      });
      applyPosition(restoredPosition.x, restoredPosition.y);
      try { sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY); } catch {}
    }
    // Preserve the current position when bounds change; restore only on an explicit return.
  }, [selectedCategory, applyPosition]);

  useEffect(() => {
    const savedPosition = restorePositionRef.current;
    if (!savedPosition || !viewport.width || !viewport.height) return;
    const restoredPosition = clampMoodboardPosition(savedPosition, viewport, {
      width: boardWidth,
      height: boardHeight,
    });
    applyPosition(restoredPosition.x, restoredPosition.y);
    restorePositionRef.current = null;
    try { sessionStorage.removeItem(MOODBOARD_RETURN_POSITION_KEY); } catch {}
  }, [viewport.width, viewport.height, applyPosition, boardWidth, boardHeight]);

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
    let previousTime = 0;
    const step = (timestamp: number) => {
      const elapsed = previousTime ? clamp(timestamp - previousTime, 1, 32) : 16.67;
      previousTime = timestamp;
      const current = positionRef.current;
      const targetX = clamp(current.x, boundsRef.current.x, 0);
      const targetY = clamp(current.y, boundsRef.current.y, 0);
      const displacementX = targetX - current.x;
      const displacementY = targetY - current.y;

      // Exponential spring convergence keeps the return-to-edge timing stable
      // across 60 Hz, 90 Hz and 120 Hz displays.
      const progress = 1 - Math.exp(-elapsed / SETTLE_TIME_CONSTANT_MS);
      const nextX = current.x + displacementX * progress;
      const nextY = current.y + displacementY * progress;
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

    let velocityX = clamp(vx, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    let velocityY = clamp(vy, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    let previousTime = 0;

    const step = (timestamp: number) => {
      const elapsed = previousTime ? clamp(timestamp - previousTime, 1, 32) : 16.67;
      previousTime = timestamp;

      const current = positionRef.current;
      const next = advanceMoodboardMomentum({
        position: current,
        velocity: { x: velocityX, y: velocityY },
        bounds: boundsRef.current,
        elapsedMs: elapsed,
        momentumTimeConstantMs: MOMENTUM_TIME_CONSTANT_MS,
        springTimeConstantMs: SETTLE_TIME_CONSTANT_MS,
      });
      velocityX = next.velocity.x;
      velocityY = next.velocity.y;
      applyPosition(next.position.x, next.position.y);

      if (next.active) {
        frameRef.current = requestAnimationFrame(step);
      } else {
        applyPosition(
          clamp(next.position.x, boundsRef.current.x, 0),
          clamp(next.position.y, boundsRef.current.y, 0)
        );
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
    dragRef.current = { active: true, startX: event.clientX, startY: event.clientY, originX: positionRef.current.x, originY: positionRef.current.y, lastX: event.clientX, lastY: event.clientY, lastTime: performance.now(), velocityX: 0, velocityY: 0, moved: false, headerDirection: 0 };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    const gestureDeltaY = event.clientY - drag.lastY;
    if (Math.abs(gestureDeltaY) >= 2) {
      window.dispatchEvent(new CustomEvent('simatu:content-scroll-direction', { detail: { hidden: gestureDeltaY < 0 } }));
    }
    const now = performance.now();
    const elapsed = Math.max(1, now - drag.lastTime);
    const sampleVelocityX = ((event.clientX - drag.lastX) / elapsed) * 1000;
    const sampleVelocityY = (gestureDeltaY / elapsed) * 1000;
    // Smooth noisy touch samples without erasing the difference between a drag and a flick.
    drag.velocityX = clamp(drag.velocityX * 0.55 + sampleVelocityX * 0.45, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    drag.velocityY = clamp(drag.velocityY * 0.55 + sampleVelocityY * 0.45, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;
    const nextX = drag.originX + dx;
    const nextY = drag.originY + dy;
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
    if (drag.moved) startMomentum(drag.velocityX, drag.velocityY);
    else settlePosition();
  };

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!enableWheel || !interactive) return;
    event.preventDefault();
    if (Math.abs(event.deltaY) >= 1) {
      window.dispatchEvent(new CustomEvent('simatu:content-scroll-direction', { detail: { hidden: event.deltaY > 0 } }));
    }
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

  return (
    <section className={`kinetic-moodboard ${decorativeOnly ? 'is-decorative ' : ''}${selectedCategory ? 'has-category-selection ' : ''}${className}${colorReveal ? ' is-color-revealing' : ''}${interactive ? ' is-interactive' : ''}`} style={style} aria-label={subcategoryBoard ? "Hair service examples" : "Explore categories"}>
      <style>{`
        .kinetic-moodboard.is-decorative .kinetic-moodboard__tile{opacity:1;transform:none;cursor:default}.kinetic-moodboard.is-decorative .kinetic-moodboard__tile img{filter:grayscale(1)}.kinetic-moodboard.is-decorative .kinetic-moodboard__label,.kinetic-moodboard.is-decorative .kinetic-moodboard__search-header,.kinetic-moodboard.is-decorative .kinetic-moodboard__join-network,.kinetic-moodboard.is-decorative .kinetic-moodboard__search-results{display:none!important}.kinetic-moodboard.is-decorative .kinetic-moodboard__viewport{pointer-events:none;cursor:default}
        .kinetic-moodboard{position:relative;display:block;width:100%;height:100%;min-height:0;margin:0;padding:0;box-sizing:border-box;overflow:hidden;background:transparent;color:var(--hp-color-text);isolation:isolate}.kinetic-moodboard:before{content:"";position:absolute;top:0;left:0;right:0;z-index:8;pointer-events:none;height:clamp(160px,28vh,320px);background:linear-gradient(180,rgba(0,0,0,.82) 0%,rgba(0,0,0,.48) 42%,rgba(0,0,0,0) 100%)}
        .kinetic-moodboard.has-category-selection:before{background:none}
        .kinetic-moodboard__reveal-sentinel{position:absolute;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;transition:opacity 1.25s ease}.kinetic-moodboard.is-color-revealing .kinetic-moodboard__reveal-sentinel{opacity:.01}\n        .kinetic-moodboard__viewport{position:absolute;inset:0;overflow:hidden;cursor:grab;touch-action:none;user-select:none}
        .kinetic-moodboard__viewport.is-dragging{cursor:grabbing}.kinetic-moodboard__viewport.has-selected-category{height:45vh;height:45dvh;inset:0 0 auto;overflow:hidden;transition:height .5s cubic-bezier(.22,.61,.36,1)}.kinetic-moodboard.is-header-collapsed .kinetic-moodboard__viewport.has-selected-category{height:20vh;height:20dvh}.kinetic-moodboard__viewport.has-selected-category:after{content:"";position:absolute;z-index:3;left:0;right:0;bottom:0;height:38%;pointer-events:none;background:linear-gradient(to top,var(--hp-color-background) 0%,color-mix(in srgb,var(--hp-color-background) 78%,transparent) 34%,transparent 100%)}.kinetic-moodboard__category-background{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;overflow:hidden}.kinetic-moodboard__category-background img{display:block;width:100%;height:100%;object-fit:cover;filter:none;opacity:1}.kinetic-moodboard__category-heading-row{position:absolute;z-index:7;left:clamp(20px,4vw,56px);right:clamp(20px,4vw,56px);bottom:calc(var(--hp-size-42) + var(--hp-size-24));display:flex;align-items:center;justify-content:flex-start;gap:var(--hp-size-16);width:auto;box-sizing:border-box}.kinetic-moodboard__category-toolbar{position:absolute;z-index:9;top:max(var(--hp-size-18),env(safe-area-inset-top));left:var(--hp-size-20);right:var(--hp-size-20);display:flex;align-items:center;justify-content:space-between;gap:var(--hp-size-12);pointer-events:none}.kinetic-moodboard__category-toolbar button{pointer-events:auto;width:var(--hp-size-46);height:var(--hp-size-46);display:inline-flex;align-items:center;justify-content:center;padding:0;border:1px solid color-mix(in srgb,var(--hp-color-border-strong) 70%,transparent);background:var(--hp-color-background);color:var(--hp-color-text);box-shadow:0 3px 14px rgba(0,0,0,.14);cursor:pointer;transition:background .2s ease,color .2s ease,transform .2s ease}.kinetic-moodboard__category-toolbar button:active{transform:scale(.96)}.kinetic-moodboard__category-toolbar button:focus-visible{outline:2px solid #fff;outline-offset:3px}.kinetic-moodboard__category-toolbar button svg{width:20px;height:20px;stroke:currentColor;stroke-width:1.9;fill:none;stroke-linecap:round;stroke-linejoin:round}.kinetic-moodboard__category-back{border-radius:var(--hp-size-12)}.kinetic-moodboard__category-actions{display:flex;align-items:center;overflow:hidden;border:1px solid color-mix(in srgb,var(--hp-color-border-strong) 70%,transparent);border-radius:var(--hp-size-12);background:var(--hp-color-background);box-shadow:0 3px 14px rgba(0,0,0,.14)}.kinetic-moodboard__category-actions button{border:0;border-radius:0;box-shadow:none}.kinetic-moodboard__category-actions button+button{border-left:1px solid var(--hp-color-border-strong)}.kinetic-moodboard__category-actions button[aria-pressed=true]{color:var(--hp-color-text)}.kinetic-moodboard__category-title{position:relative;z-index:1;left:auto;bottom:auto;flex:1 1 auto;min-width:0;margin:0;padding:0;max-width:min(88%,900px);color:#fff;font:var(--hp-font-weight-semibold) clamp(24px,4vw,48px)/1.08 var(--hp-font-family);letter-spacing:-.025em;pointer-events:none}@media(max-width:640px){.kinetic-moodboard__category-toolbar{top:max(var(--hp-size-14),env(safe-area-inset-top));left:var(--hp-size-14);right:var(--hp-size-14)}.kinetic-moodboard__category-toolbar button{width:var(--hp-size-44);height:var(--hp-size-44)}}.kinetic-moodboard__viewport.has-selected-category .kinetic-moodboard__board{display:none}.kinetic-moodboard__viewport.has-selected-category .kinetic-moodboard__tile{background:transparent}.kinetic-moodboard__viewport.has-selected-category .kinetic-moodboard__tile img{opacity:.78;filter:none}.kinetic-moodboard__subcategory-panel{position:absolute;z-index:6;top:45vh;top:45dvh;right:0;bottom:0;left:0;display:flex;flex-direction:column;gap:0;min-height:0;padding:0;box-sizing:border-box;overflow:hidden;background:var(--hp-color-background);color:var(--hp-color-text);transition:top .5s cubic-bezier(.22,.61,.36,1)}.kinetic-moodboard.is-header-collapsed .kinetic-moodboard__subcategory-panel{top:20vh;top:20dvh}.kinetic-moodboard__subcategory-track,.kinetic-moodboard__subcategory-content{transform:none;transition:none;will-change:auto}.kinetic-moodboard__subcategory-track{position:absolute;z-index:10;bottom:var(--hp-size-12);left:0;right:0;display:flex;align-items:center;gap:var(--hp-size-10);width:100%;padding:0 var(--hp-size-20);box-sizing:border-box;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y}.kinetic-moodboard__subcategory-track::-webkit-scrollbar{display:none}.kinetic-moodboard__subcategory-chip{flex:0 0 auto;min-height:var(--hp-size-42);padding:0 var(--hp-size-18);border:1px solid color-mix(in srgb,var(--hp-color-border-strong) 70%,transparent);border-radius:var(--hp-radius-pill);background:var(--hp-color-background);color:var(--hp-color-text);box-shadow:0 3px 14px rgba(0,0,0,.14);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1 var(--hp-font-family);white-space:nowrap;cursor:pointer;transform:scaleX(1);transform-origin:center;will-change:transform;transition:transform .24s cubic-bezier(.2,.7,.2,1)}.kinetic-moodboard__subcategory-chip[aria-pressed=true]{background:var(--hp-color-text);border-color:var(--hp-color-text);color:var(--hp-color-background)}.kinetic-moodboard__subcategory-chip:focus-visible{outline:2px solid var(--hp-color-border-strong);outline-offset:3px}.kinetic-moodboard__subcategory-content{flex:1;min-height:0;padding:0 0 0 var(--hp-size-20);overflow:auto}.kinetic-moodboard__subcategory-empty{margin:0;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.5 var(--hp-font-family)}.kinetic-moodboard__catalogue-status{display:flex;align-items:center;justify-content:center;gap:12px;min-height:clamp(180px,34vh,320px);padding:24px;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.5 var(--hp-font-family)}.kinetic-moodboard__catalogue-spinner{width:20px;height:20px;flex:0 0 20px;border:2px solid var(--hp-color-border-strong);border-top-color:var(--hp-color-text);border-radius:50%;animation:kinetic-catalogue-spin .8s linear infinite}@keyframes kinetic-catalogue-spin{to{transform:rotate(360deg)}}.kinetic-moodboard__subcategory-section{width:100%;min-width:0;margin-bottom:var(--hp-size-32)}.kinetic-moodboard__section-heading{display:flex;align-items:center;justify-content:space-between;gap:var(--hp-size-16);margin:0 0 var(--hp-size-18);padding-right:var(--hp-size-20);box-sizing:border-box}.kinetic-moodboard__section-heading.is-sticky{position:sticky;top:0;z-index:5;padding-top:var(--hp-size-8);padding-bottom:var(--hp-size-8);background:var(--hp-color-background)}.kinetic-moodboard__section-heading h2{margin:0;color:var(--hp-color-text);font:var(--hp-font-weight-semibold) var(--hp-font-size-lg)/1.2 var(--hp-font-family)}.kinetic-moodboard__section-view-all{flex:0 0 auto;padding:0;border:0;background:transparent;color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1.2 var(--hp-font-family);cursor:pointer;opacity:.82;transition:opacity .2s ease}.kinetic-moodboard__section-view-all:hover{opacity:1}px;background:var(--hp-color-surface)}@media(max-width:640px){.kinetic-moodboard__subcategory-section{margin-bottom:var(--hp-size-28)}.kinetic-moodboard__section-heading{margin-bottom:var(--hp-size-14);padding-right:var(--hp-size-16)}}.kinetic-moodboard__subcategory-panel{gap:0;padding-top:var(--hp-size-16)}.kinetic-moodboard__subcategory-track{padding-right:var(--hp-size-16);padding-left:var(--hp-size-16)}.kinetic-moodboard__subcategory-content{padding-right:0;padding-left:var(--hp-size-16)}}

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
        @keyframes discover-overlay-in{to{background:var(--hp-color-overlay);backdrop-filter:blur(var(--hp-size-10))}}
        @keyframes discover-overlay-out{0%{background:var(--hp-color-overlay);backdrop-filter:blur(var(--hp-size-10))}100%{background:transparent;backdrop-filter:blur(0)}}
        @keyframes discover-dialog-in{to{opacity:1;transform:translateY(0) scale(1)}}\n        @keyframes discover-sheet-in{from{transform:translateY(100%)}to{transform:translateY(0)}}
        @keyframes discover-dialog-out{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(var(--hp-size-18)) scale(.985)}}\n        @keyframes discover-sheet-out{from{transform:translateY(0)}to{transform:translateY(100%)}}\n        \n        @media(prefers-reduced-motion:reduce){.kinetic-moodboard__join-network{animation-duration:.01ms!important;animation-delay:0s!important}.kinetic-moodboard__board,.kinetic-moodboard__tile,.kinetic-moodboard__tile img,.kinetic-moodboard__label,.kinetic-moodboard__search-header{transition-duration:.01ms!important;transition-delay:0s!important;animation-duration:.01ms!important;animation-delay:0s!important}}
        .kinetic-moodboard__dialog-close{border:0;border-radius:50%;width:var(--hp-size-36);height:var(--hp-size-36);background:transparent;color:var(--hp-color-text);font-size:var(--hp-size-22);cursor:pointer}
        @media(max-width:640px){.kinetic-moodboard__search-header{padding:var(--hp-size-12)}.kinetic-moodboard__search-shell{height:var(--hp-size-55);width:calc(100vw - var(--hp-size-24))}.kinetic-moodboard__search-results{top:var(--hp-size-80)}.kinetic-moodboard__dialog-backdrop{padding:0;padding-top:max(0px,env(safe-area-inset-top))}.kinetic-moodboard__dialog{width:100%;max-height:min(92vh,900px);max-height:min(92dvh,var(--hp-size-950));padding:0 var(--hp-size-18) calc(var(--hp-size-18) + env(safe-area-inset-bottom));border-radius:var(--hp-size-22) var(--hp-size-22) 0 0;overflow-y:auto;overscroll-behavior:contain}.kinetic-moodboard__dialog-heading{top:0;margin:0 -var(--hp-size-18);padding:var(--hp-size-18)}}
        /* Fixed category layout: keep the first container at 20dvh; the subcategory panel occupies all remaining space. */
        .kinetic-moodboard.has-category-selection{display:flex;flex-direction:column}
        .kinetic-moodboard.has-category-selection .kinetic-moodboard__viewport.has-selected-category{position:relative;inset:auto;flex:0 0 30svh;width:100%;height:30svh;min-height:0;transition:none}
        .kinetic-moodboard.has-category-selection .kinetic-moodboard__subcategory-panel{position:relative;inset:auto;top:auto;right:auto;bottom:auto;left:auto;flex:1 1 0%;width:100%;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding-bottom:0;transition:none}.kinetic-moodboard.has-category-selection .kinetic-moodboard__subcategory-panel::-webkit-scrollbar{display:none}.kinetic-moodboard.has-category-selection .kinetic-moodboard__subcategory-track{position:absolute;bottom:var(--hp-size-12);z-index:10;background:transparent}
.kinetic-moodboard__subcategory-panel{padding:var(--hp-size-18) 0 max(var(--hp-size-20),env(safe-area-inset-bottom));}
        .service-request-composer{flex:0 0 auto;width:100%;max-width:860px;margin:auto auto 0;padding:var(--hp-size-18);box-sizing:border-box;border:1px solid var(--hp-color-border-strong);border-radius:var(--hp-size-18);background:var(--hp-color-surface);color:var(--hp-color-text);box-shadow:0 var(--hp-size-10) var(--hp-size-30) rgba(0,0,0,.12)}
        .service-request-composer__heading{margin:0 0 var(--hp-size-10);font:var(--hp-font-weight-semibold) var(--hp-font-size-base)/1.25 var(--hp-font-family);letter-spacing:-.01em}
        .service-request-composer__input{display:block;width:100%;min-height:64px;max-height:140px;resize:vertical;padding:0;border:0;outline:0;background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.55 var(--hp-font-family)}
        .service-request-composer__input::placeholder{color:var(--hp-color-text-muted);opacity:.9}
        .service-request-composer__input:focus-visible{outline:2px solid var(--hp-color-border-strong);outline-offset:4px;border-radius:4px}
        .service-request-composer__actions{display:flex;align-items:center;justify-content:space-between;gap:var(--hp-size-12);margin-top:var(--hp-size-12);padding-top:var(--hp-size-12);border-top:1px solid var(--hp-color-border)}
        .service-request-composer__tools{display:flex;align-items:center;gap:var(--hp-size-8)}
        .service-request-composer__tool{display:grid;place-items:center;width:var(--hp-size-40);height:var(--hp-size-40);padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text-muted);cursor:pointer;transition:background .2s ease,color .2s ease}
        .service-request-composer__tool:hover:not(:disabled){background:var(--hp-color-background);color:var(--hp-color-text)}
        .service-request-composer__tool:disabled{opacity:.35;cursor:not-allowed}
        .service-request-composer__tool svg{width:21px;height:21px}
        .service-request-composer__tool.is-recording{background:rgba(220,55,65,.12);color:#e14d58}
        .service-request-composer__recording-dot{width:12px;height:12px;border-radius:50%;background:#e14d58;box-shadow:0 0 0 5px rgba(225,77,88,.14);animation:service-request-pulse 1.1s ease-in-out infinite}
        @keyframes service-request-pulse{50%{opacity:.45;transform:scale(.82)}}
        .service-request-composer__send{display:inline-flex;align-items:center;justify-content:center;gap:var(--hp-size-8);min-width:88px;height:var(--hp-size-42);padding:0 var(--hp-size-16);border:0;border-radius:var(--hp-radius-pill);background:var(--hp-color-text);color:var(--hp-color-background);font:var(--hp-font-weight-semibold) var(--hp-font-size-sm)/1 var(--hp-font-family);cursor:pointer;transition:opacity .2s ease,transform .2s ease}
        .service-request-composer__send:disabled{opacity:.35;cursor:not-allowed}
        .service-request-composer__send:not(:disabled):active{transform:scale(.97)}
        .service-request-composer__send svg{width:17px;height:17px}
        .service-request-composer__attachments{display:flex;align-items:center;flex-wrap:wrap;gap:var(--hp-size-8);margin-top:var(--hp-size-10)}
        .service-request-composer__image{position:relative;width:48px;height:48px;overflow:hidden;border-radius:var(--hp-size-8);background:var(--hp-color-background)}
        .service-request-composer__image img{display:block;width:100%;height:100%;object-fit:cover}
        .service-request-composer__image button,.service-request-composer__voice-note button{display:grid;place-items:center;width:20px;height:20px;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.72);color:#fff;font-size:16px;line-height:1;cursor:pointer}
        .service-request-composer__image button{position:absolute;top:3px;right:3px}
        .service-request-composer__voice-note{display:flex;align-items:center;gap:var(--hp-size-8);min-height:36px;padding:0 var(--hp-size-10);border-radius:var(--hp-radius-pill);background:var(--hp-color-background);font:var(--hp-font-weight-medium) var(--hp-font-size-xs)/1 var(--hp-font-family)}
        .service-request-composer__error{margin:var(--hp-size-8) 0 0;color:#e14d58;font:var(--hp-font-weight-regular) var(--hp-font-size-xs)/1.4 var(--hp-font-family)}
        @media(max-width:640px){.kinetic-moodboard__subcategory-panel{gap:0;padding:var(--hp-size-14) 0 max(var(--hp-size-14),env(safe-area-inset-bottom))}.kinetic-moodboard__subcategory-track{padding-right:var(--hp-size-14);padding-left:var(--hp-size-14)}.service-request-composer{margin-top:auto;padding:var(--hp-size-14);border-radius:var(--hp-size-16)}.service-request-composer__input{min-height:54px;max-height:112px}.service-request-composer__heading{font-size:var(--hp-font-size-sm)}}
                /* Keep tile painting isolated so image hover/reveal work stays local. */
        .kinetic-moodboard__tile{contain:paint}
        .kinetic-moodboard__board{backface-visibility:hidden;-webkit-backface-visibility:hidden}
        .kinetic-moodboard__tile img{backface-visibility:hidden;-webkit-backface-visibility:hidden}
        /* Mobile GPUs pay heavily for large live backdrop filters; retain the glass treatment with a lighter blur. */
        @media (hover:none) and (pointer:coarse){
        }
        @media (prefers-reduced-motion:reduce){
        }
        .kinetic-moodboard__hair-services{position:relative;flex:1 1 auto;width:100%;min-height:0;overflow:hidden;padding:0;box-sizing:border-box}
        .kinetic-moodboard--subcategory-board{width:121.95122%;height:121.95122%;min-height:0;transform:scale(.82);transform-origin:top left}
        .kinetic-moodboard--subcategory-board:before{display:none}
        .kinetic-moodboard--subcategory-board .kinetic-moodboard__tile{cursor:default;pointer-events:none}
        .kinetic-moodboard--subcategory-board .kinetic-moodboard__label{opacity:1;visibility:visible}
        .kinetic-moodboard--subcategory-board .kinetic-moodboard__category{font-size:var(--hp-font-size-2xs);line-height:1.15;letter-spacing:0;text-transform:none;opacity:1}
        .kinetic-moodboard--subcategory-board .kinetic-moodboard__tile img{filter:none}
        .kinetic-moodboard--subcategory-board .kinetic-moodboard__viewport{touch-action:none}
        @media(max-width:640px){.kinetic-moodboard__hair-services{padding:0}}
      `}</style>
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
        {selectedCategoryItem && <>
          <div className="kinetic-moodboard__category-toolbar" aria-label="Category actions">
            <button type="button" className="kinetic-moodboard__category-back" aria-label="Back to categories" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); returnToMoodboard(); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            </button>
            <div className="kinetic-moodboard__category-actions">
              <button type="button" aria-label={isSelectedCategorySaved ? "Remove saved category" : "Save category"} aria-pressed={isSelectedCategorySaved} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); toggleSelectedCategorySave(); }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.8L6 21V4.75Z" /></svg>
              </button>
              <button type="button" aria-label="Share category" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); void shareSelectedCategory(); }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.7 10.5 6.6-4M8.7 13.5l6.6 4" /></svg>
              </button>
            </div>
          </div>
          <div className="kinetic-moodboard__subcategory-track" role="group" aria-label="Choose a service" onPointerDown={(event) => event.stopPropagation()} onScroll={handleSubcategoryTrackScroll}>
            {orderedSelectedCategorySubcategories.map((subcategory) => (
              <button key={subcategory.id} type="button" className="kinetic-moodboard__subcategory-chip"
                aria-pressed={selectedSubcategory === subcategory.id} onPointerDown={(event) => event.stopPropagation()} onClick={() => setSelectedSubcategory(subcategory.id)}>
                {subcategory.title}
              </button>
            ))}
          </div>
          <div className="kinetic-moodboard__category-heading-row">
            <h1 className="kinetic-moodboard__category-title">{selectedCategoryItem.category}</h1>
          </div>
        </>}
        <div ref={boardRef} className="kinetic-moodboard__board" style={{ transform: `translate3d(${positionRef.current.x}px,${positionRef.current.y}px,0)` }}>
          {homepageBoardTilesFallback.map((item, index) => {
            const parent = marketItems.find(m => m.id === item.id || item.id.startsWith(m.id + '-'));
            const categorySlug = item.destination?.categorySlug || (parent ? (parent.id === 'spaces' ? 'home-living' : parent.id) : '');
            const subcategorySlug = item.destination?.subcategorySlug || (parent && item.id !== parent.id ? item.id.slice(parent.id.length + 1) : '');
            const tileRow = item.position?.row ?? Math.floor(index / boardColumns);
            const tileColumn = item.position?.column ?? index % boardColumns;
            const tileRows = item.shape?.rows ?? 1;
            const tileColumns = item.shape?.columns ?? 1;
            return (
            <button type="button" className="kinetic-moodboard__tile" key={item.id + '-' + index} data-discovery-category={categorySlug} data-discovery-subcategory={subcategorySlug} data-discovery-tile-key={item.id} onClick={() => { if (dragRef.current.moved) { dragRef.current.moved = false; return; } if (subcategoryBoard) return; if (adminMode) { onItemClick?.(item); return; } openDiscovery(item); }} aria-label={item.title} aria-disabled={subcategoryBoard || !interactive} tabIndex={subcategoryBoard ? -1 : undefined} disabled={!interactive} style={{ '--discover-row': tileRow, gridColumn: `${tileColumn + 1} / span ${tileColumns}`, gridRow: `${tileRow + 1} / span ${tileRows}` } as React.CSSProperties} draggable={false}>
              <SharedImage src={item.image} jxlSrc={item.imageJxl} alt={item.alt} loading="eager" fetchPriority={index < 12 ? 'high' : 'low'} decoding="async" draggable={false} objectPosition={item.objectPosition || 'center'} />
              {showLabels && <span className="kinetic-moodboard__label"><span className="kinetic-moodboard__category">{item.destination?.kind === 'subcategory' ? item.title : item.category}</span></span>}
            </button>
            );
          })}
        </div>
      </div>
      {!adminMode && selectedCategoryItem && (
        <div className="kinetic-moodboard__subcategory-panel" aria-label={`${selectedCategoryItem.category} services`}>
          {selectedCategoryItem.id === 'beauty-grooming' && selectedSubcategory === 'hair-styling-and-treatment' && (
            <section className="kinetic-moodboard__hair-services" aria-label="Hair services">
              <KineticMoodboard
                items={HAIR_SERVICE_TILES}
                columns={6}
                tileWidth={230}
                tileHeight={290}
                gap={16}
                borderRadius={3}
                interactive
                subcategoryBoard
                showLabels
                className="kinetic-moodboard--subcategory-board"
              />
            </section>
          )}
        </div>
      )}

      {!adminMode && !subcategoryBoard && <ServiceRequestComposer
        category={selectedCategoryItem?.category || ''}
        subcategory={selectedSubcategory ? selectedCategorySubcategories.find((subcategory) => subcategory.id === selectedSubcategory)?.title || selectedSubcategory : ''}
        onHome={returnToMoodboard}
        savedDiscoveries={savedDiscoveries}
        recentCategories={recentCategories}
        onSavedDiscoverySelect={openDiscovery}
        onRecentCategorySelect={(category) => {
          const market = marketItems.find((entry) => entry.category === category);
          if (!market) return;
          recordVisitedCategory(market.category);
          selectCategory(market.category);
        }}
      />}

    </section>
  );
};


export default KineticMoodboard;