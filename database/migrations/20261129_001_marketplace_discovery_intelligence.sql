BEGIN;

CREATE TABLE IF NOT EXISTS public.marketplace_discovery_engine_settings (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  zones JSONB NOT NULL DEFAULT '[{"key":"recommended","label":"Recommended","row":0,"column":0,"rows":4,"columns":4,"enabled":true},{"key":"popular","label":"Popular","row":0,"column":4,"rows":4,"columns":4,"enabled":true},{"key":"new_arrivals","label":"New Arrivals","row":4,"column":0,"rows":4,"columns":4,"enabled":true},{"key":"explore","label":"Explore","row":4,"column":4,"rows":4,"columns":4,"enabled":true}]'::jsonb,
  weights JSONB NOT NULL DEFAULT '{"purchase":0.28,"conversion":0.2,"engagement":0.12,"recency":0.12,"underexposure":0.16,"diversity":0.12}'::jsonb,
  refresh_minutes INTEGER NOT NULL DEFAULT 60 CHECK (refresh_minutes BETWEEN 15 AND 1440),
  new_arrivals_days INTEGER NOT NULL DEFAULT 30 CHECK (new_arrivals_days BETWEEN 1 AND 180),
  minimum_impressions INTEGER NOT NULL DEFAULT 10 CHECK (minimum_impressions BETWEEN 0 AND 100000),
  max_per_category INTEGER NOT NULL DEFAULT 4 CHECK (max_per_category BETWEEN 1 AND 16),
  max_per_store INTEGER NOT NULL DEFAULT 4 CHECK (max_per_store BETWEEN 1 AND 16),
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID
);

INSERT INTO public.marketplace_discovery_engine_settings(id) VALUES(TRUE) ON CONFLICT(id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.marketplace_discovery_metrics_daily (
  metric_date DATE NOT NULL,
  tile_key TEXT NOT NULL CHECK (length(tile_key) BETWEEN 1 AND 200),
  category_slug TEXT NOT NULL,
  subcategory_slug TEXT NOT NULL DEFAULT '',
  product_id UUID,
  store_id UUID,
  impressions INTEGER NOT NULL DEFAULT 0 CHECK (impressions >= 0),
  clicks INTEGER NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  saves INTEGER NOT NULL DEFAULT 0 CHECK (saves >= 0),
  purchases INTEGER NOT NULL DEFAULT 0 CHECK (purchases >= 0),
  units_sold INTEGER NOT NULL DEFAULT 0 CHECK (units_sold >= 0),
  revenue NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (revenue >= 0),
  PRIMARY KEY(metric_date,tile_key)
);

CREATE INDEX IF NOT EXISTS marketplace_discovery_metrics_tile_date_idx
  ON public.marketplace_discovery_metrics_daily(tile_key,metric_date DESC);
CREATE INDEX IF NOT EXISTS marketplace_discovery_metrics_category_date_idx
  ON public.marketplace_discovery_metrics_daily(category_slug,metric_date DESC);

CREATE TABLE IF NOT EXISTS public.marketplace_discovery_exposure (
  id BIGSERIAL PRIMARY KEY,
  board_key TEXT NOT NULL DEFAULT 'public',
  zone_key TEXT NOT NULL,
  tile_key TEXT NOT NULL,
  position_index INTEGER NOT NULL CHECK (position_index BETWEEN 0 AND 63),
  session_key TEXT,
  exposed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS marketplace_discovery_exposure_tile_time_idx
  ON public.marketplace_discovery_exposure(tile_key,exposed_at DESC);
CREATE INDEX IF NOT EXISTS marketplace_discovery_exposure_zone_time_idx
  ON public.marketplace_discovery_exposure(zone_key,exposed_at DESC);

CREATE TABLE IF NOT EXISTS public.marketplace_discovery_events (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL CHECK (event_type IN ('impression','click','save','purchase')),
  tile_key TEXT NOT NULL,
  category_slug TEXT NOT NULL,
  subcategory_slug TEXT NOT NULL DEFAULT '',
  product_id UUID,
  store_id UUID,
  session_key TEXT,
  event_value NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS marketplace_discovery_events_tile_time_idx
  ON public.marketplace_discovery_events(tile_key,created_at DESC);
CREATE INDEX IF NOT EXISTS marketplace_discovery_events_type_time_idx
  ON public.marketplace_discovery_events(event_type,created_at DESC);

ALTER TABLE public.marketplace_discovery_engine_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_discovery_metrics_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_discovery_exposure ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_discovery_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marketplace_discovery_engine_settings FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.marketplace_discovery_metrics_daily FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.marketplace_discovery_exposure FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.marketplace_discovery_events FROM PUBLIC,anon,authenticated;

COMMENT ON TABLE public.marketplace_discovery_engine_settings IS 'Platform-controlled discovery zones and engine tuning.';
COMMENT ON TABLE public.marketplace_discovery_metrics_daily IS 'Daily aggregates used to score marketplace discovery candidates.';
COMMENT ON TABLE public.marketplace_discovery_exposure IS 'Position and zone exposure history used for discovery fairness.';
COMMENT ON TABLE public.marketplace_discovery_events IS 'Raw server-side discovery events awaiting aggregation and scoring.';

COMMIT;