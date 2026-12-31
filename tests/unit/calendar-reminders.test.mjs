import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  client: { query: vi.fn(), release: vi.fn() },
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
  mocks.pool.connect.mockResolvedValue(mocks.client);
  mocks.client.query.mockResolvedValue({ rows: [], rowCount: 1 });
  mocks.pool.query.mockResolvedValue({ rows: [], rowCount: 1 });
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

  it('claims a due in-app reminder once and records it idempotently', async () => {
    mocks.client.query
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({ rows: [{
        delivery_id: 'delivery-1', entry_id: 'entry-1', user_id: 'client-1',
        channel: 'in_app', idempotency_key: 'calendar:entry-1:in_app:date',
        attempts: 0, title: 'Dentist appointment', starts_at: new Date(),
        timezone: 'Africa/Johannesburg', entry_status: 'planned', email: 'client@example.test',
      }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 0 });
    mocks.pool.query
      .mockResolvedValueOnce({ rows: [{ status: 'processing', entry_status: 'planned' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 });

    const response = await calendarReminders(new Request('https://simatu.test/api/calendar-reminders', {
      method: 'POST', headers: { Authorization: 'Bearer test-cron-secret' },
    }));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload).toEqual({ claimed: 1, sent: 1, failed: 0 });
    const claimSql = String(mocks.client.query.mock.calls[1][0]);
    expect(claimSql).toContain('FOR UPDATE OF d SKIP LOCKED');
    expect(String(mocks.pool.query.mock.calls[1][0])).toContain('ON CONFLICT (source_delivery_id) DO NOTHING');
    expect(String(mocks.pool.query.mock.calls[2][0])).toContain("SET status='sent'");
    expect(mocks.client.release).toHaveBeenCalledOnce();
  });

  it('cancels a claimed reminder if its calendar entry became terminal', async () => {
    mocks.client.query
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({ rows: [{
        delivery_id: 'delivery-2', entry_id: 'entry-2', user_id: 'client-1',
        channel: 'in_app', idempotency_key: 'calendar:entry-2:in_app:date',
        attempts: 0, title: 'Old plan', starts_at: new Date(),
        timezone: 'Africa/Johannesburg', entry_status: 'planned', email: 'client@example.test',
      }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 0 });
    mocks.pool.query
      .mockResolvedValueOnce({ rows: [{ status: 'processing', entry_status: 'cancelled' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 });

    const response = await calendarReminders(new Request('https://simatu.test/api/calendar-reminders', {
      method: 'POST', headers: { Authorization: 'Bearer test-cron-secret' },
    }));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload).toEqual({ claimed: 1, sent: 0, failed: 0 });
    expect(String(mocks.pool.query.mock.calls[1][0])).toContain("SET status='cancelled'");
  });
});
