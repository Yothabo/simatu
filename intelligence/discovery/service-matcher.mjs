const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const AVAILABILITY_STATES = new Set(['available', 'unavailable']);

function normalize(value) {
  return String(value || '').normalize('NFKC').toLocaleLowerCase('en-ZA').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function tokens(value) {
  return [...new Set(normalize(value).split(/\s+/).filter(token => token.length > 1))];
}

function isEligible(record) {
  return record && typeof record === 'object'
    && UUID.test(record.service_id || '')
    && typeof record.title === 'string' && record.title.trim().length > 0
    && SLUG.test(record.category_slug || '')
    && SLUG.test(record.subcategory_slug || '')
    && typeof record.provider_display_name === 'string' && record.provider_display_name.trim().length > 0
    && record.is_published === true
    && record.is_discoverable === true
    && record.provider_is_active === true
    && record.is_suspended !== true;
}

function scoreRecord(record, queryTokens, normalizedQuery) {
  if (queryTokens.length === 0) return { score: 0, reasons: [] };
  const title = normalize(record.title);
  const description = normalize(record.description);
  const publicTerms = Array.isArray(record.public_search_terms)
    ? normalize(record.public_search_terms.filter(value => typeof value === 'string').join(' '))
    : '';
  let score = 0;
  const reasons = [];
  if (normalizedQuery && title.includes(normalizedQuery)) {
    score += 100;
    reasons.push('title_phrase');
  }
  const titleWords = title.split(' ');
  const publicWords = publicTerms.split(' ');
  const descriptionWords = description.split(' ');
  const titleMatches = queryTokens.filter(token => titleWords.includes(token));
  const publicMatches = queryTokens.filter(token => publicWords.includes(token));
  const descriptionMatches = queryTokens.filter(token => descriptionWords.includes(token));
  if (titleMatches.length) {
    score += titleMatches.length * 20;
    reasons.push('title_terms');
  }
  if (publicMatches.length) {
    score += publicMatches.length * 10;
    reasons.push('public_terms');
  }
  if (descriptionMatches.length) {
    score += descriptionMatches.length * 3;
    reasons.push('description_terms');
  }
  return { score, reasons };
}

function publicProjection(record, score, reasons) {
  const projected = {
    service_id: record.service_id,
    title: record.title.trim(),
    description: typeof record.description === 'string' ? record.description.trim() : '',
    category_slug: record.category_slug,
    subcategory_slug: record.subcategory_slug,
    provider_display_name: record.provider_display_name.trim(),
    match_score: score,
    match_reasons: reasons,
  };
  if (AVAILABILITY_STATES.has(record.availability_state)) {
    projected.availability_state = record.availability_state;
  }
  return projected;
}

/**
 * Deterministic service matching over an explicit public service projection.
 * No database, model, memory, network, identity, pricing or mutation dependency is used.
 */
export function matchPublishedServices(records, {
  categorySlug,
  subcategorySlug,
  query = '',
  limit = 24,
} = {}) {
  if (!Array.isArray(records)) throw new TypeError('Service records must be an array.');
  if (categorySlug !== undefined && !SLUG.test(categorySlug)) throw new TypeError('categorySlug is invalid.');
  if (subcategorySlug !== undefined && !SLUG.test(subcategorySlug)) throw new TypeError('subcategorySlug is invalid.');
  if (typeof query !== 'string' || query.length > 160) throw new TypeError('query must be a string of at most 160 characters.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new RangeError('limit must be an integer between 1 and 50.');

  const normalizedQuery = normalize(query);
  const queryTokens = tokens(query);
  return records
    .filter(isEligible)
    .filter(record => categorySlug === undefined || record.category_slug === categorySlug)
    .filter(record => subcategorySlug === undefined || record.subcategory_slug === subcategorySlug)
    .map(record => {
      const { score, reasons } = scoreRecord(record, queryTokens, normalizedQuery);
      return { record, score, reasons };
    })
    .filter(item => queryTokens.length === 0 || item.score > 0)
    .sort((a, b) => b.score - a.score
      || a.record.category_slug.localeCompare(b.record.category_slug)
      || a.record.subcategory_slug.localeCompare(b.record.subcategory_slug)
      || normalize(a.record.title).localeCompare(normalize(b.record.title))
      || a.record.service_id.localeCompare(b.record.service_id))
    .slice(0, limit)
    .map(item => publicProjection(item.record, item.score, item.reasons));
}
