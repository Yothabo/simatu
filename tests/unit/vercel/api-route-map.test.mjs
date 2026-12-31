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

describe('Moodboard and Super Admin Vercel API route map', () => {
  it('exposes only Super Admin security, activity and Moodboard taxonomy/media routes', () => {
    const mappings = apiRoutes.map(getRouteMapping);
    expect(mappings.map((item) => item.source).sort()).toEqual([
      '/api/activity(/.*)?',
      '/api/admin-context(/.*)?',
      '/api/admin-moodboard-media(/.*)?',
      '/api/admin-moodboard-taxonomy(/.*)?',
      '/api/admin-session(/.*)?',
      '/api/moodboard-taxonomy(/.*)?',
    ]);
    for (const mapping of mappings) {
      const source = readFileSync(resolve(root, 'api', `${mapping.group}.mjs`), 'utf8');
      expect(source).toContain(`'${mapping.handler}'`);
      expect(existsSync(resolve(root, 'server/functions', `${mapping.handler}.mjs`))).toBe(true);
    }
  });

  it('keeps grouped API entrypoints on the Vercel request adapter', () => {
    const groups = [...new Set(apiRoutes.map(getRouteMapping).map((mapping) => mapping.group))];
    expect(groups.sort()).toEqual(['admin', 'admin-moodboard', 'core']);
    for (const group of groups) {
      const source = readFileSync(resolve(root, 'api', `${group}.mjs`), 'utf8');
      expect(source).toContain('withVercelRequest');
      expect(source).not.toMatch(/netlify|\.netlify/i);
    }
    expect(existsSync(resolve(root, 'vercel/_shared/request-adapter.mjs'))).toBe(true);
    expect(existsSync(resolve(root, 'vercel/_shared/netlify-handler-adapter.mjs'))).toBe(false);
  });

  it('maps every retained server handler and contains no retired service or commerce functions', () => {
    const expectedHandlers = apiRoutes.map(getRouteMapping).map((mapping) => `${mapping.handler}.mjs`).sort();
    const actualHandlers = readdirSync(resolve(root, 'server/functions')).filter((name) => name.endsWith('.mjs')).sort();
    expect(actualHandlers).toEqual(expectedHandlers);
    for (const name of actualHandlers) {
      const source = readFileSync(resolve(root, 'server/functions', name), 'utf8');
      expect(source).not.toMatch(/netlify|\.netlify|context\.ip/i);
    }
    expect(existsSync(resolve(root, 'netlify/functions'))).toBe(false);
  });

  it('keeps the Vercel deployment within the grouped function budget', () => {
    const groups = new Set(apiRoutes.map((route) => new URL(route.dest, 'https://vercel.invalid').pathname));
    expect(groups.size).toBe(3);
    const expectedEntrypoints = [...groups].map((path) => path.split('/').at(-1)).sort();
    const actualEntrypoints = readdirSync(resolve(root, 'api')).filter((name) => name.endsWith('.mjs')).sort();
    expect(actualEntrypoints).toEqual(expectedEntrypoints);
  });
});
