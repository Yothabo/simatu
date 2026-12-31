-- Provider capability and geographic coverage foundation.
-- Taxonomy records remain platform-owned; provider service rows reference them.
-- Providers can expose multiple distinct services under one authenticated identity.
-- This migration does not create or activate provider accounts and does not enable bookings.

BEGIN;

DO $provider_capability$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'moodboard_subcategories_id_category_id_key'
      AND conrelid = 'public.moodboard_subcategories'::regclass
  ) THEN
    ALTER TABLE public.moodboard_subcategories
      ADD CONSTRAINT moodboard_subcategories_id_category_id_key UNIQUE (id, category_id);
  END IF;
END $provider_capability$;

CREATE TABLE IF NOT EXISTS public.service_provider_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 2 AND 120),
  bio text NOT NULL DEFAULT '' CHECK (length(bio) <= 4000),
  avatar_url text,
  verification_status text NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected', 'suspended')),
  is_discoverable boolean NOT NULL DEFAULT false,
  accepts_new_enquiries boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS service_provider_profiles_public_idx
  ON public.service_provider_profiles (updated_at DESC)
  WHERE is_discoverable IS TRUE AND verification_status = 'verified';

CREATE TABLE IF NOT EXISTS public.provider_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.service_provider_profiles(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.moodboard_categories(id) ON DELETE RESTRICT,
  subcategory_id uuid NOT NULL REFERENCES public.moodboard_subcategories(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 140),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 5000),
  capability_terms text[] NOT NULL DEFAULT '{}',
  service_mode text NOT NULL DEFAULT 'on_site'
    CHECK (service_mode IN ('on_site', 'at_provider_location', 'remote', 'hybrid')),
  is_active boolean NOT NULL DEFAULT false,
  accepts_new_enquiries boolean NOT NULL DEFAULT false,
  booking_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT provider_services_taxonomy_parent_fk
    FOREIGN KEY (subcategory_id, category_id)
    REFERENCES public.moodboard_subcategories (id, category_id)
    ON DELETE RESTRICT,
  CONSTRAINT provider_services_terms_count CHECK (cardinality(capability_terms) <= 80)
);

CREATE INDEX IF NOT EXISTS provider_services_discovery_idx
  ON public.provider_services (category_id, subcategory_id, provider_id)
  WHERE is_active IS TRUE AND accepts_new_enquiries IS TRUE;

CREATE INDEX IF NOT EXISTS provider_services_terms_gin_idx
  ON public.provider_services USING gin (capability_terms);

CREATE TABLE IF NOT EXISTS public.provider_service_coverage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_service_id uuid NOT NULL REFERENCES public.provider_services(id) ON DELETE CASCADE,
  area_label text NOT NULL CHECK (length(btrim(area_label)) BETWEEN 2 AND 120),
  city text,
  province text,
  country_code text NOT NULL DEFAULT 'ZA' CHECK (country_code ~ '^[A-Z]{2}$'),
  center_latitude double precision,
  center_longitude double precision,
  radius_km numeric(7,2) NOT NULL DEFAULT 25 CHECK (radius_km > 0 AND radius_km <= 500),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (center_latitude IS NULL AND center_longitude IS NULL)
    OR (
      center_latitude BETWEEN -90 AND 90
      AND center_longitude BETWEEN -180 AND 180
    )
  )
);

CREATE INDEX IF NOT EXISTS provider_service_coverage_service_idx
  ON public.provider_service_coverage (provider_service_id)
  WHERE is_active IS TRUE;
CREATE INDEX IF NOT EXISTS provider_service_coverage_region_idx
  ON public.provider_service_coverage (country_code, province, city)
  WHERE is_active IS TRUE;

-- Public discovery is read-only. Provider onboarding and service management
-- must use authenticated, server-authorised endpoints, not direct Data API writes.
ALTER TABLE public.service_provider_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_coverage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS service_provider_profiles_public_read ON public.service_provider_profiles;
CREATE POLICY service_provider_profiles_public_read
  ON public.service_provider_profiles FOR SELECT TO anon, authenticated
  USING (is_discoverable IS TRUE AND verification_status = 'verified');

DROP POLICY IF EXISTS provider_services_public_read ON public.provider_services;
CREATE POLICY provider_services_public_read
  ON public.provider_services FOR SELECT TO anon, authenticated
  USING (
    is_active IS TRUE
    AND accepts_new_enquiries IS TRUE
    AND EXISTS (
      SELECT 1 FROM public.service_provider_profiles p
      WHERE p.id = provider_id
        AND p.is_discoverable IS TRUE
        AND p.verification_status = 'verified'
        AND p.accepts_new_enquiries IS TRUE
    )
    AND EXISTS (
      SELECT 1 FROM public.moodboard_categories c
      WHERE c.id = category_id AND c.is_active IS TRUE
        AND c.publication_status = 'published'
    )
    AND EXISTS (
      SELECT 1 FROM public.moodboard_subcategories s
      WHERE s.id = subcategory_id AND s.category_id = provider_services.category_id
        AND s.is_active IS TRUE AND s.publication_status = 'published'
    )
  );

DROP POLICY IF EXISTS provider_service_coverage_public_read ON public.provider_service_coverage;
CREATE POLICY provider_service_coverage_public_read
  ON public.provider_service_coverage FOR SELECT TO anon, authenticated
  USING (
    is_active IS TRUE
    AND EXISTS (
      SELECT 1 FROM public.provider_services s
      JOIN public.service_provider_profiles p ON p.id = s.provider_id
      WHERE s.id = provider_service_id
        AND s.is_active IS TRUE
        AND s.accepts_new_enquiries IS TRUE
        AND p.is_discoverable IS TRUE
        AND p.verification_status = 'verified'
        AND p.accepts_new_enquiries IS TRUE
    )
  );

REVOKE ALL ON TABLE
  public.service_provider_profiles,
  public.provider_services,
  public.provider_service_coverage
FROM anon, authenticated;

GRANT SELECT ON TABLE
  public.service_provider_profiles,
  public.provider_services,
  public.provider_service_coverage
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.service_provider_profiles,
  public.provider_services,
  public.provider_service_coverage
TO service_role;

COMMIT;
