import { describe, expect, it, vi } from 'vitest';
import { createMarketplaceReservationExpiryHandler } from '../../../server/functions/marketplace-reservation-expiry.mjs';

function request(method = 'GET', authorization = 'Bearer cron-secret') {
  return new Request('https://simatu.example/api/marketplace-reservation-expiry', {
    method,
    headers: authorization ? { authorization } : {},
  });
}

describe('Vercel marketplace reservation expiry', () => {
  it('rejects methods other than GET', async () => {
    const handler = createMarketplaceReservationExpiryHandler({
      env: { CRON_SECRET: 'cron-secret', SUPABASE_DB_RUNTIME_URL: 'postgres://test' },
    });
    const response = await handler(request('POST'));
    expect(response.status).toBe(405);
  });

  it('fails closed when the cron secret is not configured', async () => {
    const handler = createMarketplaceReservationExpiryHandler({
      env: { SUPABASE_DB_RUNTIME_URL: 'postgres://test' },
      logger: { error: vi.fn() },
    });
    const response = await handler(request());
    expect(response.status).toBe(503);
  });

  it('rejects requests without the Vercel cron bearer token', async () => {
    const handler = createMarketplaceReservationExpiryHandler({
      env: { CRON_SECRET: 'cron-secret', SUPABASE_DB_RUNTIME_URL: 'postgres://test' },
      getPool: vi.fn(),
    });
    const response = await handler(request('GET', 'Bearer wrong-secret'));
    expect(response.status).toBe(401);
  });


  it('does not touch the database until reservation expiry is explicitly enabled', async () => {
    const query = vi.fn();
    const logger = { info: vi.fn(), error: vi.fn() };
    const handler = createMarketplaceReservationExpiryHandler({
      env: { CRON_SECRET: 'cron-secret', SUPABASE_DB_RUNTIME_URL: 'postgres://test' },
      getPool: () => ({ query }),
      logger,
    });
    const response = await handler(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, skipped: true, reason: 'disabled' });
    expect(query).not.toHaveBeenCalled();
  });

  it('expires inventory reservations only after authenticating the cron request', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ expired_count: 7 }] });
    const logger = { info: vi.fn(), error: vi.fn() };
    const handler = createMarketplaceReservationExpiryHandler({
      env: { CRON_SECRET: 'cron-secret', SUPABASE_DB_RUNTIME_URL: 'postgres://test', MARKETPLACE_RESERVATION_EXPIRY_ENABLED: 'true' },
      getPool: () => ({ query }),
      logger,
    });

    const response = await handler(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, expiredCount: 7 });
    expect(query).toHaveBeenCalledWith(
      'SELECT public.expire_marketplace_inventory_reservations($1, NULL) AS expired_count',
      [25],
    );
  });
  it('keeps the authenticated handler ready without an unsupported Hobby cron', async () => {
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const { dirname, resolve } = await import('node:path');
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
    const config = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'));
    // The current Hobby plan rejects schedules more frequent than daily.
    // Do not degrade the reservation cleanup cadence; keep the Netlify
    // scheduler active until a Vercel-compatible schedule is approved.
    expect(config.crons).toBeUndefined();
    expect(config.schedules).toBeUndefined();
  });

});
