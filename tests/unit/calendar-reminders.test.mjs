import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  pool: { query: vi.fn(), connect: vi.fn() },
}));
vi.mock('pg', () => ({ Pool: vi.fn(() => mocks.pool) }));
vi.mock('../../server/functions/_shared/marketplace-db-ssl.mjs', () => ({
  marketplaceDbSsl: () => ({}),
  runtimeDatabaseUrl: () => 'postgres://calendar-test',
}));
import calendarReminders from '../../server/functions/calendar-reminders.mjs';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('CRON_SECRET', 'test-cron-secret');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('calendar reminder scheduler', () => {
  it('rejects requests without the configured scheduler secret', async () => {
    const response = await calendarReminders(new Request('https://simatu.test/api/calendar-reminders', { method: 'POST' }));
    expect(response.status).toBe(401);
    expect(mocks.pool.connect).not.toHaveBeenCalled();
  });

  it('rejects an incorrect scheduler secret', async () => {
    const response = await calendarReminders(new Request('https://simatu.test/api/calendar-reminders', {
      method: 'POST', headers: { Authorization: 'Bearer wrong-secret' },
    }));
    expect(response.status).toBe(401);
    expect(mocks.pool.connect).not.toHaveBeenCalled();
  });
});
