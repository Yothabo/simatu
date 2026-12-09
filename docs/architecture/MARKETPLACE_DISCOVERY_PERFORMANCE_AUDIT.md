# Marketplace Discovery Performance Audit — SIM-012

- **Audit date:** 7 December 2026 (UTC)
- **Repository:** `Yothabo/simatu`
- **Branch:** `codex/simatu-work`
- **SIM-005 implementation:** `761f74d996b9e436803f15ae8ed9b913bac015c5`
- **Audit task activation:** `0a685e3ef88a09707a90994bfee3853db925534e`

**Evidence classification:** source inspection, Git history, read-only Beta Supabase database/log queries, and a Vercel branch-preview HTTP check. No production data, schema, configuration, or deployment was changed.

## Executive assessment

SIM-005 reduced the normal Moodboard's source-level initial GET request count from five to one. The fixed 64-tile manifest removes runtime category, subcategory, layout, and product fetches from the initial Moodboard mount; the remaining request retrieves managed discovery-tile artwork. Impression events are batched.

**This is not yet a verified 80% end-to-end performance improvement.** The removed product request was not redundant: `KineticMoodboard` still renders category product sections and predictive-search results from `networkProducts`. SIM-005 removed the live `/api/marketplace-products` fetch and changed the initial state to `MOCK_NETWORK_PRODUCTS`. The local tile-click path still renders trending, recommended, popular, new-arrival, featured, and all-product sections from that mock array. Kids service offerings are also hard-coded. The request reduction therefore includes a loss of live catalogue data and is not an apples-to-apples performance comparison.

The separate `MarketplaceProductDiscoveryPage` still calls `/api/marketplace-products`, but `KineticMoodboard.openDiscovery()` selects a category in-place; it does not navigate the user to that separate page. The live API path therefore does not repair the in-place Moodboard category journey.

Database executor timings observed in `pg_stat_statements` are generally low, but the statistics are cumulative from the 29 October 2026 reset and cannot be attributed to the SIM-005 deployment. A limited HTTP probe of the candidate Netlify-hosted Beta URL captured static document/asset sizes and response timings, but its marketplace API/function routes returned 404/SPA HTML. No valid Netlify function timings, browser runtime timings, or real-device rendering measurements were available. The audit can identify a high-priority data correctness regression, but cannot substantiate production user-perceived latency improvement.

## 1. Request and data-flow assessment

### 1.1 Moodboard initial mount

| Observation | Before SIM-005 | After SIM-005 | Evidence / qualification |
|---|---:|---:|---|
| Initial GET endpoints | 5 | 1 | Source-level comparison of `KineticMoodboard.tsx` at `650aada` and `761f74d` |
| Managed discovery artwork | Requested | Requested | `/api/marketplace-discovery-tiles` |
| Category/subcategory metadata | Requested on the former normal mount | Admin-only in the Moodboard | Static taxonomy/manifest now drives normal presentation |
| Discovery layout | Requested | No Moodboard caller | The manifest owns fixed 8×8 geometry |
| Product catalogue | Live GET | No GET; mock array used | This is a functional regression, not a safe request elimination |
| Impression events | Individual event requests | Batched | Up to 50 per batch; flush at 12 or after 500 ms |

The current normal interactive Moodboard requests `/api/marketplace-discovery-tiles` once when it mounts, unless it is decorative-only or supplied caller items. Browser/CDN caching may reduce network transfer on a warm visit, but no browser waterfall was available to quantify cold-versus-warm request behavior.

The impression client deduplicates category/subcategory impressions per tab/day, queues events, sends a batch of up to 50, flushes at 12 events or after 500 ms, retries a failed batch once, and attempts a `pagehide` flush. Tile click tracking remains a direct POST per click; click events are not part of the impression batch.

### 1.2 Confirmed product-data regression

Git history shows the following change between the pre-SIM-005 parent (`650aada`) and SIM-005 (`761f74d`):

- Before: public interactive Moodboard state started empty and a `useEffect` fetched `/api/marketplace-products`, mapped live server response fields, populated `networkProducts`, and managed loading/error state.
- After: the live fetch and its mapping/loading/error lifecycle were removed; `networkProducts` is initialized directly from `MOCK_NETWORK_PRODUCTS`.
- The current component still reads `networkProducts` for predictive search and for multiple category product sections. The tile click calls `openDiscovery()`, which selects the category in the same component, so those mock-backed sections are on the primary Moodboard journey.
- `KIDS_SERVICE_OFFERINGS` remains hard-coded and is rendered as available services for selected Kids subcategories.

The dedicated `src/systems/homepage/pages/MarketplaceProductDiscoveryPage.tsx` continues to fetch `/api/marketplace-products` and filter the server response. That is a separate route and is not the in-place category selection path opened by the Moodboard tile click. It also falls back to `getFashionMockProducts()` whenever the live API yields no matching Fashion products; this fallback is not visibly restricted to test or development builds.

**Impact:** visitors can be shown generated/mock product names, prices, images, and hard-coded service offers instead of current published marketplace inventory and bookable provider services. The client also cannot reflect real stock/publication changes in these sections. The separate Fashion page fallback can likewise show mock products when the live catalogue has no matching rows. These behaviors conflict with the data-ownership boundary documented in `MARKETPLACE_DISCOVERY_DATA_ARCHITECTURE.md`.

**Priority:** P1 — restore correct live catalogue/service sourcing before treating the optimization as production-ready.

### 1.3 Server-side ownership and cache boundaries

The live product endpoint remains implemented in `netlify/functions/marketplace-products.mjs`, backed by the server-side PostgreSQL pool. The separate product discovery page calls this endpoint rather than directly querying the protected marketplace catalogue from browser code. SIM-012 found no reason to weaken that server-owned boundary.

The taxonomy cache remains bounded to subcategory reference data, with a 60-second fresh TTL, a five-minute stale-if-error window, in-flight request deduplication, and invalidation on sign-in, sign-out, and user updates. It must not be repurposed to cache products, prices, inventory, service availability, bookings, or transactional state.

## 2. Beta database observations

Read-only row counts from the connected Simatu Beta database:

| Table/data set | Rows |
|---|---:|
| Marketplace categories | 18 |
| Marketplace subcategories | 87 |
| Discovery tiles | 0 |
| Marketplace content media | 0 |
| Marketplace products | 0 |
| Marketplace product variants | 0 |

These empty product/media/tile tables explain why no realistic catalogue or managed-artwork scale test is possible against the current Beta dataset.

Read-only `pg_stat_statements` observations from the active Simatu Supabase project:

**Statistics reset:** 29 October 2026 04:27:33 UTC. All values below are cumulative since that reset, not a clean post-SIM-005 measurement window.

| Query family | Calls | Mean execution | Maximum execution |
|---|---:|---:|---:|
| Category lookup by slug/publication | 4,260 | 0.104 ms | 22.697 ms |
| Discovery tile SELECT | 169 | 0.160 ms | 2.175 ms |
| Category list with media | 250 | 0.248 ms | 3.753 ms |
| Category + subcategory list | 182 | 0.315 ms | 6.297 ms |
| Subcategory list with category/media | 250 | 0.485 ms | 4.084 ms |
| Full category/subcategory/media join | 292 | 1.010 ms | 6.718 ms |
| Product scoring / sales aggregation | 19 | 1.370 ms | 4.683 ms |
| Discovery metric aggregation | 248 | 2.437 ms | 25.750 ms |
| Batched discovery event insert | 455 | 1.613 ms | 51.401 ms |
| Single-event discovery insert | 3,946 | 0.627 ms | 102.294 ms |

These figures suggest that the observed database execution time for taxonomy and discovery queries is not, by itself, evidence of a sustained database bottleneck. They do not include Netlify function startup, pool acquisition, network transit, response serialization, payload transfer, browser parsing, image decode, or rendering. The single-event and batch statement counts also overlap different periods and cannot establish a before/after event-volume ratio without a bounded measurement window.

### 2.1 Discovery event data

Read-only aggregate query results:

- 619 stored events in total: 499 impressions and 120 clicks.
- Four distinct pseudonymous session keys across the observed event history.
- Observed event window: 29 November through 7 December 2026; latest event at 18:20:41.402 UTC on 7 December.
- The latest events are not attributable to the optimized branch: GitHub `beta` still points to `78ce898b9e2b6b4c2c2d506204df834c5c1e7707` (26 November 2026), and the candidate Netlify site returns 404 for all five marketplace API paths.

The event history is not a valid post-deployment performance sample for SIM-005. The counts are a small sample across four pseudonymous keys, not a representative traffic or capacity benchmark.

### 2.2 Supabase edge-log coverage

The last-24-hour Supabase edge-log sample contained Auth routes (`/auth/v1/user`, `/auth/v1/token`, and `/auth/v1/logout`) only. It did not provide Netlify function request durations or invocation counts. These Auth observations must not be attributed to the Moodboard API or used as a proxy for Netlify performance.

## 3. Deployment and runtime measurement coverage

| Environment | Evidence obtained | What remains unverified |
|---|---|---|
| Source / Git | Before/after source diff, endpoint call sites, task commit history | Browser-executed behavior and user-perceived timings |
| Vercel branch preview | `codex/simatu-work` deployment for `0a685e3` reached `READY`; homepage returned 200 | It is not the Netlify Beta environment |
| Vercel preview API paths | Requests to `/api/marketplace-discovery-tiles` and `/api/marketplace-products` returned the SPA `index.html` fallback | Netlify function routes are not served by this Vercel preview; it cannot validate these API journeys |
| Candidate Netlify Beta (`https://simatu.netlify.app`) | Homepage and assets 200; all five marketplace `/api/*` routes return 404 HTML. GitHub `beta` tip is `78ce898b` (26 Nov), behind `codex/simatu-work` at `0a685e3` (7 Dec). Direct `/.netlify/functions/*` paths return SPA HTML. Netlify deployment SHA remains unverified. | Function execution, valid API payloads, current optimized-branch deployment, cold/warm application journey, function invocations/durations, pool wait |
| Browser / mobile | Selenium WebDriver dependency exists; no Chromium, ChromeDriver, Firefox, or Playwright browser binary is installed in the sandbox | First meaningful render, tile readiness, LCP, INP, CLS, image decode, memory/heap, scroll frame rate, Android device behavior |
| Supabase Beta DB | Read-only cumulative SQL statistics and discovery event aggregates | Per-deployment query attribution and end-to-end API timings |

### 3.1 Candidate Netlify Beta HTTP probe

**Probe window:** 7 December 2026, approximately 18:20–18:24 UTC. **Vantage:** Vercel sandbox in `cpt1`, using `curl`; this is not a mobile browser or an on-device measurement. The deployment SHA/branch could not be confirmed.

| Resource | Result | Bytes | TTFB range | Total-time range | Notes |
|---|---|---:|---:|---:|---|
| `/` | 200 HTML | 1,935 | 1.22–1.36 s | 1.22–1.36 s | `public,max-age=0,must-revalidate` |
| `/assets/main-5dbabaee.js` | 200 JavaScript | 190,226 | 1.13–1.34 s | 2.37–2.45 s | One-year immutable cache header |
| `/assets/index-2e223d49.css` | 200 CSS | 49,606 | 1.23–2.00 s | 1.90–2.67 s | One-year immutable cache header |
| All five marketplace API routes (`discovery-tiles`, `discovery-layout`, `categories`, `subcategories`, `products`) | 404 HTML | 3,775 each | 0.99–1.50 s | 0.99–1.50 s | Not JSON; static not-found page |

Direct `/.netlify/functions/marketplace-products` and `/.netlify/functions/marketplace-discovery-tiles` requests returned the 1,935-byte SPA HTML with status 200, not function JSON. This indicates that the probed site did not serve these function routes at measurement time. It may be a stale or differently configured Beta deployment; without Netlify deployment metadata this cannot be attributed to the current `codex/simatu-work` commit. The API timings above are 404-page timings and must not be represented as function latency. `curl` did not request browser compression, so asset byte counts are the uncompressed response sizes. The two passes are simple repeat probes, not a controlled cache-cold/cache-warm experiment.

The existing `tests/e2e/marketplace-discovery.e2e.mjs` checks that Moodboard tiles render and fit desktop/mobile viewport dimensions. It is not a performance benchmark: it does not record request waterfalls, response bytes, Web Vitals, memory, frame rate, or whether product results came from the live catalogue. Its default browser paths target Termux binaries, which are absent in this sandbox.

### 3.2 Current branch production-build asset baseline

`npm run build` passed on the audited branch after the report was added: task register validation, task scope guard, TypeScript, architecture checks, Vite production build, and file-size checks all completed. Vite transformed 520 modules in 6.35 seconds. The build emitted:

| Artifact | Raw size | Gzip estimate |
|---|---:|---:|
| HTML entry | 1.56 kB | 0.68 kB |
| Initial JS entry (`main-7564dd3b.js`) | 186.13 kB | 61.04 kB |
| Initial CSS (`index-f95d0676.css`) | 54.67 kB | 10.42 kB |
| JPEG XL decoder WASM | 849.24 kB | Not reported by Vite |
| JPEG XL encoder WASM | 1,363.82 kB | Not reported by Vite |

The two WASM files are emitted assets; this build output does not establish whether, when, or how much of them the browser downloads during the Moodboard journey. These are build artifact sizes, not real browser transfer sizes or render timings. The build-size checker passed but retained maintainability warnings, including `KineticMoodboard.tsx` at 1,098 lines and several existing CSS files above the 300-line threshold. The four relevant discovery/cache unit-test files also passed: 20 tests across 4 files.

## 4. Findings and priority

| ID | Priority | Finding | Confidence | User / operational impact |
|---|---|---|---|---|
| SIM012-F01 | P1 | SIM-005 removed the live product fetch from `KineticMoodboard` while leaving product/search sections wired to `MOCK_NETWORK_PRODUCTS`; Kids service offers remain hard-coded; Fashion discovery also has an unguarded mock fallback | High — verified by before/after Git diff and current call sites | Incorrect public catalogue, stale/fabricated prices and images, and non-live service offers across discovery journeys |
| SIM012-F02 | P1 | The claimed 5-to-1 initial request reduction is not a like-for-like performance result because the product data request was removed while its UI still renders | High — verified by source comparison | Overstates optimization and hides lost functionality |
| SIM012-F03 | P2 | No deployment-attributed Beta application evidence is available; the candidate Netlify site returns 404 for marketplace API paths, and function timings/invocations and browser waterfalls were not captured | High — tool/runtime coverage confirmed | Cannot validate latency, capacity, or real user improvement |
| SIM012-F04 | P2 | Existing E2E coverage verifies basic tile rendering/responsiveness but not live product sourcing or performance budgets | High — test source inspected | Regression passed source/build validation without a test detecting the data-source loss |
| SIM012-F05 | P3 | Impression events are batched, but click events still issue one POST per click | High — current source inspected | A request per click remains; observed click sample is small, so impact is currently unquantified and likely lower than F01 |
| SIM012-F06 | P3 | Database timings are cumulative since 29 October and cannot be tied to a specific deployment or journey | High — `pg_stat_statements_info.stats_reset` inspected | Avoids misleading before/after database claims; requires bounded future measurement |
| SIM012-F07 | P2 | The GitHub `beta` branch is behind the optimized work branch, and the candidate Netlify site returns 404 HTML for all five marketplace API routes | High for branch divergence; medium for mapping the public site to that branch | The candidate Beta environment cannot exercise the optimized marketplace API journeys; verify deployment identity and function routing before using it as a benchmark target |
| SIM012-F08 | P1 | All 64 Moodboard tile images are marked eager, including off-screen tiles | High — explicit `loading="eager"` on every tile; first 12 high priority, remainder low priority | Potentially avoidable mobile image transfer/decode and memory pressure; runtime impact not measured |
| SIM012-F09 | P2 | Product discovery fetches the full active catalogue and hydrates variants/attributes for all returned products | High — page omits supported category/subcategory query params; endpoint has no pagination | Unnecessary transfer/query fan-out as catalogue grows; current Beta has zero products, so scale impact is not yet measurable |
| SIM012-F10 | P2 | Beta has no managed discovery tile or marketplace content-media rows | High — exact read-only row counts | Managed artwork cannot be evaluated with the current empty data set; seed approved records through the authorized admin workflow before measuring this path |

## 5. Prioritized remediation backlog

1. **P1 — Restore live product data in the in-place Moodboard category journey.** Load server-owned `/api/marketplace-products` data when a category/product panel is first opened (rather than eagerly on initial Moodboard mount), preserve loading/error/empty states, and reuse only a bounded cache appropriate for catalogue freshness. Ensure predictive search and all category product sections use the same live response. Remove or explicitly test-gate the Fashion mock fallback in `MarketplaceProductDiscoveryPage`. Do not expose direct browser reads of protected tables or cache price/inventory/transactional state as static configuration.
2. **P1 — Remove public hard-coded service offers.** Replace `KIDS_SERVICE_OFFERINGS` with the approved provider-service/booking source. Service cards must reflect actual provider publication, pricing, and booking availability; do not represent mock offers as live services.
3. **P1 — Add regression coverage for data provenance.** Test that a Moodboard category open requests or reuses the live product API, renders returned server products, handles API failure/empty inventory, and does not render mock catalogue entries in production mode. Add equivalent coverage for service availability and predictive search.
4. **P1 — Defer off-screen Moodboard tile images.** Keep eager/high priority limited to the initial visible tile set; use lazy loading for off-screen tiles and verify stable dimensions/CLS on mobile.
5. **P2 — Filter and bound product discovery.** Pass the selected `category` and `subcategory_id` to the existing API filters, add bounded pagination where the product journey requires it, and avoid hydrating variants/attributes that the current view does not need.
6. **P2 — Verify the Netlify Beta deployment target.** Confirm the site URL, deployed branch/commit, function bundle, and `/api/*` redirects before using Beta as the benchmark target. The candidate URL probed during this audit currently returns HTML 404s for the required API routes.
7. **P2 — Add deployment-correlated performance instrumentation.** Capture request method/path, status, duration, response bytes, request/build identifier, and pool acquisition/query timings in Netlify functions without logging credentials, tokens, or personal data. Add browser Web Vitals and route-level request measurements.
8. **P2 — Run a reproducible Netlify Beta benchmark.** With an accessible Beta URL and browser automation, record cold and warm Moodboard mount, first meaningful render, all 64 tile readiness, category/subcategory open, product response/render, and return navigation. Run desktop and representative Android/mobile conditions; report median and p75/p95, request counts, duplicate requests, transferred bytes, LCP/INP/CLS, JS heap, image readiness, and scroll frame stability.
9. **P3 — Reassess event batching under observed traffic.** Preserve impression deduplication and bounded batches; measure click volume and event request overhead before deciding whether click events should share a batch queue. Do not add retries or persistence without an explicit delivery/analytics requirement.
10. **P3 — Optimize images and rendering only after measurement.** Record JXL/alternate image transfer and decode behavior, layout shifts, and offscreen work on mobile before introducing new preloading, virtualization, or animation changes.

## 6. Reproduction and verification

Source comparison:

```bash
git diff 650aada55fc42b59349f7d618ebc50186e1dd7e3..761f74d996b9e436803f15ae8ed9b913bac015c5 -- src/systems/homepage/discover/KineticMoodboard.tsx
```

Relevant current code paths:

- `src/systems/homepage/discover/KineticMoodboard.tsx` — initial product state, predictive search, in-place category selection, product sections, and impression observer.
- `src/systems/homepage/discover/discovery-event-client.ts` — impression batching and deduplication.
- `src/systems/homepage/discover/discovery-taxonomy.ts` — deterministic 64-entry manifest.
- `src/shared/api/marketplace-taxonomy-cache.ts` — bounded taxonomy cache and auth invalidation.
- `src/systems/homepage/pages/MarketplaceProductDiscoveryPage.tsx` — separate live product API journey.
- `netlify/functions/marketplace-products.mjs` — server-side marketplace product API.
- `netlify/functions/marketplace-discovery-tiles.mjs` — managed discovery artwork API.
- `tests/e2e/marketplace-discovery.e2e.mjs` — existing viewport/tile smoke test.

No application source, Beta database, Netlify configuration, or deployment was changed as part of this audit. The P1 product/service data-source correction is deliberately recorded as follow-up work rather than silently folded into this measurement task.

## 7. Completion status

- **Source and database assessment:** completed with the findings above.
- **Code verification:** production build passed; 20 targeted discovery/cache unit tests passed across 4 files.
- **Production-representative browser/Beta performance benchmark:** partially attempted. The candidate Netlify site is reachable, but its API/function routes are not; confirm the correct deployment and restore valid function routing before benchmarking. A browser runtime is also required.
- **Production code remediation:** outstanding as separately prioritized P1 follow-up; no remediation was deployed or merged.

## 8. Follow-up evidence addendum — 7 December 2026, 18:35 UTC

Additional read-only checks after the initial report materially refine the deployment and data observations. The earlier sections remain a historical snapshot; this addendum supersedes their deployment-identity and discovery-event-count statements where they differ.

### 8.1 Netlify Beta branch identity

The owner-confirmed Netlify site is configured to deploy the `beta` branch. GitHub currently reports the head of that branch as `78ce898b9e2b6b4c2c2d506204df834c5c1e7707`, dated 26 November 2026. This predates SIM-005. The exact Netlify deployment metadata was not accessible, so the branch head is evidence of the configured source branch, not a verified Netlify deploy SHA.

A follow-up pair of GET requests per API route confirmed the same 404 HTML behavior for all five routes: `/api/marketplace-discovery-tiles`, `/api/marketplace-discovery-layout`, `/api/marketplace-categories`, `/api/marketplace-subcategories`, and `/api/marketplace-products`. Each response was 3,775 bytes with `Content-Type: text/html`. TTFB ranged from 1.005 to 1.499 seconds across these probes. These are stale-deployment 404 timings, not function execution timings.

### 8.2 Vercel preview routing

The latest READY preview deployment for `codex/simatu-work` commit `8a409a909fae7f2212218a577cf1a93ed3feb0cf` is `dpl_4UezViHtbp6UPPSzJtCesepYWZKa` (`https://simatu-av2yte502-yothabos-projects.vercel.app`). Authenticated fetch of its root document returned HTTP 200. Its `/api/marketplace-products` path returned the SPA `index.html` document with HTTP 200 and `Content-Type: text/html`, not API JSON. The previous preview probe returned the same SPA fallback for all five `/api/*` paths. The checked-in `vercel.json` uses `@vercel/static-build` and routes every non-asset path to `/index.html`; it does not deploy `netlify/functions`. This establishes that the Vercel preview is not a working API test environment. It does not, by itself, establish the configuration of the untouched production `main` deployment.

### 8.3 Beta database row counts and refreshed event totals

Read-only exact counts in the owner-confirmed Beta database were: 18 marketplace categories, 87 subcategories, zero discovery-tile rows, zero active marketplace-content-media rows, zero marketplace products, and zero product variants. The empty discovery-tile/media tables mean the managed-artwork endpoint currently has no records to return; the frontend falls back to its static manifest imagery. The empty product tables prevent any representative live-catalogue or catalogue-scale benchmark.

The discovery-event aggregate was refreshed again: 499 impressions and 120 clicks (619 rows total) across four pseudonymous visitor keys; the latest event was 7 December 2026 at 18:20:41.402 UTC. The earlier 614-row/18:20:02 snapshot was accurate at its query time but is superseded by this later query. Because the current Netlify Beta routes return 404 and the events have no deployment/source attribution, the refreshed count still cannot be treated as traffic generated by the currently deployed Beta website or as post-SIM-005 performance evidence.

### 8.4 Additional frontend and product-path findings

- Every one of the 64 Moodboard tile images is rendered with `loading="eager"`. The first 12 are assigned high fetch priority and the rest low priority, but low priority does not defer eager loading. This is a high-confidence mobile bandwidth/decode/memory optimization candidate.
- The built Moodboard chunk is 129,647 bytes raw / 33,254 bytes gzip. This is a build artifact size, not a browser transfer or rendering measurement.
- The live product page requests `/api/marketplace-products` without category/subcategory query parameters, then filters the full response in the browser. The API returns all active public products and separately hydrates variants and attributes. There is no pagination in this path. This is a catalogue-growth risk; current Beta product tables are empty, so its scale impact is not measurable yet.
- The current database connection snapshot showed 13 connections against a configured maximum of 60, with one active and five idle client connections. This is only a point-in-time observation and does not establish pool wait or concurrency headroom under load.

### 8.5 Revised conclusion

The source-level static Moodboard and impression-batching changes are verified, but the request-count reduction is not a valid end-to-end win while the embedded product journey has been switched to mocks. The stale Netlify Beta deployment and static-only Vercel preview prevent post-change API/browser comparison. The audit report and remediation backlog are complete; a full desktop/mobile performance benchmark remains outstanding until an owner-authorized deploy preview provides working Netlify function routes. No merge to `beta` or deployment to production was performed.

### 8.6 Additional ranked findings and backlog entries

| ID | Priority | Finding | Confidence | Follow-up |
|---|---|---|---|---|
| SIM012-F10 | P2 | Beta has no managed discovery tile or active content-media rows | High — exact read-only row counts | Seed and publish approved tile/media records through the authorized admin workflow before evaluating managed-artwork behavior |

Findings F08 and F09 are already incorporated into the primary findings table and remediation backlog above.


## Current implementation correction — 9 December 2026

The earlier SIM-005 findings below describe an intermediate commit, not the current `codex/simatu-work` implementation. The public Moodboard no longer substitutes a generated mock product array: `KineticMoodboard` fetches `/api/marketplace-products` on normal interactive mount and uses that database response for category product sections and predictive search. The separate `MarketplaceProductDiscoveryPage` also fetches the same endpoint; the Moodboard's category selection remains in-place.

The seven hard-coded Kids service offers have now been removed. Service-focused Moodboard sections show a published-provider empty state, but the Moodboard still does not call `/api/provider-discovery`; the provider-services table was empty at inspection. The public taxonomy and 64-tile layout remain code-owned, and managed discovery artwork remains a database overlay on static fallback imagery.

The current source-level initial interactive Moodboard request count is two GETs: discovery tiles and marketplace products. This is not a measured browser performance result. Product ranking reads sales and discovery-event signals, but the inspected database had no genuine marketplace products, no product-linked discovery events, and no product-level daily metrics. The product sales query now excludes test orders. The Vercel static deployment config still lacks API routing, so the Netlify function request path is available on Netlify Beta and local `dev:local`, not through the current Vercel production route configuration.
