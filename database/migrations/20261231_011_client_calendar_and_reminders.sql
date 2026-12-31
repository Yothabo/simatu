-- SIM-002: authenticated client calendar and idempotent reminder delivery.
BEGIN;

CREATE TABLE IF NOT EXISTS public.client_calendar_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_type text NOT NULL DEFAULT 'personal_plan'
    CHECK (entry_type IN ('personal_plan','provider_booking')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  timezone text NOT NULL DEFAULT 'Africa/Johannesburg',
  reminder_minutes_before integer
    CHECK (reminder_minutes_before IS NULL OR reminder_minutes_before BETWEEN 0 AND 10080),
  status text NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned','confirmed','completed','cancelled','missed')),
  source_booking_id uuid,
  provider_id uuid,
  provider_name text,
  service_name text,
  booking_created_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR ends_at > starts_at),
  CHECK (
    (entry_type = 'personal_plan' AND source_booking_id IS NULL)
    OR
    (entry_type = 'provider_booking' AND source_booking_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS client_calendar_entries_user_start_idx
  ON public.client_calendar_entries(user_id, starts_at);
CREATE UNIQUE INDEX IF NOT EXISTS client_calendar_entries_booking_source_idx
  ON public.client_calendar_entries(user_id, source_booking_id)
  WHERE source_booking_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.client_calendar_reminder_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.client_calendar_entries(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email','in_app')),
  scheduled_for timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','processing','sent','failed','cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  idempotency_key text NOT NULL UNIQUE,
  provider_message_id text,
  last_error text,
  processing_started_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(entry_id, channel, scheduled_for)
);

CREATE INDEX IF NOT EXISTS client_calendar_reminders_due_idx
  ON public.client_calendar_reminder_deliveries(scheduled_for, created_at)
  WHERE status IN ('pending','failed');
CREATE INDEX IF NOT EXISTS client_calendar_reminders_user_idx
  ON public.client_calendar_reminder_deliveries(user_id, scheduled_for DESC);

CREATE TABLE IF NOT EXISTS public.client_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  calendar_entry_id uuid REFERENCES public.client_calendar_entries(id) ON DELETE SET NULL,
  notification_type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  source_delivery_id uuid UNIQUE REFERENCES public.client_calendar_reminder_deliveries(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS client_notifications_user_created_idx
  ON public.client_notifications(user_id, created_at DESC);

ALTER TABLE public.client_calendar_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_calendar_reminder_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_notifications ENABLE ROW LEVEL SECURITY;

-- No direct browser policies: all writes and reads pass through the authenticated API.
REVOKE ALL ON public.client_calendar_entries FROM anon, authenticated;
REVOKE ALL ON public.client_calendar_reminder_deliveries FROM anon, authenticated;
REVOKE ALL ON public.client_notifications FROM anon, authenticated;

COMMIT;
