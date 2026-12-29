import fs from 'node:fs';
import path from 'node:path';
import { findMarketplaceOwnershipViolations } from './marketplace-ownership-guard.mjs';

const sourceRoot = path.resolve('src');
const systemsRoot = path.join(sourceRoot, 'systems');
const systemNames = new Set(['homepage', 'marketplace']);
const sourceExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.css']);
const errors = [];

function collectFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectFiles(target);
    return sourceExtensions.has(path.extname(entry.name)) ? [target] : [];
  });
}

function importsIn(source) {
  const pattern = /(?:from\s*|import\s*\(|import\s*|@import\s*(?:url\s*\()?)['"]([^'"]+)['"]/g;
  return [...source.matchAll(pattern)].map((match) => match[1]);
}

function systemTarget(fromFile, specifier) {
  if (specifier.startsWith('@/systems/')) {
    return specifier.slice('@/systems/'.length).split('/')[0] ?? null;
  }
  if (!specifier.startsWith('.')) return null;
  const resolved = path.resolve(path.dirname(fromFile), specifier);
  const relative = path.relative(systemsRoot, resolved).split(path.sep);
  if (relative[0] === '..' || relative[0] === '') return null;
  return relative[0] ?? null;
}

// Marketplace and homepage may depend on neutral shared code, never on each
// other's private implementation details.
for (const systemName of systemNames) {
  for (const file of collectFiles(path.join(systemsRoot, systemName))) {
    const source = fs.readFileSync(file, 'utf8');
    for (const specifier of importsIn(source)) {
      const targetSystem = systemTarget(file, specifier);
      if (targetSystem && systemNames.has(targetSystem) && targetSystem !== systemName) {
        errors.push(
          path.relative(process.cwd(), file) +
          ' imports private code from systems/' + targetSystem + ' (' + specifier + ')'
        );
      }
    }
  }
}

// Shared infrastructure must remain independent of system implementations.
for (const file of collectFiles(path.join(sourceRoot, 'shared'))) {
  const source = fs.readFileSync(file, 'utf8');
  for (const specifier of importsIn(source)) {
    const resolved = specifier.startsWith('.')
      ? path.resolve(path.dirname(file), specifier)
      : '';
    if (
      specifier.startsWith('@/systems/') ||
      (resolved && resolved.split(path.sep).includes('systems'))
    ) {
      errors.push(
        path.relative(process.cwd(), file) +
        ' must not depend on a system module (' + specifier + ')'
      );
    }
  }
}

// App composition imports only public entry points for active systems.
const publicSystemEntrypoints = new Map([
  ['homepage', new Set([''])],
  ['marketplace', new Set([''])],
]);

for (const [systemName] of publicSystemEntrypoints) {
  if (!fs.existsSync(path.join(systemsRoot, systemName, 'index.ts'))) {
    errors.push('systems/' + systemName + ' must expose a public index.ts entry point');
  }
}

for (const file of collectFiles(path.join(sourceRoot, 'app'))) {
  const source = fs.readFileSync(file, 'utf8');
  for (const specifier of importsIn(source)) {
    let parts = null;
    if (specifier.startsWith('@/systems/')) {
      parts = specifier.slice('@/systems/'.length).split('/');
    } else if (specifier.startsWith('.')) {
      const resolved = path.resolve(path.dirname(file), specifier);
      const relative = path.relative(systemsRoot, resolved).split(path.sep);
      if (relative[0] !== '..' && relative[0] !== '') parts = relative;
    }

    if (!parts || !publicSystemEntrypoints.has(parts[0])) continue;
    const subpath = parts.slice(1).join('/');
    if (!publicSystemEntrypoints.get(parts[0]).has(subpath)) {
      errors.push(
        path.relative(process.cwd(), file) +
        ' must import the public systems/' + parts[0] +
        ' entry point, not ' + specifier
      );
    }
  }
}

// Retired storefront architecture must not return as an active dependency.
const retiredPaths = [
  path.join(systemsRoot, 'storefront'),
  path.resolve('netlify/functions/orders.mjs'),
  path.resolve('netlify/functions/inventory.mjs'),
  path.resolve('netlify/functions/products.mjs'),
];
for (const retiredPath of retiredPaths) {
  if (fs.existsSync(retiredPath)) {
    errors.push(path.relative(process.cwd(), retiredPath) + ' is retired and must not be restored');
  }
}

const appPath = path.join(sourceRoot, 'app', 'App.tsx');
const appSource = fs.existsSync(appPath) ? fs.readFileSync(appPath, 'utf8') : '';
if (!/MarketplaceLayout/.test(appSource) || !/CustomerProfilePage/.test(appSource) || !/NetworkApplicationPage/.test(appSource)) {
  errors.push('src/app/App.tsx must preserve service discovery, customer profile and provider application entrypoints');
}
if (/GlobalCartProvider|MarketplaceCartPage|MarketplaceProductDetailPage|MarketplaceProductDiscoveryPage|MarketplaceCheckoutModal/.test(appSource) ||
    /path=["']\/(?:cart|checkout|product\/|discover\/[^"']+\/products\/)/.test(appSource)) {
  errors.push('src/app/App.tsx must not expose product, cart or checkout routes');
}
const moodboardPath = path.join(systemsRoot, 'homepage', 'discover', 'KineticMoodboard.tsx');
const moodboardSource = fs.existsSync(moodboardPath) ? fs.readFileSync(moodboardPath, 'utf8') : '';
if (/marketplace-products|getMarketplaceProducts|MarketplaceProductCard|rankMarketplaceProductSection|\/cart|\/checkout/i.test(moodboardSource)) {
  errors.push('KineticMoodboard must remain a category-first service discovery surface without product catalogue or cart dependencies');
}
const retiredCustomerCommercePaths = [
  path.join(sourceRoot, 'shared', 'cart', 'CartContext.tsx'),
  path.join(sourceRoot, 'app', 'MarketplaceCartOverlay.css'),
  path.join(systemsRoot, 'marketplace', 'cart'),
  path.join(systemsRoot, 'homepage', 'pages', 'MarketplaceProductDetailPage.tsx'),
  path.join(systemsRoot, 'homepage', 'pages', 'MarketplaceProductDiscoveryPage.tsx'),
];
for (const retiredPath of retiredCustomerCommercePaths) {
  if (fs.existsSync(retiredPath)) {
    errors.push(path.relative(process.cwd(), retiredPath) + ' is retired customer commerce and must not be restored');
  }
}
if (/STOREFRONTS|['"]\/(?:poshies|yotaabo)(?:\/|['"])/i.test(appSource)) {
  errors.push('src/app/App.tsx must not register retired brand storefront routes');
}


const categoryApiPath = path.resolve('netlify/functions/marketplace-categories.mjs');
const categoryApiSource = fs.existsSync(categoryApiPath)
  ? fs.readFileSync(categoryApiPath, 'utf8')
  : '';
if (!/FROM public\.marketplace_categories/.test(categoryApiSource) ||
    /FROM public\.stores|FROM public\.categories/.test(categoryApiSource)) {
  errors.push('Marketplace taxonomy API must read the central marketplace_categories table');
}

const ordersApiPath = path.resolve('netlify/functions/marketplace-orders.mjs');
const ordersApiSource = fs.existsSync(ordersApiPath)
  ? fs.readFileSync(ordersApiPath, 'utf8')
  : '';
if (!/public\.marketplace_orders/.test(ordersApiSource) ||
    /public\.orders\b/.test(ordersApiSource)) {
  errors.push('Marketplace order API must use central marketplace order tables only');
}

const productsApiPath = path.resolve('netlify/functions/marketplace-products.mjs');
const productsApiSource = fs.existsSync(productsApiPath)
  ? fs.readFileSync(productsApiPath, 'utf8')
  : '';
if (!/public\.marketplace_products/.test(productsApiSource) ||
    /public\.products\b/.test(productsApiSource)) {
  errors.push('Marketplace product API must use central marketplace product tables only');
}

// Storefronts remain service providers; marketplace product ownership stays
// platform-central. The deferred SQL under database/migrations is deliberately
// preserved while deployment mapping is unresolved, but is not an active
// Supabase CLI migration and must not gain application consumers.
const migrationRoot = path.resolve('supabase', 'migrations');
const applicationRoots = [
  path.resolve('src'),
  path.resolve('netlify', 'functions'),
];
const ownershipViolations = findMarketplaceOwnershipViolations({
  migrationFiles: collectFiles(migrationRoot)
    .filter((file) => path.extname(file).toLowerCase() === '.sql')
    .map((file) => ({
      path: path.relative(process.cwd(), file),
      source: fs.readFileSync(file, 'utf8'),
    })),
  applicationFiles: applicationRoots.flatMap((root) => collectFiles(root))
    .map((file) => ({
      path: path.relative(process.cwd(), file),
      source: fs.readFileSync(file, 'utf8'),
    })),
});
errors.push(...ownershipViolations);

if (errors.length > 0) {
  console.error('Architecture boundary violations:');
  for (const error of errors) console.error(' - ' + error);
  process.exitCode = 1;
} else {
  console.log('Architecture boundaries: passed');
}
