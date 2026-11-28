const base = (process.env.MARKETPLACE_API_BASE || 'http://127.0.0.1:9999/.netlify/functions').replace(/\/$/, '');
const budgetMs = Number(process.env.MARKETPLACE_API_BUDGET_MS || 800);
const strictPerformance = process.env.MARKETPLACE_API_STRICT_PERFORMANCE === '1';
const endpoints = [
  ['categories', '/marketplace-categories', 'categories'],
  ['subcategories', '/marketplace-subcategories', 'subcategories'],
  ['discovery tiles', '/marketplace-discovery-tiles', 'tiles'],
  ['Poshies products', '/products?storefront=poshies', 'products'],
  ['Yotaabo products', '/products?storefront=yotaabo', 'products'],
];
const rounds = 4; // First round warms local function/runtime; the remaining rounds are measured.
const samples = new Map(endpoints.map(([label]) => [label, []]));
let failures = 0;

async function requestEndpoint(label, path, key, round) {
  const started = performance.now();
  try {
    const response = await fetch(base + path, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
    const elapsed = performance.now() - started;
    const body = await response.json().catch(() => null);
    const valid = response.ok && Array.isArray(body?.[key]);
    if (!valid) {
      console.error(`FAIL ${label}: HTTP ${response.status}, invalid ${key} response`);
      failures++;
    } else if (round > 0) {
      samples.get(label).push(elapsed);
    }
    return valid;
  } catch (error) {
    console.error(`FAIL ${label}: ${error.message}`);
    failures++;
    return false;
  }
}

for (let round = 0; round < rounds; round++) {
  await Promise.all(endpoints.map(([label, path, key]) => requestEndpoint(label, path, key, round)));
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

for (const [label] of endpoints) {
  const values = samples.get(label);
  const result = median(values);
  if (result == null) continue;
  const formatted = values.map((v) => v.toFixed(1)).join(', ');
  console.log(`${label}: median ${result.toFixed(1)}ms; samples [${formatted}]ms`);
  if (result > budgetMs) {
    const message = `WARN ${label} median exceeded ${budgetMs}ms budget`;
    if (strictPerformance) {
      console.error(message);
      failures++;
    } else {
      console.warn(message);
    }
  }
}
if (failures) process.exitCode = 1;
else console.log(`Marketplace API correctness checks ${strictPerformance ? 'and strict performance checks' : 'passed'}.`);
