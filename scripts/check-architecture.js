import fs from 'node:fs';
import path from 'node:path';

const sourceRoot = path.resolve('src');
const systemsRoot = path.join(sourceRoot, 'systems');
const errors = [];

function exists(relativePath) {
  return fs.existsSync(path.resolve(relativePath));
}

function collectFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectFiles(target);
    return /\.(?:ts|tsx|js|jsx|mjs|cjs|css)$/.test(entry.name) ? [target] : [];
  });
}

function importsIn(source) {
  const pattern = /(?:from\s*|import\s*\(|import\s*|@import\s*(?:url\s*\()?)['"]([^'"]+)['"]/g;
  return [...source.matchAll(pattern)].map((match) => match[1]);
}

// The client discovery system remains a public implementation boundary.
if (!exists('src/systems/homepage/index.ts')) {
  errors.push('The Moodboard homepage must expose src/systems/homepage/index.ts.');
}
if (exists('src/systems/marketplace') || exists('src/features/provider') ||
    exists('src/systems/customer-identity')) {
  errors.push('Retired marketplace, provider and customer systems must not be restored.');
}

// The three participant workspaces are the application-level ownership boundaries.
const workspacesRoot = path.join(sourceRoot, 'workspaces');
const requiredWorkspaceFiles = [
  'src/workspaces/README.md',
  'src/workspaces/client/index.ts',
  'src/workspaces/client/README.md',
  'src/workspaces/provider/README.md',
  'src/workspaces/admin/index.ts',
  'src/workspaces/admin/README.md',
];
for (const relativePath of requiredWorkspaceFiles) {
  if (!exists(relativePath)) errors.push('Required participant workspace boundary is missing: ' + relativePath);
}
const clientEntry = exists('src/workspaces/client/index.ts')
  ? fs.readFileSync(path.resolve('src/workspaces/client/index.ts'), 'utf8') : '';
const adminEntry = exists('src/workspaces/admin/index.ts')
  ? fs.readFileSync(path.resolve('src/workspaces/admin/index.ts'), 'utf8') : '';
if (!/DiscoveryPage/.test(clientEntry) || !/ActivityHistoryPage/.test(clientEntry) ||
    !/ClientAccountPages/.test(clientEntry) || !/SafetyServicesPage/.test(clientEntry)) {
  errors.push('The client workspace must expose its current client-facing pages through one public entrypoint.');
}
if (!/AdminPage/.test(adminEntry)) {
  errors.push('The admin workspace must expose the Super Admin page through its public entrypoint.');
}
for (const file of collectFiles(workspacesRoot)) {
  const source = fs.readFileSync(file, 'utf8');
  for (const specifier of importsIn(source)) {
    const resolved = specifier.startsWith('.') ? path.resolve(path.dirname(file), specifier) : '';
    if (!resolved) continue;
    const target = path.relative(workspacesRoot, resolved);
    if (!target.startsWith('..') && target !== '' &&
        target.split(path.sep)[0] !== path.relative(workspacesRoot, file).split(path.sep)[0]) {
      errors.push(path.relative(process.cwd(), file) + ' must not import another participant workspace (' + specifier + ').');
    }
  }
}

// New service-domain consumers must not depend on the retired marketplace namespace.
const legacyDomainFiles = collectFiles(path.join(sourceRoot, 'domain', 'marketplace'));
const allowedLegacyDomainFacades = new Set([
  path.resolve('src/domain/marketplace/service-taxonomy.ts'),
  path.resolve('src/domain/marketplace/service-discovery-search.ts'),
]);
for (const file of legacyDomainFiles) {
  if (!allowedLegacyDomainFacades.has(path.resolve(file))) {
    errors.push(path.relative(process.cwd(), file) + ' is not an approved service-domain compatibility facade.');
  }
}
for (const file of collectFiles(sourceRoot)) {
  if (allowedLegacyDomainFacades.has(path.resolve(file))) continue;
  for (const specifier of importsIn(fs.readFileSync(file, 'utf8'))) {
    if (specifier.includes('/domain/marketplace/')) {
      errors.push(path.relative(process.cwd(), file) + ' must import service-domain modules from src/domain/services (' + specifier + ').');
    }
  }
}

// Participant implementation layers must not reach into another participant's private UI.
const adminImplementationRoots = [
  path.join(sourceRoot, 'features', 'admin'),
  path.join(sourceRoot, 'pages', 'admin'),
];
for (const root of adminImplementationRoots) {
  for (const file of collectFiles(root)) {
    for (const specifier of importsIn(fs.readFileSync(file, 'utf8'))) {
      if (specifier.includes('/systems/homepage/') || specifier.includes('/workspaces/client/')) {
        errors.push(path.relative(process.cwd(), file) + ' must not depend on private client UI (' + specifier + ').');
      }
    }
  }
}
for (const file of collectFiles(path.join(systemsRoot, 'homepage'))) {
  for (const specifier of importsIn(fs.readFileSync(file, 'utf8'))) {
    if (specifier.includes('/features/admin/') || specifier.includes('/pages/admin/') ||
        specifier.includes('/workspaces/admin/')) {
      errors.push(path.relative(process.cwd(), file) + ' must not depend on private admin UI (' + specifier + ').');
    }
  }
}
for (const file of collectFiles(path.join(sourceRoot, 'domain', 'services'))) {
  for (const specifier of importsIn(fs.readFileSync(file, 'utf8'))) {
    if (specifier.includes('/workspaces/') || specifier.includes('/systems/') ||
        specifier.includes('/features/')) {
      errors.push(path.relative(process.cwd(), file) + ' must remain independent of participant UI (' + specifier + ').');
    }
  }
}

// Shared infrastructure must not depend on system implementations.
for (const file of collectFiles(path.join(sourceRoot, 'shared'))) {
  for (const specifier of importsIn(fs.readFileSync(file, 'utf8'))) {
    const resolved = specifier.startsWith('.') ? path.resolve(path.dirname(file), specifier) : '';
    if (specifier.startsWith('@/systems/') || (resolved && resolved.split(path.sep).includes('systems'))) {
      errors.push(path.relative(process.cwd(), file) + ' must not depend on a system module (' + specifier + ').');
    }
  }
}

// App composition registers client and admin workspaces through their public entrypoints.
const appPath = path.join(sourceRoot, 'app', 'App.tsx');
const appSource = exists('src/app/App.tsx') ? fs.readFileSync(appPath, 'utf8') : '';
const hasRoutedDiscovery = /path="\/"\s+element=\{<DiscoveryPage\s*\/>\}/.test(appSource);
const persistentDiscoveryIndex = appSource.indexOf('<DiscoveryPage />');
const routesIndex = appSource.indexOf('<Routes>');
const hasPersistentDiscovery = persistentDiscoveryIndex >= 0 &&
  persistentDiscoveryIndex < routesIndex &&
  /path="\/"\s+element=\{null\}/.test(appSource);
if ((!hasRoutedDiscovery && !hasPersistentDiscovery) ||
    !/path="\/admin"/.test(appSource) ||
    !/path="\/update-password"/.test(appSource)) {
  errors.push('App routes must retain client discovery, admin and password recovery.');
}
if (!appSource.includes("import('../workspaces/client')") ||
    !appSource.includes("import('../workspaces/admin')") ||
    /import\(['"][^'"]*systems\/homepage\/pages\//.test(appSource) ||
    /import\(['"][^'"]*pages\/admin\/AdminPage/.test(appSource)) {
  errors.push('App routes must load role pages through client/admin workspace entrypoints, not private implementation paths.');
}
if (/path=["']\/(?:provider|client|request-service|join-network|cart|checkout|orders?|bookings?|reservations?)(?:\/|["'])/i.test(appSource) ||
    /ProviderPortalPage|CustomerProfilePage|ServiceRequestPage|MarketplaceProduct|GlobalCartProvider|Storefront/i.test(appSource)) {
  errors.push('App must not expose retired client, provider, service or commerce screens.');
}

// The Moodboard must render from the bundled taxonomy immediately; database data is optional.
const moodboardPath = path.join(systemsRoot, 'homepage', 'discover', 'moodboard', 'KineticMoodboard.tsx');
const moodboardTaxonomyHookPath = path.join(systemsRoot, 'homepage', 'discover', 'moodboard', 'hooks', 'useMoodboardTaxonomy.ts');
const moodboardSource = [
  exists('src/systems/homepage/discover/moodboard/KineticMoodboard.tsx')
    ? fs.readFileSync(moodboardPath, 'utf8') : '',
  exists('src/systems/homepage/discover/moodboard/hooks/useMoodboardTaxonomy.ts')
    ? fs.readFileSync(moodboardTaxonomyHookPath, 'utf8') : '',
].join('\\n');
for (const required of ['MOODBOARD_SUBCATEGORY_TILE_MANIFEST', 'DISCOVERY_MARKETS', 'DISCOVERY_SUBCATEGORIES', '/api/moodboard-taxonomy']) {
  if (!moodboardSource.includes(required)) errors.push('KineticMoodboard is missing local-first taxonomy requirement: ' + required);
}
if (/provider-discovery|providerServices|marketplace-products|Service discovery is temporarily unavailable|marketplace-discovery-tiles/i.test(moodboardSource)) {
  errors.push('KineticMoodboard must not depend on provider discovery or commerce APIs.');
}
if (!/\.catch\(\(\)\s*=>\s*\{[\s\S]*?bundled taxonomy/.test(moodboardSource)) {
  errors.push('Optional Moodboard metadata failure must preserve the bundled taxonomy silently.');
}

// Only the platform Super Admin is a valid administrator identity.
const authPath = path.resolve('server/functions/_shared/auth.mjs');
const authSource = exists('server/functions/_shared/auth.mjs') ? fs.readFileSync(authPath, 'utf8') : '';
if (/store_admin|store_id|store_slug/.test(authSource)) {
  errors.push('The retained administrator authentication layer must not depend on Store Admin or store tenancy.');
}
const adminTypePath = path.resolve('src/features/admin/auth/adminAuth.types.ts');
const adminTypeSource = exists('src/features/admin/auth/adminAuth.types.ts') ? fs.readFileSync(adminTypePath, 'utf8') : '';
if (/store_admin|storeId|storeSlug/.test(adminTypeSource) || !/role:\s*'super_admin'/.test(adminTypeSource)) {
  errors.push('The frontend administrator model must contain only the platform Super Admin role.');
}

// Exact Vercel runtime allowlist for Moodboard, Super Admin, client calendar and guest discovery. Netlify Functions are retired.
const expectedRoutes = new Set([
  '/api/activity(/.*)?',
  '/api/calendar(/.*)?',
  '/api/calendar-reminders(/.*)?',
  '/api/discovery/providers(/.*)?',
  '/api/discovery/summary(/.*)?',
  '/api/admin-context(/.*)?',
  '/api/admin-moodboard-media(/.*)?',
  '/api/admin-moodboard-taxonomy(/.*)?',
  '/api/admin-session(/.*)?',
  '/api/moodboard-taxonomy(/.*)?',
]);
const expectedApiEntrypoints = ['admin-moodboard.mjs', 'admin.mjs', 'calendar-reminders.mjs', 'calendar.mjs', 'core.mjs', 'discovery-providers.mjs', 'discovery-summary.mjs'];
const expectedServerHandlers = [
  'activity.mjs',
  'admin-context.mjs',
  'admin-moodboard-media.mjs',
  'admin-moodboard-taxonomy.mjs',
  'admin-session.mjs',
  'calendar-reminders.mjs',
  'calendar.mjs',
  'discovery-providers.mjs',
  'discovery-summary.mjs',
  'moodboard-taxonomy.mjs',
];
if (!exists('vercel.json')) {
  errors.push('Vercel route configuration is required.');
} else {
  const config = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8'));
  const actualRoutes = (config.routes || []).filter((route) =>
    String(route.src || '').startsWith('/api/')
  ).map((route) => route.src);
  if (actualRoutes.length !== expectedRoutes.size || actualRoutes.some((route) => !expectedRoutes.has(route))) {
    errors.push('Vercel API routes must match the Moodboard, Super Admin, client calendar and guest discovery allowlist.');
  }
}
const actualApiEntrypoints = fs.existsSync(path.resolve('api'))
  ? fs.readdirSync(path.resolve('api')).filter((name) => name.endsWith('.mjs')).sort() : [];
if (JSON.stringify(actualApiEntrypoints) !== JSON.stringify(expectedApiEntrypoints)) {
  errors.push('API entrypoints must be exactly: ' + expectedApiEntrypoints.join(', ') + '.');
}
const actualServerHandlers = fs.existsSync(path.resolve('server/functions'))
  ? fs.readdirSync(path.resolve('server/functions')).filter((name) => name.endsWith('.mjs')).sort() : [];
if (JSON.stringify(actualServerHandlers) !== JSON.stringify(expectedServerHandlers)) {
  errors.push('Server handlers must be exactly: ' + expectedServerHandlers.join(', ') + '.');
}
if (exists('netlify/functions')) errors.push('The legacy Netlify Functions runtime must remain deleted.');
if (exists('netlify.toml')) {
  const netlifyConfig = fs.readFileSync(path.resolve('netlify.toml'), 'utf8');
  if (/^\[functions\]/m.test(netlifyConfig) || /from\s*=\s*["']\/api\/\*["']/m.test(netlifyConfig)) {
    errors.push('Netlify must not expose retired serverless API functions.');
  }
}

// Client calendar is a separate authenticated capability; it must not restore provider admin or retail systems.
const calendarMigration = path.resolve('database/migrations/20261231_011_client_calendar_and_reminders.sql');
if (!exists('database/migrations/20261231_011_client_calendar_and_reminders.sql')) {
  errors.push('The client calendar and reminder migration is missing.');
} else {
  const sql = fs.readFileSync(calendarMigration, 'utf8');
  for (const required of ['public.client_calendar_entries', 'public.client_calendar_reminder_deliveries',
    'public.client_notifications', 'ENABLE ROW LEVEL SECURITY', 'REVOKE ALL']) {
    if (!sql.includes(required)) errors.push('The client calendar migration is missing security/data safeguard: ' + required);
  }
  if (/CREATE TABLE IF NOT EXISTS public\.(?:products|stores|storefronts|provider_services)\b/.test(sql)) {
    errors.push('The client calendar migration must not restore provider/retail domain tables.');
  }
}

// Destructive reset migrations must preserve the new Moodboard schema and one Super Admin.
const taxonomyMigration = path.resolve('database/migrations/20261231_001_moodboard_taxonomy_and_super_admin_foundation.sql');
const retirementMigration = path.resolve('database/migrations/20261231_010_retire_deferred_provider_and_retail_schema.sql');
if (!exists('database/migrations/20261231_001_moodboard_taxonomy_and_super_admin_foundation.sql')) {
  errors.push('The standalone Moodboard taxonomy migration is missing.');
} else {
  const sql = fs.readFileSync(taxonomyMigration, 'utf8');
  if (!/CREATE TABLE IF NOT EXISTS public\.moodboard_categories/.test(sql) ||
      !/CREATE TABLE IF NOT EXISTS public\.moodboard_subcategories/.test(sql) ||
      !/moodboard-media/.test(sql)) {
    errors.push('The Moodboard taxonomy migration must define category, subcategory and dedicated media storage.');
  }
}
if (!exists('database/migrations/20261231_010_retire_deferred_provider_and_retail_schema.sql')) {
  errors.push('The forward-only deferred provider schema retirement migration is missing.');
} else {
  const sql = fs.readFileSync(retirementMigration, 'utf8');
  for (const required of ['public.admins', 'public.admin_sessions', 'public.admin_activity_log',
    'public.moodboard_categories', 'public.moodboard_subcategories', 'public.moodboard_content_media',
    'DROP TABLE IF EXISTS public.provider_services', 'DROP TABLE IF EXISTS public.service_provider_profiles']) {
    if (!sql.includes(required)) errors.push('The retirement migration is missing retained-schema/legacy-retirement safeguard: ' + required);
  }
  if (sql.includes('DELETE FROM auth.users')) {
    errors.push('Schema retirement must never delete Supabase Auth users.');
  }
}

// SIM-003 provider catalogue migration is authored but not applied by this repository task.
const providerCatalogueMigration = path.resolve('database/migrations/20270101_012_provider_catalogue_and_guest_discovery.sql');
if (!exists('database/migrations/20270101_012_provider_catalogue_and_guest_discovery.sql')) {
  errors.push('The service-provider catalogue and guest discovery migration is missing.');
} else {
  const sql = fs.readFileSync(providerCatalogueMigration, 'utf8');
  for (const required of ['public.provider_profiles', 'public.provider_service_offerings',
    'public.provider_service_pricing', 'public.provider_service_modes', 'public.provider_service_locations',
    'public.provider_coverage_areas', 'public.provider_availability_rules',
    'public.provider_discovery_rate_limits', 'ENABLE ROW LEVEL SECURITY', 'REVOKE ALL']) {
    if (!sql.includes(required)) errors.push('The provider catalogue migration is missing security/schema safeguard: ' + required);
  }
  if (/CREATE TABLE IF NOT EXISTS public\.(?:provider_services|provider_service_coverage|service_provider_profiles|stores|products)\\b/.test(sql) ||
      !/Approximate public discovery coordinate only/.test(sql)) {
    errors.push('The provider catalogue must not restore retired tables or store exact addresses as public discovery coordinates.');
  }
}

if (errors.length > 0) {
  console.error('Architecture boundary violations:');
  for (const error of errors) console.error(' - ' + error);
  process.exitCode = 1;
} else {
  console.log('Architecture boundaries: passed');
}
