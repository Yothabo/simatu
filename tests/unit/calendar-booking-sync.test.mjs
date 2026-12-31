import { describe, expect, it, vi } from 'vitest';
import { syncBookingToCalendar } from '../../server/functions/_shared/calendar-booking-sync.mjs';

describe('calendar booking synchronisation adapter', () => {
  it('requires an authoritative committed booking reference', async () => {
    const pool = { query: vi.fn() };
    await expect(syncBookingToCalendar(pool, { clientId: 'client-1' }))
      .rejects.toThrow('A committed booking with id, clientId, startsAt and serviceName is required.');
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('upserts a provider booking into the client calendar idempotently', async () => {
    const pool = { query: vi.fn().mockResolvedValue({ rows: [{ id: 'calendar-entry-1', user_id: 'client-1', starts_at: '2027-01-15T08:00:00.000Z', reminder_minutes_before: 30, status: 'confirmed' }] }) };
    const booking = {
      id: 'booking-1',
      clientId: 'client-1',
      providerId: 'provider-1',
      providerName: 'Provider One',
      serviceName: 'Home cleaning',
      startsAt: '2027-01-15T08:00:00.000Z',
      endsAt: '2027-01-15T10:00:00.000Z',
      timezone: 'Africa/Johannesburg',
      status: 'confirmed',
      createdAt: '2027-01-01T10:00:00.000Z',
    };

    await expect(syncBookingToCalendar(pool, booking)).resolves.toEqual({
      id: 'calendar-entry-1', user_id: 'client-1', starts_at: '2027-01-15T08:00:00.000Z',
      reminder_minutes_before: 30, status: 'confirmed',
    });
    expect(pool.query).toHaveBeenCalledTimes(4);
    expect(pool.query.mock.calls[0][0]).toContain("entry_type, title");
    expect(pool.query.mock.calls[0][0]).toContain('ON CONFLICT (source_booking_id)');
    expect(pool.query.mock.calls[0][1]).toEqual([
      'client-1','Home cleaning','',booking.startsAt,booking.endsAt,booking.timezone,
      'confirmed','booking-1','provider-1','Provider One',booking.createdAt,30,
    ]);
    expect(pool.query.mock.calls[1][0]).toContain('SET status=\'cancelled\'');
    expect(pool.query.mock.calls[2][0]).toContain('client_calendar_reminder_deliveries');
    expect(pool.query.mock.calls[2][1][2]).toBe('in_app');
    expect(pool.query.mock.calls[3][1][2]).toBe('email');
  });
});
