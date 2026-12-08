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
