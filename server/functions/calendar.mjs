import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
import { requireAuthenticatedUser } from './_shared/auth.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});
const validTimezone = (value) => {
  try { new Intl.DateTimeFormat('en', { timeZone: value }).format(); return true; }
  catch { return false; }
};
const parseDate = (value) => {
  const parsed = typeof value === 'string' ? new Date(value) : null;
  return parsed && Number.isFinite(parsed.getTime()) ? parsed : null;
};
const mapEntry = (row) => ({
  id: row.id,
  type: row.entry_type,
  title: row.title,
  description: row.description,
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  timezone: row.timezone,
  reminderMinutesBefore: row.reminder_minutes_before,
  status: row.status,
  sourceBookingId: row.source_booking_id,
  providerName: row.provider_name,
  serviceName: row.service_name,
  bookedAt: row.booking_created_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

async function replaceReminders(client, entry) {
  await client.query(
    `UPDATE public.client_calendar_reminder_deliveries
     SET status = 'cancelled', updated_at = now()
     WHERE entry_id = $1 AND status IN ('pending','failed','processing')`,
    [entry.id],
  );
  if (entry.reminder_minutes_before === null || entry.status === 'cancelled' || entry.status === 'completed') return;
  const scheduledFor = new Date(new Date(entry.starts_at).getTime() - entry.reminder_minutes_before * 60000);
  for (const channel of ['in_app', 'email']) {
    await client.query(
      `INSERT INTO public.client_calendar_reminder_deliveries
       (entry_id,user_id,channel,scheduled_for,idempotency_key)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (entry_id,channel,scheduled_for) DO UPDATE SET\n         status='pending',attempts=0,idempotency_key=EXCLUDED.idempotency_key,\n         last_error=NULL,processing_started_at=NULL,sent_at=NULL,updated_at=now()\n       WHERE public.client_calendar_reminder_deliveries.status='cancelled'`,
      [entry.id, entry.user_id, channel, scheduledFor, `calendar:${entry.id}:${channel}:${scheduledFor.toISOString()}`],
    );
  }
}

export default async function calendar(request) {
  let user;
  try {
    user = await requireAuthenticatedUser(request);
    if (!user) return json({ error: 'Sign in to use your calendar.' }, 401);

    if (request.method === 'GET') {
      const [result, notifications] = await Promise.all([
        pool.query(
          `SELECT * FROM public.client_calendar_entries
           WHERE user_id = $1
           ORDER BY starts_at ASC
           LIMIT 1000`,
          [user.id],
        ),
        pool.query(
          `SELECT id,title,message,created_at,read_at
           FROM public.client_notifications
           WHERE user_id = $1 AND notification_type = 'calendar.reminder'
           ORDER BY created_at DESC
           LIMIT 10`,
          [user.id],
        ),
      ]);
      return json({
        entries: result.rows.map(mapEntry),
        notifications: notifications.rows.map((row) => ({
          id: row.id, title: row.title, message: row.message, createdAt: row.created_at, readAt: row.read_at,
        })),
      });
    }

    if (request.method === 'POST') {
      const body = await request.json().catch(() => null);
      if (!body || typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 120) {
        return json({ error: 'Add a title for this plan (up to 120 characters).' }, 400);
      }
      const startsAt = parseDate(body.startsAt);
      const endsAt = body.endsAt ? parseDate(body.endsAt) : null;
      const timezone = typeof body.timezone === 'string' ? body.timezone : 'Africa/Johannesburg';
      const reminder = body.reminderMinutesBefore === null || body.reminderMinutesBefore === undefined
        ? null : Number(body.reminderMinutesBefore);
      if (!startsAt || startsAt <= new Date()) return json({ error: 'Choose a future date and time.' }, 400);
      if (body.endsAt && (!endsAt || endsAt <= startsAt)) return json({ error: 'The end time must be after the start time.' }, 400);
      if (!validTimezone(timezone)) return json({ error: 'Choose a valid time zone.' }, 400);
      if (reminder !== null && (!Number.isInteger(reminder) || reminder < 0 || reminder > 10080)) {
        return json({ error: 'Choose a valid reminder time.' }, 400);
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const inserted = await client.query(
          `INSERT INTO public.client_calendar_entries
           (user_id,entry_type,title,description,starts_at,ends_at,timezone,reminder_minutes_before,status)
           VALUES ($1,'personal_plan',$2,$3,$4,$5,$6,$7,'planned')
           RETURNING *`,
          [user.id, body.title.trim(), typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : '', startsAt, endsAt, timezone, reminder],
        );
        await replaceReminders(client, inserted.rows[0]);
        await client.query('COMMIT');
        return json({ entry: mapEntry(inserted.rows[0]) }, 201);
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally { client.release(); }
    }

    const url = new URL(request.url);
    const entryId = url.searchParams.get('id');
    if (!entryId) return json({ error: 'Calendar entry ID is required.' }, 400);

    if (request.method === 'PATCH') {
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== 'object') return json({ error: 'Invalid calendar update.' }, 400);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const current = await client.query(
          `SELECT * FROM public.client_calendar_entries
           WHERE id = $1 AND user_id = $2 AND entry_type = 'personal_plan'
           FOR UPDATE`,
          [entryId, user.id],
        );
        if (!current.rowCount) {
          await client.query('ROLLBACK');
          return json({ error: 'Personal plan not found.' }, 404);
        }
        const existing = current.rows[0];
        const existingStart = new Date(existing.starts_at);
        const existingIsPast = existingStart <= new Date();
        const hasScheduleChange = body.startsAt !== undefined || body.endsAt !== undefined || body.timezone !== undefined;
        if (existingIsPast && Object.keys(body).some((key) => key !== 'status')) {
          await client.query('ROLLBACK'); return json({ error: 'Past calendar history cannot be rescheduled.' }, 409);
        }
        const startsAt = body.startsAt === undefined ? existingStart : parseDate(body.startsAt);
        const endsAt = body.endsAt === undefined ? existing.ends_at : body.endsAt ? parseDate(body.endsAt) : null;
        const timezone = body.timezone === undefined ? existing.timezone : body.timezone;
        const title = body.title === undefined ? existing.title : String(body.title).trim();
        const description = body.description === undefined ? existing.description : String(body.description).trim().slice(0, 2000);
        const reminder = body.reminderMinutesBefore === undefined ? existing.reminder_minutes_before
          : body.reminderMinutesBefore === null ? null : Number(body.reminderMinutesBefore);
        const status = body.status === undefined ? existing.status : body.status;
        if (!startsAt || (!existingIsPast && startsAt <= new Date()) || (endsAt && (!Number.isFinite(new Date(endsAt).getTime()) || new Date(endsAt) <= startsAt))) {
          await client.query('ROLLBACK'); return json({ error: 'Choose a valid future date and time.' }, 400);
        }
        if (!title || title.length > 120 || !validTimezone(timezone) ||
          (reminder !== null && (!Number.isInteger(reminder) || reminder < 0 || reminder > 10080)) ||
          !['planned','completed','cancelled','missed'].includes(status) ||
          (!existingIsPast && ['completed','missed'].includes(status))) {
          await client.query('ROLLBACK'); return json({ error: 'Check the plan details and try again.' }, 400);
        }
        const updated = await client.query(
          `UPDATE public.client_calendar_entries SET title=$3,description=$4,starts_at=$5,ends_at=$6,
           timezone=$7,reminder_minutes_before=$8,status=$9,updated_at=now()
           WHERE id=$1 AND user_id=$2 RETURNING *`,
          [entryId,user.id,title,description,startsAt,endsAt,timezone,reminder,status],
        );
        await replaceReminders(client, updated.rows[0]);
        await client.query('COMMIT');
        return json({ entry: mapEntry(updated.rows[0]) });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally { client.release(); }
    }

    if (request.method === 'DELETE') {
      const result = await pool.query(
        `DELETE FROM public.client_calendar_entries
         WHERE id=$1 AND user_id=$2 AND entry_type='personal_plan' AND starts_at > now() RETURNING id`,
        [entryId,user.id],
      );
      return result.rowCount ? json({ success: true }) : json({ error: 'Personal plan not found.' }, 404);
    }
    return json({ error: 'Method not allowed.' }, 405);
  } catch (error) {
    console.error('[calendar] request failed', { name: error?.name || 'UnknownError' });
    return json({ error: 'Unable to update your calendar right now.' }, 500);
  }
}
