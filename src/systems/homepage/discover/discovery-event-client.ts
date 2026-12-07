type DiscoveryImpression = {
  category_slug: string;
  subcategory_slug: string;
};

const MAX_BATCH_SIZE = 50;
const FLUSH_THRESHOLD = 12;
const FLUSH_DELAY_MS = 500;
const RETRY_DELAY_MS = 400;

const IMPRESSION_STORAGE_KEY = 'simatu:discovery:impressions:v1';
let activeDay = new Date().toISOString().slice(0, 10);
const loadSeenImpressions = (day: string) => {
  if (typeof window === 'undefined') return new Set<string>();
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(IMPRESSION_STORAGE_KEY) || 'null');
    return stored?.day === day && Array.isArray(stored.keys)
      ? new Set<string>(stored.keys.filter((key: unknown): key is string => typeof key === 'string'))
      : new Set<string>();
  } catch {
    return new Set<string>();
  }
};
const seenImpressions = loadSeenImpressions(activeDay);
const persistSeenImpressions = () => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(IMPRESSION_STORAGE_KEY, JSON.stringify({ day: activeDay, keys: [...seenImpressions] }));
  } catch {
    // Storage may be unavailable; in-memory dedupe still applies.
  }
};
let pendingImpressions: DiscoveryImpression[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushInFlight = false;

const postImpressions = async (events: DiscoveryImpression[]) => {
  const response = await fetch('/api/marketplace-discovery-event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      events: events.map((event) => ({ event_type: 'impression', ...event })),
    }),
    keepalive: true,
  });
  if (!response.ok) throw new Error(`Discovery impression request failed (${response.status})`);
};

const scheduleFlush = () => {
  if (flushTimer !== null || pendingImpressions.length === 0) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushDiscoveryImpressions();
  }, FLUSH_DELAY_MS);
};

const flushDiscoveryImpressions = async () => {
  if (flushInFlight || pendingImpressions.length === 0) return;
  flushInFlight = true;
  const batch = pendingImpressions.splice(0, MAX_BATCH_SIZE);
  try {
    await postImpressions(batch);
  } catch {
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    try {
      await postImpressions(batch);
    } catch {
      // Analytics are best-effort; a failed retry must not block future batches.
    }
  } finally {
    flushInFlight = false;
    if (pendingImpressions.length > 0) scheduleFlush();
  }
};

export const flushPendingDiscoveryImpressions = () => {
  if (flushTimer !== null) clearTimeout(flushTimer);
  flushTimer = null;
  void flushDiscoveryImpressions();
};

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushPendingDiscoveryImpressions);
}

export const trackDiscoveryImpressions = (events: DiscoveryImpression[]) => {
  if (!events.length) return;
  const today = new Date().toISOString().slice(0, 10);
  if (today !== activeDay) {
    activeDay = today;
    seenImpressions.clear();
    persistSeenImpressions();
  }

  for (const event of events) {
    const category = event.category_slug.trim();
    const subcategory = event.subcategory_slug.trim();
    if (!category) continue;
    const key = `${category}:${subcategory}`;
    if (seenImpressions.has(key)) continue;
    seenImpressions.add(key);
    pendingImpressions.push({ category_slug: category, subcategory_slug: subcategory });
  }
  persistSeenImpressions();

  if (pendingImpressions.length >= FLUSH_THRESHOLD) {
    if (flushTimer !== null) clearTimeout(flushTimer);
    flushTimer = null;
    void flushDiscoveryImpressions();
  } else {
    scheduleFlush();
  }
};
