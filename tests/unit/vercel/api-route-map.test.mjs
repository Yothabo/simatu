import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const config = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'));
const apiRoutes = config.routes.filter((route) => route.src.startsWith('/api/'));

describe('Vercel API route map', () => {
  it('maps every public API route to exactly one grouped Vercel function', () => {
    const mappings = apiRoutes.map((route) => {
      const match = route.dest.match(/^\\/api\\/([^?]+)\\?__simatu_route=([^$]+)(?:\\$1)?$/);
      expect(match, `Invalid Vercel destination for ${route.src}`).not.toBeNull();
      return { source: route.src, group: match[1], handler: match[2] };
    });
    const sourceRoutes = new Set(mappings.map((mapping) => mapping.source));
    expect(sourceRoutes.size).toBe(apiRoutes.length);

    for (const mapping of mappings) {
      const groupPath = resolve(root, 'api', `${mapping.group}.mjs`);
      expect(existsSync(groupPath), `Missing grouped handler ${mapping.group}`).toBe(true);
      const source = readFileSync(groupPath, 'utf8');
      expect(source).toMatch(new RegExp(`['"]${mapping.handler}['"]\\s*:\\s*\\(\\)\\s*=>\\s*import\\(['"]\\.\\.\\/netlify\\/functions\\/${mapping.handler}\\.mjs['"]\\)`));
      expect(existsSync(resolve(root, 'netlify', 'functions', `${mapping.handler}.mjs`))).toBe(true);
    }
  });

  it('keeps the Vercel Hobby API deployment within the ten-function grouping', () => {
    const groups = new Set(apiRoutes.map((route) => route.dest.match(/^\\/api\\/([^?]+)/)?.[1]));
    expect(groups.size).toBeLessThanOrEqual(10);
    expect(groups.size).toBeGreaterThan(0);
  });
});
