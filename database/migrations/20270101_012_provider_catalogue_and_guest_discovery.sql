-- SIM-003 Batch A: new service-only provider catalogue and guest discovery foundation.
-- This is a forward migration. It does not reverse migration 010 or restore retired
-- provider_services / provider_service_coverage / service_provider_profiles tables.
-- Approximate public coordinates only; exact client/provider addresses are out of scope.

BEGIN;

CREATE TABLE IF NOT EXISTS public.provider_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 100),
  public_slug text UNIQUE CHECK (public_slug IS NULL OR public_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  biography text NOT NULL DEFAULT '' CHECK (length(biography) <= 2000),
  avatar_url text CHECK (avatar_url IS NULL OR avatar_url ~ '^https://'),
  is_public boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT false,
  accepting_enquiries boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS provider_profiles_discovery_idx
  ON public.provider_profiles(is_active, is_public, accepting_enquiries)
  WHERE is_active IS TRUE AND is_public IS TRUE AND accepting_enquiries IS TRUE;

CREATE TABLE IF NOT EXISTS public.provider_service_offerings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(user_id) ON DELETE CASCADE,
  subcategory_id uuid NOT NULL REFERENCES public.moodboard_subcategories(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 3000),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','published','paused','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, provider_id)
);
CREATE INDEX IF NOT EXISTS provider_service_offerings_subcategory_idx
  ON public.provider_service_offerings(subcategory_id, status, provider_id);
CREATE INDEX IF NOT EXISTS provider_service_offerings_provider_idx
  ON public.provider_service_offerings(provider_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.provider_service_pricing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offering_id uuid NOT NULL REFERENCES public.provider_service_offerings(id) ON DELETE CASCADE,
  pricing_model text NOT NULL CHECK (pricing_model IN ('fixed','from','range','quote')),
  currency char(3) NOT NULL DEFAULT 'ZAR' CHECK (currency ~ '^[A-Z]{3}$'),
  min_amount numeric(12,2),
  max_amount numeric(12,2),
  duration_minutes integer CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 5 AND 10080),
  conditions text NOT NULL DEFAULT '' CHECK (length(conditions) <= 1000),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (pricing_model = 'quote' AND min_amount IS NULL AND max_amount IS NULL)
    OR (pricing_model = 'fixed' AND min_amount IS NOT NULL AND min_amount >= 0 AND max_amount IS NOT NULL AND max_amount = min_amount)
    OR (pricing_model = 'from' AND min_amount IS NOT NULL AND min_amount >= 0 AND max_amount IS NULL)
    OR (pricing_model = 'range' AND min_amount IS NOT NULL AND max_amount IS NOT NULL
        AND min_amount >= 0 AND max_amount >= min_amount)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS provider_service_pricing_active_idx
  ON public.provider_service_pricing(offering_id)
  WHERE is_active IS TRUE;

CREATE TABLE IF NOT EXISTS public.provider_service_modes (
  offering_id uuid NOT NULL REFERENCES public.provider_service_offerings(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('provider_location','client_location','remote')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (offering_id, mode)
);

CREATE TABLE IF NOT EXISTS public.provider_service_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(user_id) ON DELETE CASCADE,
  public_area_label text NOT NULL CHECK (length(btrim(public_area_label)) BETWEEN 1 AND 120),
  latitude numeric(5,2) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric(5,2) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  timezone text NOT NULL DEFAULT 'Africa/Johannesburg',
  is_primary boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, provider_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS provider_service_locations_primary_idx
  ON public.provider_service_locations(provider_id)
  WHERE is_primary IS TRUE AND is_active IS TRUE;
CREATE INDEX IF NOT EXISTS provider_service_locations_provider_idx
  ON public.provider_service_locations(provider_id, is_active, is_primary);
CREATE INDEX IF NOT EXISTS provider_service_locations_coordinates_idx
  ON public.provider_service_locations(latitude, longitude)
  WHERE is_active IS TRUE;
COMMENT ON COLUMN public.provider_service_locations.latitude IS
  'Approximate public discovery coordinate only; never store an exact residential address here.';
COMMENT ON COLUMN public.provider_service_locations.longitude IS
  'Approximate public discovery coordinate only; never store an exact residential address here.';

CREATE TABLE IF NOT EXISTS public.provider_coverage_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(user_id) ON DELETE CASCADE,
  offering_id uuid NOT NULL,
  location_id uuid NOT NULL,
  radius_km numeric(7,2) NOT NULL DEFAULT 0 CHECK (radius_km BETWEEN 0 AND 1000),
  willingness_to_travel boolean NOT NULL DEFAULT false,
  max_travel_km numeric(7,2) CHECK (max_travel_km IS NULL OR max_travel_km BETWEEN 0 AND 2000),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(offering_id, location_id),
  FOREIGN KEY (offering_id, provider_id) REFERENCES public.provider_service_offerings(id, provider_id) ON DELETE CASCADE,
  FOREIGN KEY (location_id, provider_id) REFERENCES public.provider_service_locations(id, provider_id) ON DELETE CASCADE,
  CHECK (willingness_to_travel IS TRUE OR max_travel_km IS NULL)
);
CREATE INDEX IF NOT EXISTS provider_coverage_areas_offering_idx
  ON public.provider_coverage_areas(offering_id, is_active);

CREATE TABLE IF NOT EXISTS public.provider_travel_fee_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(user_id) ON DELETE CASCADE,
  offering_id uuid NOT NULL,
  location_id uuid,
  fee_model text NOT NULL CHECK (fee_model IN ('none','fixed','per_km','range','quote')),
  currency char(3) NOT NULL DEFAULT 'ZAR' CHECK (currency ~ '^[A-Z]{3}$'),
  min_amount numeric(12,2),
  max_amount numeric(12,2),
  included_distance_km numeric(7,2) NOT NULL DEFAULT 0 CHECK (included_distance_km BETWEEN 0 AND 2000),
  conditions text NOT NULL DEFAULT '' CHECK (length(conditions) <= 1000),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (fee_model IN ('none','quote') AND min_amount IS NULL AND max_amount IS NULL)
    OR (fee_model = 'fixed' AND min_amount IS NOT NULL AND min_amount >= 0 AND max_amount IS NOT NULL AND max_amount = min_amount)
    OR (fee_model = 'per_km' AND min_amount IS NOT NULL AND min_amount >= 0 AND max_amount IS NULL)
    OR (fee_model = 'range' AND min_amount IS NOT NULL AND max_amount IS NOT NULL
        AND min_amount >= 0 AND max_amount >= min_amount)
  ),
  FOREIGN KEY (offering_id, provider_id) REFERENCES public.provider_service_offerings(id, provider_id) ON DELETE CASCADE,
  FOREIGN KEY (location_id, provider_id) REFERENCES public.provider_service_locations(id, provider_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS provider_travel_fee_rules_active_idx
  ON public.provider_travel_fee_rules(offering_id, COALESCE(location_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE is_active IS TRUE;

CREATE TABLE IF NOT EXISTS public.provider_availability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(user_id) ON DELETE CASCADE,
  offering_id uuid,
  location_id uuid,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  starts_at_local time NOT NULL,
  ends_at_local time NOT NULL,
  timezone text NOT NULL DEFAULT 'Africa/Johannesburg',
  mode text NOT NULL CHECK (mode IN ('provider_location','client_location','remote')),
  capacity integer NOT NULL DEFAULT 1 CHECK (capacity BETWEEN 1 AND 100),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at_local > starts_at_local),
  FOREIGN KEY (offering_id, provider_id) REFERENCES public.provider_service_offerings(id, provider_id) ON DELETE CASCADE,
  FOREIGN KEY (location_id, provider_id) REFERENCES public.provider_service_locations(id, provider_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS provider_availability_rules_provider_idx
  ON public.provider_availability_rules(provider_id, weekday, is_active);
CREATE INDEX IF NOT EXISTS provider_availability_rules_offering_idx
  ON public.provider_availability_rules(offering_id, weekday, is_active)
  WHERE offering_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.provider_availability_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.provider_profiles(user_id) ON DELETE CASCADE,
  offering_id uuid,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  availability text NOT NULL CHECK (availability IN ('available','unavailable')),
  capacity integer NOT NULL DEFAULT 1 CHECK (capacity BETWEEN 0 AND 100),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  FOREIGN KEY (offering_id, provider_id) REFERENCES public.provider_service_offerings(id, provider_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS provider_availability_exceptions_provider_idx
  ON public.provider_availability_exceptions(provider_id, starts_at, ends_at);

CREATE TABLE IF NOT EXISTS public.provider_service_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offering_id uuid NOT NULL REFERENCES public.provider_service_offerings(id) ON DELETE CASCADE,
  media_url text NOT NULL CHECK (media_url ~ '^https://'),
  alt_text text NOT NULL CHECK (length(btrim(alt_text)) BETWEEN 1 AND 250),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS provider_service_media_offering_idx
  ON public.provider_service_media(offering_id, sort_order)
  WHERE is_public IS TRUE;

-- Guest discovery rate-limit keys are HMAC hashes; raw client IP addresses are never stored.
CREATE TABLE IF NOT EXISTS public.provider_discovery_rate_limits (
  key_hash text PRIMARY KEY CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS provider_discovery_rate_limits_updated_idx
  ON public.provider_discovery_rate_limits(updated_at);

ALTER TABLE public.provider_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_modes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_coverage_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_travel_fee_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_availability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_availability_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_discovery_rate_limits ENABLE ROW LEVEL SECURITY;

-- Provider data is served through participant-aware APIs only. No direct browser policies.
REVOKE ALL ON public.provider_profiles FROM anon, authenticated;
REVOKE ALL ON public.provider_service_offerings FROM anon, authenticated;
REVOKE ALL ON public.provider_service_pricing FROM anon, authenticated;
REVOKE ALL ON public.provider_service_modes FROM anon, authenticated;
REVOKE ALL ON public.provider_service_locations FROM anon, authenticated;
REVOKE ALL ON public.provider_coverage_areas FROM anon, authenticated;
REVOKE ALL ON public.provider_travel_fee_rules FROM anon, authenticated;
REVOKE ALL ON public.provider_availability_rules FROM anon, authenticated;
REVOKE ALL ON public.provider_availability_exceptions FROM anon, authenticated;
REVOKE ALL ON public.provider_service_media FROM anon, authenticated;
REVOKE ALL ON public.provider_discovery_rate_limits FROM anon, authenticated;

COMMIT;
