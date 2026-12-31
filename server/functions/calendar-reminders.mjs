import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

function reminderMessage(entry) {
  const date = new Intl.DateTimeFormat('en-ZA', {
    dateStyle: 'full', timeStyle: 'short', timeZone: entry.timezone,
  }).format(new Date(entry.starts_at));
  return {
    subject: `Reminder: ${entry.title}`,
    text: `A reminder for your calendar plan: ${entry.title}.\nWhen: ${date}.\nOpen Simatu to view or update your plan.`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.5"><h2>Calendar reminder</h2><p><strong>${escapeHtml(entry.title)}</strong></p><p>${escapeHtml(date)}</p><p>Open Simatu to view or update your plan.</p></div>`,
  };
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export default async function calendarReminders(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return json({ error: 'Not authorised.' }, 401);
  }
  if (!['POST','GET'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);

  let client;
  let claimed = [];
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const due = await client.query(
      `SELECT d.id AS delivery_id,d.entry_id,d.user_id,d.channel,d.idempotency_key,d.attempts,
              e.title,e.starts_at,e.timezone,e.status AS entry_status,u.email
       FROM public.client_calendar_reminder_deliveries d
       JOIN public.client_calendar_entries e ON e.id=d.entry_id
       JOIN auth.users u ON u.id=d.user_id
       WHERE e.status NOT IN ('cancelled','completed','missed')
         AND d.attempts < 5
         AND (
           (d.status IN ('pending','failed') AND d.scheduled_for <= now())
           OR (d.status='processing' AND d.processing_started_at < now() - interval '15 minutes')
         )
       ORDER BY d.scheduled_for,d.created_at
       FOR UPDATE OF d SKIP LOCKED
       LIMIT 50`,
    );
    claimed = due.rows;
    for (const delivery of claimed) {
      await client.query(
        `UPDATE public.client_calendar_reminder_deliveries
         SET status='processing',attempts=attempts+1,processing_started_at=now(),updated_at=now()
         WHERE id=$1`,
        [delivery.delivery_id],
      );
      delivery.attempts += 1;
    }
    await client.query('COMMIT');
  } catch (error) {
    await client?.query('ROLLBACK').catch(() => {});
    console.error('[calendar-reminders] claim failed', { name: error?.name || 'UnknownError' });
    return json({ error: 'Unable to claim reminders.' }, 500);
  } finally {
    client?.release();
  }

  let sent = 0;
  let failed = 0;
  for (const delivery of claimed) {
    try {
      const current = await pool.query(
        `SELECT d.status,e.status AS entry_status
         FROM public.client_calendar_reminder_deliveries d
         JOIN public.client_calendar_entries e ON e.id=d.entry_id
         WHERE d.id=$1`,
        [delivery.delivery_id],
      );
      if (!current.rowCount || current.rows[0].status !== 'processing' ||
          ['cancelled','completed','missed'].includes(current.rows[0].entry_status)) {
        await pool.query(
          `UPDATE public.client_calendar_reminder_deliveries
           SET status='cancelled',updated_at=now() WHERE id=$1 AND status='processing'`,
          [delivery.delivery_id],
        );
        continue;
      }
      if (delivery.channel === 'in_app') {
        await pool.query(
          `INSERT INTO public.client_notifications
           (user_id,calendar_entry_id,notification_type,title,message,source_delivery_id)
           VALUES ($1,$2,'calendar.reminder',$3,$4,$5)
           ON CONFLICT (source_delivery_id) DO NOTHING`,
          [delivery.user_id,delivery.entry_id,'Calendar reminder',`Your plan “${delivery.title}” is coming up.`,delivery.delivery_id],
        );
        await pool.query(
          `UPDATE public.client_calendar_reminder_deliveries
           SET status='sent',sent_at=now(),last_error=NULL,updated_at=now() WHERE id=$1`,
          [delivery.delivery_id],
        );
        sent += 1;
        continue;
      }

      if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL || !delivery.email) {
        throw new Error('Transactional email is not configured for this recipient.');
      }
      const message = reminderMessage(delivery);
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': delivery.idempotency_key,
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL,
          to: [delivery.email],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
        signal: AbortSignal.timeout(10000),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(`Resend rejected the reminder (HTTP ${response.status}).`);
      await pool.query(
        `UPDATE public.client_calendar_reminder_deliveries
         SET status='sent',sent_at=now(),provider_message_id=$2,last_error=NULL,updated_at=now()
         WHERE id=$1`,
        [delivery.delivery_id,result.id || null],
      );
      sent += 1;
    } catch (error) {
      const retry = delivery.attempts < 5;
      await pool.query(
        `UPDATE public.client_calendar_reminder_deliveries
         SET status='failed',
             scheduled_for=CASE WHEN $2 THEN now() + make_interval(mins => LEAST(60, 5 * attempts)) ELSE scheduled_for END,
             last_error=$3,updated_at=now()
         WHERE id=$1`,
        [delivery.delivery_id,retry,String(error?.message || 'Delivery failed').slice(0,240)],
      );
      failed += 1;
    }
  }
  return json({ claimed: claimed.length, sent, failed });
}
