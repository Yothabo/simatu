import { existsSync, readFileSync } from 'node:fs';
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

  it('routes reservation expiry through an authenticated Vercel Cron function', () => {
    const cronRoute = config.routes.find((route) => route.src === '/api/marketplace-reservation-expiry(/.*)?');
    expect(cronRoute?.dest).toBe('/api/marketplace-reservation-expiry.mjs');
    expect(existsSync(resolve(root, 'api', 'marketplace-reservation-expiry.mjs'))).toBe(true);
    expect(config.crons).toContainEqual({
      path: '/api/marketplace-reservation-expiry',
      schedule: '*/5 * * * *',
    });
  });

  it('keeps the Vercel Hobby API deployment within the ten-function grouping', () => {
    const groups = new Set(apiRoutes.map((route) => new URL(route.dest, 'https://vercel.invalid').pathname));
    expect(groups.size).toBeLessThanOrEqual(10);
    expect(groups.size).toBeGreaterThan(0);
  });
});
