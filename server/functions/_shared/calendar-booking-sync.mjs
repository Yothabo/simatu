/**
 * Called by the authoritative booking service only after its booking transaction
 * commits. This adapter deliberately does not create or confirm bookings.
 */
export async function syncBookingToCalendar(pool, booking) {
  if (!booking?.id || !booking?.clientId || !booking?.startsAt || !booking?.serviceName) {
    throw new TypeError('A committed booking with id, clientId, startsAt and serviceName is required.');
  }
  const result = await pool.query(
    `INSERT INTO public.client_calendar_entries (
       user_id, entry_type, title, description, starts_at, ends_at, timezone,
       status, source_booking_id, provider_id, provider_name, service_name,
       booking_created_at
     )
     VALUES ($1, 'provider_booking', $2, $3, $4, $5, $6, $7, $8, $9, $10, $2, $11)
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
       updated_at = now()
     RETURNING id`,
    [
      booking.clientId,
      booking.serviceName,
      booking.description || '',
      booking.startsAt,
      booking.endsAt || null,
      booking.timezone || 'Africa/Johannesburg',
      booking.status || 'confirmed',
      booking.id,
      booking.providerId || null,
      booking.providerName || null,
      booking.createdAt || new Date(),
    ],
  );
  return result.rows[0];
}
