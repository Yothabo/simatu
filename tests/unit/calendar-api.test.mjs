import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const client = { query: vi.fn(), release: vi.fn() };
  return {
    client,
    pool: { query: vi.fn(), connect: vi.fn(async () => client) },
    requireAuthenticatedUser: vi.fn(),
  };
});

vi.mock('pg', () => ({ Pool: vi.fn(() => mocks.pool) }));
vi.mock('../../server/functions/_shared/marketplace-db-ssl.mjs', () => ({
  marketplaceDbSsl: () => ({}),
  runtimeDatabaseUrl: () => 'postgres://calendar-test',
}));
vi.mock('../../server/functions/_shared/auth.mjs', () => ({
  requireAuthenticatedUser: (...args) => mocks.requireAuthenticatedUser(...args),
}));

import calendar from '../../server/functions/calendar.mjs';

const user = { id: '00000000-0000-4000-8000-000000000001', email: 'client@example.test' };
const entry = {
  id: '00000000-0000-4000-8000-000000000002',
  user_id: user.id,
  entry_type: 'personal_plan',
  title: 'Visit the dentist',
  description: '',
  starts_at: new Date(Date.now() + 3600000),
  ends_at: null,
  timezone: 'Africa/Johannesburg',
  reminder_minutes_before: 30,
  status: 'planned',
  source_booking_id: null,
  provider_name: null,
  service_name: null,
  booking_created_at: null,
  created_at: new Date(),
  updated_at: new Date(),
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAuthenticatedUser.mockResolvedValue(user);
  mocks.client.query.mockResolvedValue({ rows: [], rowCount: 1 });
});
afterEach(() => vi.restoreAllMocks());

describe('client calendar API', () => {
  it('rejects unauthenticated calendar access', async () => {
    mocks.requireAuthenticatedUser.mockResolvedValue(null);
    const response = await calendar(new Request('https://simatu.test/api/calendar'));
    expect(response.status).toBe(401);
    expect(mocks.pool.query).not.toHaveBeenCalled();
  });

  it('returns only the authenticated user entries and reminder records', async () => {
    mocks.pool.query
      .mockResolvedValueOnce({ rows: [entry] })
      .mockResolvedValueOnce({ rows: [{ id: 'notification-1', title: 'Calendar reminder', message: 'Coming up', created_at: new Date(), read_at: null }] });
    const response = await calendar(new Request('https://simatu.test/api/calendar'));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.entries).toHaveLength(1);
    expect(payload.notifications).toHaveLength(1);
    expect(mocks.pool.query.mock.calls[0][1]).toEqual([user.id]);
    expect(mocks.pool.query.mock.calls[1][1]).toEqual([user.id]);
  });

  it('creates a personal plan under the validated user, not a body-supplied user ID', async () => {
    mocks.client.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [entry] })
      .mockResolvedValue({ rows: [], rowCount: 1 });
    const response = await calendar(new Request('https://simatu.test/api/calendar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'attacker-controlled-id',
        title: 'Visit the dentist',
        startsAt: new Date(Date.now() + 3600000).toISOString(),
        timezone: 'Africa/Johannesburg',
        reminderMinutesBefore: 30,
      }),
    }));
    expect(response.status).toBe(201);
    expect(mocks.client.query.mock.calls[1][1][0]).toBe(user.id);
    expect(mocks.client.query.mock.calls.some(([sql]) => String(sql).includes('attacker-controlled-id'))).toBe(false);
    expect(mocks.client.release).toHaveBeenCalledOnce();
  });

  it('rejects personal plans scheduled in the past', async () => {
    const response = await calendar(new Request('https://simatu.test/api/calendar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Past event', startsAt: '2000-01-01T10:00:00.000Z' }),
    }));
    expect(response.status).toBe(400);
    expect(mocks.pool.connect).not.toHaveBeenCalled();
  });

  it('does not delete past calendar history', async () => {
    mocks.pool.query.mockResolvedValue({ rowCount: 0, rows: [] });
    const response = await calendar(new Request('https://simatu.test/api/calendar?id=entry-1', { method: 'DELETE' }));
    expect(response.status).toBe(404);
    expect(mocks.pool.query.mock.calls[0][0]).toContain('starts_at > now()');
  });
});
