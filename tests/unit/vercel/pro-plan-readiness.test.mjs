import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const vercelConfig = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'));
const cronManifest = JSON.parse(readFileSync(resolve(root, 'vercel/pro/cron-jobs.json'), 'utf8'));
const firewallRules = JSON.parse(readFileSync(resolve(root, 'vercel/pro/firewall-rules.json'), 'utf8'));

describe('Vercel Pro migration readiness', () => {
  it('keeps the Hobby-safe deployment free of sub-daily cron registration', () => {
    expect(vercelConfig.crons).toBeUndefined();
    expect(vercelConfig.schedules).toBeUndefined();
  });

  it('defines the required ten-minute reservation expiry schedule for Pro activation', () => {
    expect(cronManifest.crons).toEqual([{
      path: '/api/marketplace-reservation-expiry',
      schedule: '*/10 * * * *',
    }]);
    const route = vercelConfig.routes.find((item) => item.src === '/api/marketplace-reservation-expiry');
    expect(route?.dest).toBe('/api/core.mjs?__simatu_route=marketplace-reservation-expiry');
  });

  it('restores discovery-event rate limiting without changing the order limit', () => {
    expect(firewallRules).toHaveLength(1);
    expect(firewallRules[0]).toMatchObject({
      active: true,
      conditionGroup: [{
        conditions: [{
          op: 'eq',
          type: 'path',
          value: '/api/marketplace-discovery-event',
        }],
      }],
      action: {
        mitigate: {
          action: 'rate_limit',
          rateLimit: {
            action: 'rate_limit',
            algo: 'fixed_window',
            keys: ['ip'],
            limit: 60,
            window: 60,
          },
        },
      },
    });
  });
});
