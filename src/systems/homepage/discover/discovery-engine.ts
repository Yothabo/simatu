export type DiscoveryZoneKey = 'recommended' | 'popular' | 'new_arrivals' | 'explore';
export type DiscoveryZone = { key: DiscoveryZoneKey; label: string; row: number; column: number; rows: number; columns: number; enabled: boolean };
export type DiscoveryWeights = { purchase: number; conversion: number; engagement: number; recency: number; underexposure: number; diversity: number };
export type DiscoveryCandidate = {
  key: string; categorySlug: string; subcategorySlug?: string; productId?: string; storeId?: string;
  publishedAt?: string; impressions: number; clicks: number; saves: number; purchases: number; unitsSold?: number;
  revenue?: number; daysSincePublished?: number; exposureScore?: number; categoryExposure?: number;
};
export type DiscoverySettings = {
  zones: DiscoveryZone[]; weights: DiscoveryWeights; refreshMinutes: number; newArrivalsDays: number;
  minimumImpressions: number; maxPerCategory: number; maxPerStore: number; enabled: boolean;
};
export const DEFAULT_DISCOVERY_ZONES: DiscoveryZone[] = [
  { key: 'recommended', label: 'Recommended', row: 0, column: 0, rows: 4, columns: 4, enabled: true },
  { key: 'popular', label: 'Popular', row: 0, column: 4, rows: 4, columns: 4, enabled: true },
  { key: 'new_arrivals', label: 'New Arrivals', row: 4, column: 0, rows: 4, columns: 4, enabled: true },
  { key: 'explore', label: 'Explore', row: 4, column: 4, rows: 4, columns: 4, enabled: true },
];
export const DEFAULT_DISCOVERY_WEIGHTS: DiscoveryWeights = { purchase: .28, conversion: .2, engagement: .12, recency: .12, underexposure: .16, diversity: .12 };
export const DEFAULT_DISCOVERY_SETTINGS: DiscoverySettings = {
  zones: DEFAULT_DISCOVERY_ZONES, weights: DEFAULT_DISCOVERY_WEIGHTS, refreshMinutes: 60, newArrivalsDays: 30,
  minimumImpressions: 10, maxPerCategory: 4, maxPerStore: 4, enabled: true,
};
const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : 0));
const normalize = (v: number, max: number) => max <= 0 ? 0 : clamp(v / max);
export function scoreDiscoveryCandidate(candidate: DiscoveryCandidate, settings = DEFAULT_DISCOVERY_SETTINGS, cohort?: DiscoveryCandidate[]): number {
  const purchase = normalize(candidate.purchases, Math.max(1, ...((cohort || []).map(c => c.purchases))));
  const ctr = candidate.impressions > 0 ? candidate.clicks / candidate.impressions : 0;
  const conversion = candidate.clicks > 0 ? candidate.purchases / candidate.clicks : 0;
  const engagement = candidate.impressions > 0 ? (candidate.saves + candidate.clicks) / candidate.impressions : 0;
  const recency = candidate.daysSincePublished == null ? 0 : clamp(1 - candidate.daysSincePublished / settings.newArrivalsDays);
  const underexposure = clamp(1 - (candidate.exposureScore ?? candidate.impressions) / Math.max(1, settings.minimumImpressions * 3));
  const categoryDiversity = cohort?.length ? clamp(1 - cohort.filter(c => c.categorySlug === candidate.categorySlug).length / cohort.length) : 1;
  const w = settings.weights;
  return clamp(purchase * w.purchase + conversion * w.conversion + engagement * w.engagement + recency * w.recency + underexposure * w.underexposure + categoryDiversity * w.diversity, 0, 1);
}
function orderByScore(candidates: DiscoveryCandidate[], settings: DiscoverySettings, exclude: Set<string>, mode: DiscoveryZoneKey): DiscoveryCandidate[] {
  const eligible = candidates.filter(c => !exclude.has(c.key));
  const cohort = eligible;
  const sorted = eligible.map(c => ({ c, score: scoreDiscoveryCandidate(c, settings, cohort) })).sort((a,b) => {
    if (mode === 'popular') return (b.c.unitsSold ?? b.c.purchases) - (a.c.unitsSold ?? a.c.purchases) || b.score - a.score;
    if (mode === 'new_arrivals') return (a.c.daysSincePublished ?? Number.MAX_SAFE_INTEGER) - (b.c.daysSincePublished ?? Number.MAX_SAFE_INTEGER) || b.score - a.score;
    if (mode === 'explore') return (a.c.exposureScore ?? a.c.impressions) - (b.c.exposureScore ?? b.c.impressions) || b.score - a.score;
    return b.score - a.score;
  }).map(x => x.c);
  const chosen: DiscoveryCandidate[] = [], categories = new Map<string,number>(), stores = new Map<string,number>();
  for (const c of sorted) {
    const categoryCount=categories.get(c.categorySlug)||0, storeCount=c.storeId?stores.get(c.storeId)||0:0;
    if(categoryCount>=settings.maxPerCategory || (c.storeId && storeCount>=settings.maxPerStore)) continue;
    chosen.push(c);categories.set(c.categorySlug,categoryCount+1);if(c.storeId)stores.set(c.storeId,storeCount+1);
  }
  return chosen;
}
export function selectDiscoveryZones(candidates: DiscoveryCandidate[], settings = DEFAULT_DISCOVERY_SETTINGS, zoneSize = 16): Record<DiscoveryZoneKey, DiscoveryCandidate[]> {
  const selected: Record<DiscoveryZoneKey, DiscoveryCandidate[]> = { recommended: [], popular: [], new_arrivals: [], explore: [] };
  if (!settings.enabled) return selected;
  const claimed = new Set<string>();
  for (const zone of settings.zones.filter(z => z.enabled)) {
    const key = zone.key;
    const capacity = zone.rows * zone.columns || zoneSize;
    const pool = key === 'new_arrivals'
      ? candidates.filter(c => c.daysSincePublished != null && c.daysSincePublished <= settings.newArrivalsDays)
      : key === 'popular'
        ? candidates.filter(c => (c.unitsSold ?? c.purchases) > 0)
        : key === 'explore'
          ? candidates.filter(c => (c.exposureScore ?? c.impressions) <= Math.max(settings.minimumImpressions * 3, 30))
          : candidates;
    selected[key] = orderByScore(pool, settings, claimed, key).slice(0, capacity);
    selected[key].forEach(c => claimed.add(c.key));
  }
  return selected;
}
export function validateDiscoveryZones(zones: DiscoveryZone[]): string | null {
  const cells = new Set<string>();
  for (const zone of zones) {
    if (zone.row < 0 || zone.column < 0 || zone.rows < 1 || zone.columns < 1 || zone.row + zone.rows > 8 || zone.column + zone.columns > 8) return 'Zones must fit inside the 8×8 board.';
    for (let row = zone.row; row < zone.row + zone.rows; row++) for (let col = zone.column; col < zone.column + zone.columns; col++) {
      const cell = row + ':' + col;
      if (cells.has(cell)) return 'Discovery zones cannot overlap.';
      cells.add(cell);
    }
  }
  return null;
}
export function stableRotation<T>(items: T[], seed: string): T[] {
  if (!items.length) return items;
  let hash = 2166136261;
  for (let i=0;i<seed.length;i++) hash = Math.imul(hash ^ seed.charCodeAt(i),16777619);
  const offset = (hash >>> 0) % items.length;
  return items.slice(offset).concat(items.slice(0,offset));
}

export function rotateByDay<T>(items: T[], key: string, date = new Date()): T[] {
  if (!items.length) return items;
  let hash = 2166136261;
  for (let i=0;i<key.length;i++) hash = Math.imul(hash ^ key.charCodeAt(i),16777619);
  const day = Math.floor(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()) / 86400000);
  const offset = ((day + (hash >>> 0)) % items.length + items.length) % items.length;
  return items.slice(offset).concat(items.slice(0,offset));
}

export type MarketplaceSearchProduct = {
  id: string;
  name: string;
  category?: string;
  categorySlug?: string;
  subcategory?: string;
  subcategorySlug?: string;
  brand?: string;
  createdAt?: string;
  salesCount?: number;
  recentSalesCount?: number;
  recentEngagementCount?: number;
  trendScore?: number;
  isRecommended?: boolean;
};

export type MarketplaceProductSection = 'recommended' | 'popular' | 'trending' | 'new-arrivals' | 'featured' | 'all';

export type MarketplaceSectionProduct = MarketplaceSearchProduct & {
  isFeatured?: boolean;
  sortOrder?: number;
  previousSalesCount?: number;
  previousEngagementCount?: number;
  previousTrendScore?: number;
  newArrivalsWindowDays?: number;
};

export function rankMarketplaceProductSection<T extends MarketplaceSectionProduct>(
  products: T[],
  section: MarketplaceProductSection,
  limit = 8,
  now = Date.now(),
): T[] {
  const newestFirst = (a: T, b: T) =>
    (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0);
  const relevance = (a: T, b: T) =>
    recommendationSignal(b) - recommendationSignal(a)
    || (b.recentSalesCount || 0) - (a.recentSalesCount || 0)
    || (b.recentEngagementCount || 0) - (a.recentEngagementCount || 0)
    || newestFirst(a, b)
    || a.name.localeCompare(b.name);

  let eligible = [...products];
  if (section === 'popular') {
    eligible = eligible.filter((product) => (product.salesCount || 0) > 0);
    eligible.sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0) || relevance(a, b));
  } else if (section === 'trending') {
    eligible = eligible.filter((product) =>
      (product.trendScore || 0) > 0
      && (product.trendScore || 0) > (product.previousTrendScore || 0));
    eligible.sort((a, b) => (b.trendScore || 0) - (a.trendScore || 0) || relevance(a, b));
  } else if (section === 'new-arrivals') {
    eligible = eligible.filter((product) => {
      const createdAt = Date.parse(product.createdAt || '');
      const windowDays = Math.max(1, product.newArrivalsWindowDays || 30);
      return Number.isFinite(createdAt) && createdAt > 0
        && createdAt <= now && createdAt >= now - windowDays * 86400000;
    });
    eligible.sort(newestFirst);
  } else if (section === 'featured') {
    eligible = eligible.filter((product) => product.isFeatured === true);
    eligible.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || relevance(a, b));
  } else if (section === 'all') {
    eligible.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || newestFirst(a, b) || a.name.localeCompare(b.name));
  } else {
    // Recommendations need an explicit editorial decision or observed customer
    // activity. A catalogue row by itself is not a recommendation signal.
    eligible = eligible.filter((product) =>
      product.isRecommended === true
      || (product.salesCount || 0) > 0
      || (product.recentEngagementCount || 0) > 0
      || (product.trendScore || 0) > 0);
    eligible.sort((a, b) =>
      (Number(b.isRecommended === true) - Number(a.isRecommended === true))
      || relevance(a, b));
  }
  return eligible.slice(0, Math.max(0, limit));
}

export type RankedMarketplaceProductSections<T extends MarketplaceSectionProduct> =
  Record<MarketplaceProductSection, T[]>;

/**
 * Assigns each product to at most one curated section. "All" is intentionally
 * exhaustive and therefore includes products already shown in curated rails.
 */
export function rankMarketplaceProductSections<T extends MarketplaceSectionProduct>(
  products: T[],
  limit = 8,
  now = Date.now(),
): RankedMarketplaceProductSections<T> {
  const claimed = new Set<string>();
  const sections = {} as RankedMarketplaceProductSections<T>;
  // Reserve newly published inventory before activity-based rails claim it.
  // A new product may also be trending or popular, but each curated product
  // appears in only one rail; the exhaustive All products rail remains separate.
  const priority: MarketplaceProductSection[] = [
    'featured',
    'new-arrivals',
    'trending',
    'popular',
    'recommended',
  ];

  for (const section of priority) {
    const ranked = rankMarketplaceProductSection(products, section, products.length, now);
    sections[section] = ranked
      .filter((product) => !claimed.has(product.id))
      .slice(0, Math.max(0, limit));
    sections[section].forEach((product) => claimed.add(product.id));
  }

  sections.all = rankMarketplaceProductSection(products, 'all', products.length, now);
  return sections;
}

const normalizeSearchText = (value: unknown) => String(value ?? '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

export function rankMarketplaceSearchProducts<T extends MarketplaceSearchProduct>(
  products: T[],
  query: string,
  limit = 8,
): T[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    return [...products]
      .sort((a, b) => recommendationSignal(b) - recommendationSignal(a)
        || Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
        || a.name.localeCompare(b.name))
      .slice(0, limit);
  }

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  return products
    .map((product) => {
      const name = normalizeSearchText(product.name);
      const brand = normalizeSearchText(product.brand);
      const category = normalizeSearchText(product.category);
      const categorySlug = normalizeSearchText(product.categorySlug);
      const subcategory = normalizeSearchText(product.subcategory);
      const subcategorySlug = normalizeSearchText(product.subcategorySlug);
      const fields = [
        { value: name, exact: 120, prefix: 90, contains: 65 },
        { value: brand, exact: 75, prefix: 60, contains: 45 },
        { value: subcategory, exact: 65, prefix: 52, contains: 38 },
        { value: subcategorySlug, exact: 55, prefix: 42, contains: 30 },
        { value: category, exact: 50, prefix: 38, contains: 26 },
        { value: categorySlug, exact: 45, prefix: 34, contains: 22 },
      ];
      let score = 0;
      for (const field of fields) {
        if (!field.value) continue;
        if (field.value === normalizedQuery) score = Math.max(score, field.exact);
        else if (field.value.startsWith(normalizedQuery)) score = Math.max(score, field.prefix);
        else if (field.value.includes(normalizedQuery)) score = Math.max(score, field.contains);
      }
      const matchedTerms = terms.filter((term) => fields.some((field) => field.value.includes(term))).length;
      if (matchedTerms !== terms.length) score = 0;
      else score += matchedTerms * 8;
      return { product, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score
      || recommendationSignal(b.product) - recommendationSignal(a.product)
      || Date.parse(b.product.createdAt || '') - Date.parse(a.product.createdAt || '')
      || a.product.name.localeCompare(b.product.name))
    .slice(0, limit)
    .map((entry) => entry.product);
}

function recommendationSignal(product: MarketplaceSearchProduct): number {
  const recency = Math.max(0, 30 - Math.max(0, (Date.now() - (Date.parse(product.createdAt || '') || 0)) / 86400000));
  return (product.isRecommended ? 1000 : 0)
    + Math.max(0, Number(product.trendScore) || 0) * 3
    + Math.max(0, Number(product.recentSalesCount) || 0) * 4
    + Math.max(0, Number(product.recentEngagementCount) || 0) * 2
    + Math.max(0, Number(product.salesCount) || 0)
    + recency / 30;
}

