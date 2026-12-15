import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const vercelConfig = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'));
const cronSql = readFileSync(resolve(root, 'supabase/operations/marketplace-reservation-expiry-cron.sql'), 'utf8');
const expiryHandler = readFileSync(resolve(root, 'server/functions/marketplace-reservation-expiry.mjs'), 'utf8');

describe('Vercel Hobby and Supabase Cron readiness', () => {
  it('keeps scheduled jobs out of Vercel Hobby deployment configuration', () => {
    expect(vercelConfig.crons).toBeUndefined();
    expect(vercelConfig.schedules).toBeUndefined();
    expect(vercelConfig.regions).toContain('dub1');
  });

  it('defines the ten-minute Supabase Cron trigger for the Vercel endpoint', () => {
    expect(cronSql).toContain("'simatu-marketplace-reservation-expiry'");
    expect(cronSql).toContain("'*/10 * * * *'");
    expect(cronSql).toContain('net.http_get');
    expect(cronSql).toContain('vault.decrypted_secrets');
    expect(cronSql).toContain('simatu_vercel_reservation_expiry_url');
    expect(cronSql).toContain('simatu_vercel_cron_secret');
    expect(cronSql).toContain("'Authorization'");
    expect(cronSql).toContain('timeout_milliseconds := 10000');
    expect(cronSql).not.toMatch(/Bearer\s+[A-Za-z0-9_-]{16,}/);
  });

  it('keeps the Vercel endpoint authenticated and explicitly disabled by default', () => {
    expect(expiryHandler).toContain('env.CRON_SECRET');
    expect(expiryHandler).toContain("env.MARKETPLACE_RESERVATION_EXPIRY_ENABLED !== 'true'");
    expect(expiryHandler).toContain('env.SUPABASE_DB_RUNTIME_URL');
  });

  it('routes reservation expiry through the existing grouped Vercel function', () => {
    const route = vercelConfig.routes.find((item) => item.src === '/api/marketplace-reservation-expiry');
    expect(route?.dest).toBe('/api/core.mjs?__simatu_route=marketplace-reservation-expiry');
  });
});
