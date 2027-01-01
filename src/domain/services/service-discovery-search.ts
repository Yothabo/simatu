import type { DiscoverySubcategory, ServiceTaxonomyCategory } from './service-taxonomy';

export type ServiceDiscoverySuggestion = {
  kind: 'category' | 'subcategory';
  categoryId: string;
  subcategoryId?: string;
  label: string;
  categoryLabel: string;
  description: string;
  matchedTerm: string;
  score: number;
};

const CATEGORY_TERMS: Readonly<Record<string, readonly string[]>> = {
  'beauty-grooming': ['hairdresser', 'hair salon', 'barber', 'braids', 'nails', 'makeup artist', 'beautician', 'spa'],
  'home-property': ['building', 'construction', 'renovation', 'home repair', 'house repairs', 'property repairs', 'tradesperson', 'builder', 'bricklayer', 'tiler', 'plasterer', 'drywall'],
  'technology-digital': ['computer', 'laptop', 'phone', 'website', 'software', 'it technician', 'tech support'],
  'african-traditional': ['traditional clothing', 'cultural craft', 'heritage craft', 'traditional wear', 'indigenous craft', 'traditional artisan', 'artisan', 'beadwork'],
  'fashion-textile-services': ['seamstress', 'dressmaker', 'tailor', 'clothing repair', 'alterations', 'fashion designer'],
  automotive: ['mechanic', 'car repair', 'vehicle repair', 'panel beater', 'car service'],
  'events-entertainment': ['event planner', 'party planner', 'event coordination', 'event coordinator', 'dj', 'entertainer'],
  'food-catering': ['chef', 'cook', 'catering', 'meal preparation'],
  'education-skills': ['tutor', 'teacher', 'lessons', 'training', 'coach'],
  'health-wellness': ['therapist', 'wellness', 'health practitioner'],
  'professional-business': ['accountant', 'lawyer', 'bookkeeper', 'consultant'],
  'transport-moving': ['mover', 'moving company', 'courier', 'driver', 'delivery'],
  'kids-family': ['babysitter', 'childcare', 'nanny', 'caregiver'],
  'pets-animal-care': ['pet groomer', 'dog walker', 'pet sitter', 'vet'],
  'creative-media': ['photographer', 'videographer', 'designer', 'content creator'],
  'cleaning-hygiene': ['cleaner', 'house cleaning', 'office cleaning', 'deep clean'],
  'agriculture-outdoor': ['gardener', 'landscaper', 'lawn care', 'tree felling', 'irrigation'],
  'lifestyle-personal-assistance': ['personal assistant', 'concierge', 'errands', 'home organiser'],
};

const SUBCATEGORY_TERMS: Readonly<Record<string, readonly string[]>> = {
  'coordination': ['event coordination', 'event coordinator', 'on the day coordination'],
  'traditional-tailoring': ['traditional tailor', 'traditional clothing alterations', 'cultural clothing tailor'],
  'traditional-wear-design-and-made-to-measure-manufacturing': ['cultural wear', 'traditional wear', 'made to measure cultural attire'],
  beadwork: ['beadwork', 'bead work', 'beads', 'custom beadwork', 'bead artist'],
  'cultural-attire-styling': ['cultural attire styling', 'traditional outfit styling'],
  'traditional-craft-commissions': ['traditional craft commission', 'commissioned cultural craft'],
  'ceremonial-preparation': ['ceremonial preparation', 'cultural ceremony preparation'],
  'cultural-event-services': ['cultural ceremony services', 'traditional ceremony support', 'cultural ceremony facilitation'],
  'heritage-and-cultural-consulting': ['heritage consulting', 'cultural consulting'],
  'african-textile-craft': ['african textile work', 'custom african textile', 'textile alteration'],
  'cooking-lessons': ['cooking lessons', 'cooking classes', 'cooking instruction', 'learn to cook'],
  plumbing: ['plumber', 'plumbers', 'blocked drain', 'drain unblocking', 'leak repair', 'geyser repair', 'water pipe', 'burst pipe', 'sewer'],
  electrical: ['electrician', 'electrical fault', 'wiring', 'db board', 'distribution board', 'plug point', 'lighting installation', 'certificate of compliance', 'coc'],
  'handyman-callouts': ['handyman', 'odd jobs', 'general repairs', 'small repairs', 'maintenance callout'],
  'carpentry-and-joinery': ['carpenter', 'woodwork', 'cabinet maker', 'cupboards', 'built in cupboards', 'doors', 'shelving'],
  painting: ['painter', 'house painting', 'interior painting', 'exterior painting', 'wall painting'],
  'roofing-and-waterproofing': ['roofer', 'roof repair', 'roof leak', 'waterproofing', 'damp proofing', 'gutters'],
  'appliance-repair': ['appliance technician', 'washing machine repair', 'fridge repair', 'refrigerator repair', 'oven repair', 'stove repair'],
  'furniture-assembly': ['flat pack assembly', 'ikea assembly', 'furniture installation'],
  'interior-design': ['interior decorator', 'space planning', 'room design'],
  'property-maintenance': ['building maintenance', 'property repairs', 'facility maintenance'],
  'pest-control': ['exterminator', 'fumigation', 'termite treatment', 'cockroach treatment', 'rodent control'],
  'bricklaying-and-blockwork': ['bricklaying', 'bricklayer', 'block laying', 'blockwork', 'masonry', 'boundary wall', 'garden wall'],
  'internal-wall-construction': ['internal wall', 'wall construction', 'partition wall', 'room division', 'masonry wall'],
  'drywall-and-partitioning': ['drywall', 'dry wall', 'drywalling', 'partitioning', 'gypsum board', 'plasterboard', 'stud wall'],
  'plastering-and-skimming': ['plasterer', 'plastering', 'skimming', 'rendering', 'wall plaster'],
  'tiling-and-regrouting': ['tiling', 'tiler', 'tile installation', 'floor tiles', 'wall tiles', 'bathroom tiles', 'shower tiles', 'regrouting', 'grouting', 'splashback'],
  'screeding-and-floor-levelling': ['screeding', 'floor screed', 'floor levelling', 'floor leveling', 'self levelling', 'self leveling'],
  'flooring-installation-and-repair': ['flooring', 'floor installer', 'laminate flooring', 'vinyl flooring', 'wood flooring', 'parquet', 'epoxy floor', 'floor repair'],
  'concrete-and-foundations': ['concrete', 'concreting', 'foundations', 'foundation', 'concrete slab', 'slabs', 'formwork'],
  'building-renovations-and-extensions': ['builder', 'building contractor', 'renovations', 'home renovation', 'house extension', 'building extension'],
  'demolition-and-rubble-removal': ['demolition', 'strip out', 'rubble removal', 'building waste', 'site clearing'],
  'ceilings-and-insulation': ['ceilings', 'ceiling installer', 'bulkhead', 'cornice', 'roof insulation', 'thermal insulation'],
  'glazing-and-aluminium': ['glazier', 'glazing', 'glass replacement', 'aluminium windows', 'aluminum windows', 'aluminium doors', 'shopfront'],
};

export const normalizeDiscoveryQuery = (value: string): string =>
  value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');

const scoreMatch = (query: string, label: string, terms: readonly string[]): { score: number; matchedTerm: string } | null => {
  const normalizedLabel = normalizeDiscoveryQuery(label);
  if (normalizedLabel === query) return { score: 0, matchedTerm: label };
  if (normalizedLabel.startsWith(query)) return { score: 1, matchedTerm: label };
  if (normalizedLabel.includes(query)) return { score: 2, matchedTerm: label };
  let best: { score: number; matchedTerm: string } | null = null;
  for (const rawTerm of terms) {
    const term = normalizeDiscoveryQuery(rawTerm);
    if (!term) continue;
    const score = term === query ? 3 : term.startsWith(query) ? 4 : term.includes(query) ? 5 : query.split(' ').every((token) => term.split(' ').some((word) => word.startsWith(token))) ? 6 : -1;
    if (score >= 0 && (!best || score < best.score)) best = { score, matchedTerm: rawTerm };
  }
  return best;
};

export function searchServiceDiscovery(
  query: string,
  categories: readonly ServiceTaxonomyCategory[],
  subcategories: Readonly<Record<string, readonly DiscoverySubcategory[]>>,
  options: { categoryId?: string; limit?: number } = {},
): ServiceDiscoverySuggestion[] {
  const normalized = normalizeDiscoveryQuery(query);
  if (!normalized) return [];
  const limit = Math.max(1, Math.min(20, options.limit ?? 8));
  const results: ServiceDiscoverySuggestion[] = [];
  for (const category of categories) {
    if (!options.categoryId) {
      const match = scoreMatch(normalized, category.category, CATEGORY_TERMS[category.id] || []);
      if (match) results.push({
        kind: 'category', categoryId: category.id, label: category.category,
        categoryLabel: category.category, description: category.title,
        matchedTerm: match.matchedTerm, score: match.score,
      });
    }
    if (options.categoryId && category.id !== options.categoryId) continue;
    for (const subcategory of subcategories[category.id] || []) {
      const match = scoreMatch(normalized, subcategory.title, [
        ...(subcategory.terms || []), ...(SUBCATEGORY_TERMS[subcategory.id] || []),
      ]);
      if (!match) continue;
      results.push({
        kind: 'subcategory', categoryId: category.id, subcategoryId: subcategory.id,
        label: subcategory.title, categoryLabel: category.category,
        description: subcategory.description, matchedTerm: match.matchedTerm,
        score: match.score,
      });
    }
  }
  return results.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label)).slice(0, limit);
}
