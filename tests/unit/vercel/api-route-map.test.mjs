import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const config = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'));
const apiRoutes = config.routes.filter((route) => route.src.startsWith('/api/'));

function getRouteMapping(route) {
  const destination = new URL(route.dest, 'https://vercel.invalid');
  const handler = destination.searchParams.get('__simatu_route') || destination.pathname.split('/').filter(Boolean).at(-1).replace(/\.mjs$/, '');
  return {
    source: route.src,
    group: destination.pathname.split('/').filter(Boolean).at(-1).replace(/\.mjs$/, ''),
    handler: handler?.endsWith('$1') ? handler.slice(0, -2) : handler,
  };
}

describe('Moodboard, Super Admin, client calendar and guest discovery Vercel API route map', () => {
  it('schedules the authenticated reminder worker through Vercel Cron', () => {
    expect(config.crons).toEqual([{ path: '/api/calendar-reminders', schedule: '*/15 * * * *' }]);
  });

  it('exposes Super Admin, client calendar, guest discovery, activity and Moodboard routes', () => {
    const mappings = apiRoutes.map(getRouteMapping);
    expect(mappings.map((item) => item.source).sort()).toEqual([
      '/api/activity(/.*)?',
      '/api/admin-context(/.*)?',
      '/api/admin-moodboard-media(/.*)?',
      '/api/admin-moodboard-taxonomy(/.*)?',
      '/api/admin-session(/.*)?',
      '/api/calendar(/.*)?',
      '/api/calendar-reminders(/.*)?',
      '/api/discovery/providers(/.*)?',
      '/api/discovery/summary(/.*)?',
      '/api/moodboard-taxonomy(/.*)?',
    ]);
    for (const mapping of mappings) {
      const source = readFileSync(resolve(root, 'api', `${mapping.group}.mjs`), 'utf8');
      expect(source).toContain(`server/functions/${mapping.handler}.mjs`);
      expect(existsSync(resolve(root, 'server/functions', `${mapping.handler}.mjs`))).toBe(true);
    }
  });

  it('does not expose provider API handlers retired by the service-only reset', () => {
    const sources = apiRoutes.map((route) => route.src);
    for (const retiredRoute of [
      '/api/admin-provider-management(/.*)?',
      '/api/provider-account(/.*)?',
      '/api/provider-discovery(/.*)?',
    ]) {
      expect(sources).not.toContain(retiredRoute);
    }
    for (const retiredHandler of [
      'admin-provider-management.mjs',
      'provider-account.mjs',
      'provider-discovery.mjs',
    ]) {
      expect(existsSync(resolve(root, 'server/functions', retiredHandler))).toBe(false);
    }
  });

  it('keeps grouped API entrypoints on the Vercel request adapter', () => {
    const groups = [...new Set(apiRoutes.map(getRouteMapping).map((mapping) => mapping.group))];
    expect(groups.sort()).toEqual(['admin', 'admin-moodboard', 'calendar', 'calendar-reminders', 'core', 'discovery-providers', 'discovery-summary']);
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


  it('contains no retired service, commerce, invitation or Intelligence runtime', () => {
    const app = readFileSync(resolve(root, 'src/app/App.tsx'), 'utf8');
    const password = readFileSync(resolve(root, 'src/pages/UpdatePassword.tsx'), 'utf8');
    const auth = readFileSync(resolve(root, 'server/functions/_shared/auth.mjs'), 'utf8');
    expect(app).not.toMatch(/provider|customer|store|product|booking|reservation|checkout|cart/i);
    expect(password).not.toContain('admin-invitations-accept');
    expect(password).not.toContain('invitationId');
    expect(auth).not.toContain('canAccessStore');
    expect(existsSync(resolve(root, 'intelligence'))).toBe(false);
    expect(existsSync(resolve(root, 'src/systems/homepage/discover/discovery-event-client.ts'))).toBe(false);
    expect(existsSync(resolve(root, 'database/migrations/20261230_001_service_provider_taxonomy_and_capabilities.sql'))).toBe(false);
    expect(existsSync(resolve(root, 'database/migrations/20261230_002_provider_identity_requests_and_booking_lifecycle.sql'))).toBe(false);
    expect(existsSync(resolve(root, 'database/migrations/20261230_003_provider_commission_ledger_and_statements.sql'))).toBe(false);
  });

  it('keeps the Vercel deployment within the grouped function budget', () => {
    const groups = new Set(apiRoutes.map((route) => new URL(route.dest, 'https://vercel.invalid').pathname));
    expect(groups.size).toBe(7);
    const expectedEntrypoints = [...groups].map((path) => path.split('/').at(-1)).sort();
    const actualEntrypoints = readdirSync(resolve(root, 'api')).filter((name) => name.endsWith('.mjs')).sort();
    expect(actualEntrypoints).toEqual(expectedEntrypoints);
  });
});
