import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const config = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'));
const apiRoutes = config.routes.filter((route) => route.src.startsWith('/api/') && route.dest.includes('__simatu_route='));

function getRouteMapping(route) {
  const destination = new URL(route.dest, 'https://vercel.invalid');
  const handler = destination.searchParams.get('__simatu_route');
  return {
    source: route.src,
    group: destination.pathname.split('/').filter(Boolean).at(-1).replace(/\.mjs$/, ''),
    handler: handler?.endsWith('$1') ? handler.slice(0, -2) : handler,
  };
}

describe('Vercel API route map', () => {
  it('maps every public API route to exactly one grouped Vercel function', () => {
    const mappings = apiRoutes.map(getRouteMapping);
    const sourceRoutes = new Set(mappings.map((mapping) => mapping.source));
    expect(sourceRoutes.size).toBe(apiRoutes.length);

    for (const mapping of mappings) {
      const destination = new URL(config.routes.find((route) => route.src === mapping.source).dest, 'https://vercel.invalid');
      expect(destination.pathname).toMatch(/^\/api\/[a-z-]+\.mjs$/);
      const groupPath = resolve(root, 'api', `${mapping.group}.mjs`);
      expect(existsSync(groupPath), `Missing grouped handler ${mapping.group}`).toBe(true);
      const source = readFileSync(groupPath, 'utf8');
      const sourcePath = 'server/functions';
      expect(source).toMatch(new RegExp(`['"]${mapping.handler}['"]\\s*:\\s*\\(\\)\\s*=>\\s*import\\(['"]\\.\\.\\/server\\/functions\\/${mapping.handler}\\.mjs['"]\\)`));
      expect(existsSync(resolve(root, sourcePath, `${mapping.handler}.mjs`))).toBe(true);
    }
  });

  it('keeps grouped API entrypoints on the Vercel request adapter without a legacy bridge', () => {
    const groups = [...new Set(apiRoutes.map(getRouteMapping).map((mapping) => mapping.group))];
    for (const group of groups) {
      const source = readFileSync(resolve(root, 'api', `${group}.mjs`), 'utf8');
      expect(source, `${group} must use the Vercel Node request adapter`).toContain('withVercelRequest');
      expect(source, `${group} must not import a Netlify runtime bridge`).not.toMatch(/netlify|\\.netlify/i);
    }
    expect(existsSync(resolve(root, 'vercel/_shared/request-adapter.mjs'))).toBe(true);
    expect(existsSync(resolve(root, 'vercel/_shared/netlify-handler-adapter.mjs'))).toBe(false);
  });

  it('maps the complete Vercel-owned handler inventory without Netlify runtime imports', () => {
    const expectedHandlers = apiRoutes.map(getRouteMapping).map((mapping) => `${mapping.handler}.mjs`).sort();
    const actualHandlers = readdirSync(resolve(root, 'server/functions'))
      .filter((name) => name.endsWith('.mjs'))
      .sort();
    expect(actualHandlers).toEqual(expectedHandlers);

    for (const name of actualHandlers) {
      const source = readFileSync(resolve(root, 'server/functions', name), 'utf8');
      expect(source, `${name} must not depend on Netlify runtime APIs`).not.toMatch(/netlify|\.netlify|context\.ip/i);
    }
  });

  it('preserves provider and guest APIs while retiring product-commerce routes', () => {
    const sources = new Set(apiRoutes.map(route => route.src));
    for (const route of [
      '/api/provider-discovery(/.*)?',
      '/api/provider-profile(/.*)?',
      '/api/provider-services(/.*)?',
      '/api/provider-bookings(/.*)?',
      '/api/customer-account(/.*)?',
      '/api/admin-invitations-accept(/.*)?',
      '/api/marketplace-categories(/.*)?',
      '/api/marketplace-subcategories(/.*)?',
      '/api/marketplace-discovery-tiles(/.*)?',
      '/api/marketplace-discovery-event(/.*)?'
    ]) expect(sources.has(route), 'Missing retained service route ' + route).toBe(true);

    for (const route of [
      '/api/marketplace-businesses(/.*)?',
      '/api/marketplace-products(/.*)?',
      '/api/marketplace-inventory(/.*)?',
      '/api/marketplace-orders(/.*)?',
      '/api/marketplace-customers(/.*)?',
      '/api/marketplace-category-assignments(/.*)?',
      '/api/marketplace-discovery-layout(/.*)?',
      '/api/business-center(/.*)?',
      '/api/simatu-platform-ads(/.*)?',
      '/api/simatu-platform-campaigns(/.*)?',
      '/api/simatu-platform-services(/.*)?'
    ]) expect(sources.has(route), 'Retired product route remains ' + route).toBe(false);
  });

  it('routes authenticated reservation expiry without registering an unsupported Hobby cron', () => {
    const route = config.routes.find((item) => item.src === '/api/marketplace-reservation-expiry');
    expect(route?.dest).toBe('/api/core.mjs?__simatu_route=marketplace-reservation-expiry');
    expect(existsSync(resolve(root, 'server/functions/marketplace-reservation-expiry.mjs'))).toBe(true);
    // Hobby rejects sub-daily Cron Jobs at deployment validation time.
    // Keep the authenticated endpoint ready; retain Netlify scheduling until
    // Vercel supports the required cadence or an alternative is approved.
    expect(config.crons).toBeUndefined();
    expect(config.schedules).toBeUndefined();
  });

  it('keeps the Vercel Hobby API deployment within the ten-function grouping', () => {
    const groups = new Set(apiRoutes.map((route) => new URL(route.dest, 'https://vercel.invalid').pathname));
    expect(groups.size).toBeLessThanOrEqual(10);
    expect(groups.size).toBeGreaterThan(0);

    const expectedEntrypoints = [...groups].map((path) => path.split('/').at(-1)).sort();
    const actualEntrypoints = readdirSync(resolve(root, 'api'))
      .filter((name) => name.endsWith('.mjs'))
      .sort();
    expect(actualEntrypoints).toEqual(expectedEntrypoints);
  });
});
