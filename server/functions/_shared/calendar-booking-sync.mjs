/**
 * Called by the authoritative booking service only after its booking transaction
 * commits. This adapter deliberately does not create or confirm bookings.
 */
export async function syncBookingToCalendar(pool, booking) {
  if (!booking?.id || !booking?.clientId || !booking?.startsAt || !booking?.serviceName) {
    throw new TypeError('A committed booking with id, clientId, startsAt and serviceName is required.');
  }
  const status = booking.status || 'confirmed';
  if (!['confirmed','completed','cancelled','missed'].includes(status)) {
    throw new TypeError('Only authoritative booking lifecycle states can be synced to the client calendar.');
  }
  const reminderMinutesBefore = booking.reminderMinutesBefore === undefined ? 30 : booking.reminderMinutesBefore;
  if (reminderMinutesBefore !== null && (!Number.isInteger(reminderMinutesBefore) || reminderMinutesBefore < 0 || reminderMinutesBefore > 10080)) {
    throw new TypeError('Booking reminderMinutesBefore must be null or an integer between 0 and 10080.');
  }
  const result = await pool.query(
    `INSERT INTO public.client_calendar_entries (
       user_id, entry_type, title, description, starts_at, ends_at, timezone,
       status, source_booking_id, provider_id, provider_name, service_name,
       booking_created_at, reminder_minutes_before
     )
     VALUES ($1, 'provider_booking', $2, $3, $4, $5, $6, $7, $8, $9, $10, $2, $11, $12)
     ON CONFLICT (user_id, source_booking_id) WHERE source_booking_id IS NOT NULL
     DO UPDATE SET
       title = EXCLUDED.title,
       description = EXCLUDED.description,
       starts_at = EXCLUDED.starts_at,
       ends_at = EXCLUDED.ends_at,
       timezone = EXCLUDED.timezone,
       status = EXCLUDED.status,
       provider_id = EXCLUDED.provider_id,
       provider_name = EXCLUDED.provider_name,
       service_name = EXCLUDED.service_name,
       reminder_minutes_before = EXCLUDED.reminder_minutes_before,
       updated_at = now()
     RETURNING id,user_id,starts_at,reminder_minutes_before,status`,
    [
      booking.clientId,
      booking.serviceName,
      booking.description || '',
      booking.startsAt,
      booking.endsAt || null,
      booking.timezone || 'Africa/Johannesburg',
      status,
      booking.id,
      booking.providerId || null,
      booking.providerName || null,
      booking.createdAt || new Date(),
      reminderMinutesBefore,
    ],
  );
  const entry = result.rows[0];
  const terminal = ['cancelled','completed','missed'].includes(entry.status);
  const scheduledFor = entry.reminder_minutes_before === null || terminal
    ? null
    : new Date(new Date(entry.starts_at).getTime() - entry.reminder_minutes_before * 60000);
  await pool.query(
    `UPDATE public.client_calendar_reminder_deliveries
     SET status='cancelled',updated_at=now()
     WHERE entry_id=$1 AND status IN ('pending','failed','processing')
       AND ($2::timestamptz IS NULL OR scheduled_for <> $2)`,
    [entry.id,scheduledFor],
  );
  if (scheduledFor) {
    for (const channel of ['in_app', 'email']) {
      await pool.query(
        `INSERT INTO public.client_calendar_reminder_deliveries
         (entry_id,user_id,channel,scheduled_for,idempotency_key)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (entry_id,channel,scheduled_for) DO UPDATE SET
           status='pending',attempts=0,last_error=NULL,processing_started_at=NULL,sent_at=NULL,updated_at=now()
         WHERE client_calendar_reminder_deliveries.status='cancelled'`,
        [entry.id,entry.user_id,channel,scheduledFor,`calendar:${entry.id}:${channel}:${scheduledFor.toISOString()}`],
      );
    }
  }
  return entry;
}
