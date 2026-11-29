BEGIN;
ALTER TABLE public.marketplace_discovery_events ADD COLUMN IF NOT EXISTS event_day DATE NOT NULL DEFAULT CURRENT_DATE;
CREATE UNIQUE INDEX IF NOT EXISTS marketplace_discovery_event_session_daily_unique
  ON public.marketplace_discovery_events(event_type,tile_key,session_key,event_day)
  WHERE session_key IS NOT NULL AND event_type IN ('impression','click','save');
COMMIT;