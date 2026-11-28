const base = (process.env.MARKETPLACE_API_BASE || 'http://127.0.0.1:9999/.netlify/functions').replace(/\/$/, '');
const budgetMs = Number(process.env.MARKETPLACE_API_BUDGET_MS || 800);
const endpoints = [
  ['categories', '/marketplace-categories', 'categories'],
  ['subcategories', '/marketplace-subcategories', 'subcategories'],
  ['discovery tiles', '/marketplace-discovery-tiles', 'tiles'],
];
let failures = 0;
for (const [label, path, key] of endpoints) {
  const started = performance.now();
  try {
    const response = await fetch(base + path, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    const elapsed = performance.now() - started;
    const body = await response.json().catch(() => null);
    const valid = response.ok && Array.isArray(body?.[key]);
    console.log(`${valid ? 'PASS' : 'FAIL'} ${label}: HTTP ${response.status}, ${elapsed.toFixed(1)}ms, ${valid ? body[key].length : 'invalid response'} items`);
    if (!valid) failures++;
    if (valid && elapsed > budgetMs) {
      console.warn(`WARN ${label} exceeded ${budgetMs}ms target`);
      failures++;
    }
  } catch (error) {
    console.error(`FAIL ${label}: ${error.message}`);
    failures++;
  }
}
if (failures) process.exitCode = 1;
else console.log('Marketplace API smoke/performance checks passed.');
