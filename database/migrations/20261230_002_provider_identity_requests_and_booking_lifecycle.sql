BEGIN;

-- Canonical provider identity. Existing store UUIDs are retained as immutable
-- legacy mappings so every existing service and booking remains addressable.
CREATE TABLE IF NOT EXISTS public.providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_type TEXT NOT NULL CHECK (provider_type IN ('individual', 'business')),
  display_name TEXT NOT NULL CHECK (length(btrim(display_name)) BETWEEN 2 AND 160),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_review', 'approved', 'suspended', 'retired')),
  legacy_store_id UUID UNIQUE REFERENCES public.stores(id) ON DELETE RESTRICT,
  onboarding_idempotency_key TEXT UNIQUE,
  reviewed_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT providers_id_legacy_store_unique UNIQUE (id, legacy_store_id)
);

INSERT INTO public.providers (id, provider_type, display_name, status, legacy_store_id)
SELECT s.id, 'business', s.name, 'draft', s.id
FROM public.stores s
WHERE EXISTS (
  SELECT 1 FROM public.store_provider_profiles sp WHERE sp.store_id = s.id
) OR EXISTS (
  SELECT 1 FROM public.provider_services legacy_service WHERE legacy_service.store_id = s.id
)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.provider_profiles (
  provider_id UUID PRIMARY KEY REFERENCES public.providers(id) ON DELETE RESTRICT,
  display_name TEXT NOT NULL CHECK (length(btrim(display_name)) BETWEEN 2 AND 160),
  short_description TEXT,
  description TEXT,
  logo_url TEXT,
  cover_url TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  website_url TEXT,
  public_contact_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  profile_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (profile_status IN ('draft', 'pending_review', 'published', 'suspended', 'retired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.provider_profiles (
  provider_id, display_name, short_description, description, logo_url, cover_url,
  contact_email, contact_phone, website_url, public_contact_enabled, profile_status,
  created_at, updated_at
)
SELECT p.id, sp.display_name, sp.short_description, sp.description, sp.logo_url, sp.cover_url,
       sp.contact_email, sp.contact_phone, sp.website_url, sp.public_contact_enabled,
       sp.profile_status, sp.created_at, sp.updated_at
FROM public.store_provider_profiles sp
JOIN public.providers p ON p.legacy_store_id = sp.store_id
ON CONFLICT (provider_id) DO NOTHING;

-- Service-owning legacy tenants without a profile remain draft and manageable.
INSERT INTO public.provider_profiles(provider_id, display_name, profile_status)
SELECT p.id, s.name, 'draft'
FROM public.providers p
JOIN public.stores s ON s.id = p.legacy_store_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.provider_profiles existing_profile WHERE existing_profile.provider_id = p.id
)
ON CONFLICT (provider_id) DO NOTHING;

UPDATE public.providers p
SET status = CASE pp.profile_status
  WHEN 'published' THEN 'approved'
  WHEN 'pending_review' THEN 'pending_review'
  WHEN 'suspended' THEN 'suspended'
  WHEN 'retired' THEN 'retired'
  ELSE 'draft'
END,
updated_at = NOW()
FROM public.provider_profiles pp
WHERE pp.provider_id = p.id;

CREATE TABLE IF NOT EXISTS public.provider_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  member_role TEXT NOT NULL CHECK (member_role IN ('owner', 'admin', 'operations', 'worker', 'assistant')),
  membership_status TEXT NOT NULL DEFAULT 'invited'
    CHECK (membership_status IN ('invited', 'active', 'suspended', 'revoked')),
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider_id, auth_user_id),
  UNIQUE (id, provider_id)
);

-- Preserve the existing administrator identity and state. Inactive legacy
-- administrators become suspended memberships; no account is activated here.
INSERT INTO public.provider_members (
  provider_id, auth_user_id, member_role, membership_status, activated_at
)
SELECT p.id, a.id, 'admin',
       CASE WHEN a.is_active IS TRUE THEN 'active' ELSE 'suspended' END,
       CASE WHEN a.is_active IS TRUE THEN a.created_at ELSE NULL END
FROM public.admins a
JOIN public.providers p ON p.legacy_store_id = a.store_id
JOIN auth.users u ON u.id = a.id
WHERE a.role = 'store_admin' AND a.store_id IS NOT NULL
ON CONFLICT (provider_id, auth_user_id) DO NOTHING;

CREATE INDEX IF NOT EXISTS provider_members_user_active_idx
  ON public.provider_members(auth_user_id, provider_id)
  WHERE membership_status = 'active';

CREATE TABLE IF NOT EXISTS public.provider_categories (
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  legacy_store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  marketplace_category_id UUID NOT NULL REFERENCES public.marketplace_categories(id) ON DELETE RESTRICT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  participation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (participation_status IN ('pending', 'approved', 'rejected', 'suspended')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (provider_id, marketplace_category_id),
  CONSTRAINT provider_categories_provider_store_fkey
    FOREIGN KEY (provider_id, legacy_store_id)
    REFERENCES public.providers(id, legacy_store_id) ON DELETE RESTRICT
);

INSERT INTO public.provider_categories (
  provider_id, legacy_store_id, marketplace_category_id, is_primary,
  participation_status, requested_at, reviewed_at, reviewed_by, review_note, created_at
)
SELECT p.id, smc.store_id, smc.marketplace_category_id, smc.is_primary,
       smc.participation_status, smc.requested_at, smc.reviewed_at,
       smc.reviewed_by, smc.review_note, smc.created_at
FROM public.store_marketplace_categories smc
JOIN public.providers p ON p.legacy_store_id = smc.store_id
ON CONFLICT (provider_id, marketplace_category_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.provider_service_taxonomy_categories (
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  category_slug TEXT NOT NULL REFERENCES public.service_taxonomy_categories(slug) ON DELETE RESTRICT,
  participation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (participation_status IN ('pending', 'approved', 'rejected', 'suspended')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  review_note TEXT,
  PRIMARY KEY (provider_id, category_slug)
);

-- Add canonical ownership without removing the legacy store_id compatibility
-- keys. All backfills are deterministic through providers.legacy_store_id.
ALTER TABLE public.store_provider_profiles ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.store_marketplace_categories ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.provider_services ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.provider_services ALTER COLUMN marketplace_category_id DROP NOT NULL;
ALTER TABLE public.provider_services ALTER COLUMN store_id DROP NOT NULL;
ALTER TABLE public.provider_service_prices ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.provider_service_media ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.store_service_locations ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.store_service_locations ALTER COLUMN store_id DROP NOT NULL;
ALTER TABLE public.provider_service_coverage ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.provider_service_coverage ALTER COLUMN store_id DROP NOT NULL;
ALTER TABLE public.store_service_people ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.store_service_people ALTER COLUMN store_id DROP NOT NULL;
ALTER TABLE public.store_service_resources ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.store_service_resources ALTER COLUMN store_id DROP NOT NULL;
ALTER TABLE public.provider_service_assignments ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.provider_service_assignments ALTER COLUMN store_id DROP NOT NULL;
ALTER TABLE public.service_availability_rules ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.service_availability_rules ALTER COLUMN store_id DROP NOT NULL;
ALTER TABLE public.service_availability_exceptions ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.service_availability_exceptions ALTER COLUMN store_id DROP NOT NULL;
ALTER TABLE public.provider_service_bookings ADD COLUMN IF NOT EXISTS provider_id UUID;
ALTER TABLE public.provider_service_bookings ALTER COLUMN store_id DROP NOT NULL;

UPDATE public.store_provider_profiles x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.store_marketplace_categories x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.provider_services x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.provider_service_prices x SET provider_id = s.provider_id
FROM public.provider_services s WHERE s.id = x.service_id AND x.provider_id IS NULL;
UPDATE public.provider_service_media x SET provider_id = s.provider_id
FROM public.provider_services s WHERE s.id = x.service_id AND x.provider_id IS NULL;
UPDATE public.store_service_locations x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.provider_service_coverage x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.store_service_people x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.store_service_resources x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.provider_service_assignments x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.service_availability_rules x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.service_availability_exceptions x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;
UPDATE public.provider_service_bookings x SET provider_id = p.id
FROM public.providers p WHERE p.legacy_store_id = x.store_id AND x.provider_id IS NULL;

-- Preserve reviewed legacy service-category participation where the old category
-- slug maps to the canonical service taxonomy. Product-only categories do not map.
INSERT INTO public.provider_service_taxonomy_categories(
  provider_id, category_slug, participation_status, requested_at, reviewed_at, reviewed_by, review_note
)
SELECT DISTINCT p.id, canonical.slug,
       CASE legacy.participation_status
         WHEN 'approved' THEN 'approved'
         WHEN 'suspended' THEN 'suspended'
         WHEN 'rejected' THEN 'rejected'
         ELSE 'pending'
       END,
       legacy.requested_at, legacy.reviewed_at, legacy.reviewed_by, legacy.review_note
FROM public.store_marketplace_categories legacy
JOIN public.providers p ON p.legacy_store_id = legacy.store_id
JOIN public.marketplace_categories old_category ON old_category.id = legacy.marketplace_category_id
JOIN public.service_taxonomy_categories canonical ON canonical.slug = old_category.slug
ON CONFLICT (provider_id, category_slug) DO NOTHING;

-- Service rows without a matching legacy participation record remain pending.
INSERT INTO public.provider_service_taxonomy_categories(provider_id, category_slug, participation_status)
SELECT DISTINCT s.provider_id, s.service_category_slug, 'pending'
FROM public.provider_services s
WHERE s.service_category_slug IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_taxonomy_categories pc
    WHERE pc.provider_id = s.provider_id AND pc.category_slug = s.service_category_slug
  )
ON CONFLICT (provider_id, category_slug) DO NOTHING;


DO $$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'store_provider_profiles', 'store_marketplace_categories', 'provider_services',
    'provider_service_prices', 'provider_service_media', 'store_service_locations',
    'provider_service_coverage', 'store_service_people', 'store_service_resources',
    'provider_service_assignments', 'service_availability_rules',
    'service_availability_exceptions', 'provider_service_bookings'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN provider_id SET NOT NULL', v_table);
  END LOOP;
END $$;

ALTER TABLE public.store_provider_profiles
  ADD CONSTRAINT store_provider_profiles_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.store_marketplace_categories
  ADD CONSTRAINT store_marketplace_categories_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.provider_services
  ADD CONSTRAINT provider_services_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.store_service_locations
  ADD CONSTRAINT store_service_locations_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.store_service_locations
  ADD CONSTRAINT store_service_locations_id_provider_unique UNIQUE (id, provider_id);
ALTER TABLE public.provider_service_coverage
  ADD CONSTRAINT provider_service_coverage_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_coverage
  ADD CONSTRAINT provider_service_coverage_provider_location_fkey
  FOREIGN KEY (location_id, provider_id)
  REFERENCES public.store_service_locations(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.store_service_people
  ADD CONSTRAINT store_service_people_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.store_service_resources
  ADD CONSTRAINT store_service_resources_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_assignments
  ADD CONSTRAINT provider_service_assignments_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.service_availability_rules
  ADD CONSTRAINT service_availability_rules_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.service_availability_exceptions
  ADD CONSTRAINT service_availability_exceptions_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_bookings
  ADD CONSTRAINT provider_service_bookings_provider_fkey FOREIGN KEY (provider_id)
  REFERENCES public.providers(id) ON DELETE RESTRICT;

ALTER TABLE public.provider_services
  ADD CONSTRAINT provider_services_id_provider_unique UNIQUE (id, provider_id);
ALTER TABLE public.provider_service_prices
  ADD CONSTRAINT provider_service_prices_id_provider_unique UNIQUE (id, provider_id);
ALTER TABLE public.provider_service_media
  ADD CONSTRAINT provider_service_media_id_provider_unique UNIQUE (id, provider_id);
ALTER TABLE public.store_service_people
  ADD CONSTRAINT store_service_people_id_provider_unique UNIQUE (id, provider_id);
ALTER TABLE public.store_service_resources
  ADD CONSTRAINT store_service_resources_id_provider_unique UNIQUE (id, provider_id);

ALTER TABLE public.store_provider_profiles
  ADD CONSTRAINT store_provider_profiles_provider_store_fkey
  FOREIGN KEY (provider_id, store_id)
  REFERENCES public.providers(id, legacy_store_id) ON DELETE RESTRICT;
ALTER TABLE public.store_marketplace_categories
  ADD CONSTRAINT store_marketplace_categories_provider_store_fkey
  FOREIGN KEY (provider_id, store_id)
  REFERENCES public.providers(id, legacy_store_id) ON DELETE RESTRICT;
ALTER TABLE public.provider_services
  ADD CONSTRAINT provider_services_provider_store_fkey
  FOREIGN KEY (provider_id, store_id)
  REFERENCES public.providers(id, legacy_store_id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_prices
  ADD CONSTRAINT provider_service_prices_provider_service_fkey
  FOREIGN KEY (service_id, provider_id)
  REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_media
  ADD CONSTRAINT provider_service_media_provider_service_fkey
  FOREIGN KEY (service_id, provider_id)
  REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.store_service_locations
  ADD CONSTRAINT store_service_locations_provider_store_fkey
  FOREIGN KEY (provider_id, store_id)
  REFERENCES public.providers(id, legacy_store_id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_coverage
  ADD CONSTRAINT provider_service_coverage_provider_store_fkey
  FOREIGN KEY (provider_id, store_id)
  REFERENCES public.providers(id, legacy_store_id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_coverage
  ADD CONSTRAINT provider_service_coverage_provider_service_fkey
  FOREIGN KEY (service_id, provider_id)
  REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.store_service_people
  ADD CONSTRAINT store_service_people_provider_store_fkey
  FOREIGN KEY (provider_id, store_id)
  REFERENCES public.providers(id, legacy_store_id) ON DELETE RESTRICT;
ALTER TABLE public.store_service_resources
  ADD CONSTRAINT store_service_resources_provider_store_fkey
  FOREIGN KEY (provider_id, store_id)
  REFERENCES public.providers(id, legacy_store_id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_assignments
  ADD CONSTRAINT provider_service_assignments_provider_service_fkey
  FOREIGN KEY (service_id, provider_id)
  REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_assignments
  ADD CONSTRAINT provider_service_assignments_provider_person_fkey
  FOREIGN KEY (person_id, provider_id)
  REFERENCES public.store_service_people(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_assignments
  ADD CONSTRAINT provider_service_assignments_provider_resource_fkey
  FOREIGN KEY (resource_id, provider_id)
  REFERENCES public.store_service_resources(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.service_availability_rules
  ADD CONSTRAINT service_availability_rules_provider_service_fkey
  FOREIGN KEY (service_id, provider_id)
  REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.service_availability_rules
  ADD CONSTRAINT service_availability_rules_provider_person_fkey
  FOREIGN KEY (person_id, provider_id)
  REFERENCES public.store_service_people(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.service_availability_rules
  ADD CONSTRAINT service_availability_rules_provider_resource_fkey
  FOREIGN KEY (resource_id, provider_id)
  REFERENCES public.store_service_resources(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.service_availability_exceptions
  ADD CONSTRAINT service_availability_exceptions_provider_service_fkey
  FOREIGN KEY (service_id, provider_id)
  REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.service_availability_exceptions
  ADD CONSTRAINT service_availability_exceptions_provider_person_fkey
  FOREIGN KEY (person_id, provider_id)
  REFERENCES public.store_service_people(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.service_availability_exceptions
  ADD CONSTRAINT service_availability_exceptions_provider_resource_fkey
  FOREIGN KEY (resource_id, provider_id)
  REFERENCES public.store_service_resources(id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.provider_service_bookings
  ADD CONSTRAINT provider_service_bookings_provider_service_fkey
  FOREIGN KEY (service_id, provider_id)
  REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS provider_services_provider_status_idx
  ON public.provider_services(provider_id, status, service_category_slug);
CREATE UNIQUE INDEX IF NOT EXISTS provider_services_provider_slug_unique
  ON public.provider_services(provider_id, slug);
CREATE UNIQUE INDEX IF NOT EXISTS provider_service_prices_one_primary_idx
  ON public.provider_service_prices(provider_id, service_id)
  WHERE is_primary IS TRUE AND is_active IS TRUE;
CREATE INDEX IF NOT EXISTS provider_bookings_provider_schedule_idx
  ON public.provider_service_bookings(provider_id, starts_at)
  WHERE is_test_data IS FALSE;

CREATE TABLE IF NOT EXISTS public.service_request_policies (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  request_expiry_minutes INTEGER,
  guest_retention_days INTEGER,
  max_offer_rounds SMALLINT NOT NULL DEFAULT 3 CHECK (max_offer_rounds BETWEEN 1 AND 10),
  updated_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT service_request_policy_expiry_valid CHECK (
    request_expiry_minutes IS NULL OR request_expiry_minutes BETWEEN 5 AND 10080
  ),
  CONSTRAINT service_request_policy_guest_retention_valid CHECK (
    guest_retention_days IS NULL OR guest_retention_days BETWEEN 1 AND 3650
  )
);

CREATE TABLE IF NOT EXISTS public.provider_commission_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_name TEXT NOT NULL CHECK (length(btrim(policy_name)) BETWEEN 2 AND 120),
  commission_basis_points INTEGER NOT NULL CHECK (commission_basis_points BETWEEN 0 AND 10000),
  effective_from TIMESTAMPTZ NOT NULL,
  effective_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT provider_commission_policy_dates_valid CHECK (
    effective_until IS NULL OR effective_until > effective_from
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS provider_commission_policy_one_active_idx
  ON public.provider_commission_policies ((is_active))
  WHERE is_active IS TRUE;

CREATE TABLE IF NOT EXISTS public.service_guest_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name TEXT NOT NULL CHECK (length(btrim(display_name)) BETWEEN 2 AND 120),
  email TEXT,
  phone TEXT NOT NULL,
  consent_notice_version TEXT NOT NULL,
  consented_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT service_guest_lead_contact_valid CHECK (
    email IS NOT NULL OR length(regexp_replace(phone, '\\D', '', 'g')) BETWEEN 7 AND 15
  ),
  CONSTRAINT service_guest_lead_expiry_valid CHECK (expires_at > created_at)
);

CREATE TABLE IF NOT EXISTS public.service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_auth_user_id UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
  customer_account_id UUID REFERENCES public.customer_accounts(id) ON DELETE RESTRICT,
  guest_lead_id UUID REFERENCES public.service_guest_leads(id) ON DELETE RESTRICT,
  category_slug TEXT NOT NULL REFERENCES public.service_taxonomy_categories(slug) ON DELETE RESTRICT,
  subcategory_slug TEXT,
  delivery_mode TEXT NOT NULL CHECK (delivery_mode IN ('at_provider', 'at_customer', 'remote', 'venue', 'hybrid')),
  country_code CHAR(2) NOT NULL DEFAULT 'ZA',
  administrative_area TEXT,
  locality TEXT NOT NULL CHECK (length(btrim(locality)) BETWEEN 2 AND 120),
  postal_code TEXT,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  radius_km NUMERIC(5,2),
  requested_starts_at TIMESTAMPTZ NOT NULL,
  requested_ends_at TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
  public_budget_minor BIGINT CHECK (public_budget_minor IS NULL OR public_budget_minor >= 0),
  public_notes TEXT CHECK (public_notes IS NULL OR length(public_notes) <= 2000),
  request_status TEXT NOT NULL DEFAULT 'open'
    CHECK (request_status IN ('open', 'offered', 'accepted', 'cancelled', 'expired', 'completed', 'no_show', 'disputed')),
  accepted_provider_id UUID REFERENCES public.providers(id) ON DELETE RESTRICT,
  accepted_recipient_id UUID,
  booking_id UUID,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  idempotency_key TEXT NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT service_requests_requester_valid CHECK (
    (requester_auth_user_id IS NOT NULL AND guest_lead_id IS NULL)
    OR (requester_auth_user_id IS NULL AND guest_lead_id IS NOT NULL)
  ),
  CONSTRAINT service_requests_time_valid CHECK (requested_ends_at > requested_starts_at),
  CONSTRAINT service_requests_coordinates_pair CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CONSTRAINT service_requests_latitude_valid CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CONSTRAINT service_requests_longitude_valid CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  CONSTRAINT service_requests_radius_valid CHECK (radius_km IS NULL OR (radius_km BETWEEN 1 AND 100 AND latitude IS NOT NULL)),
  CONSTRAINT service_requests_expiry_valid CHECK (expires_at > created_at),
  CONSTRAINT service_requests_subcategory_fkey
    FOREIGN KEY (category_slug, subcategory_slug)
    REFERENCES public.service_taxonomy_subcategories(category_slug, slug) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS service_requests_requester_idempotency_idx
  ON public.service_requests(requester_auth_user_id, idempotency_key)
  WHERE requester_auth_user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS service_requests_guest_idempotency_idx
  ON public.service_requests(guest_lead_id, idempotency_key)
  WHERE guest_lead_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS service_requests_open_feed_idx
  ON public.service_requests(category_slug, subcategory_slug, expires_at)
  WHERE request_status IN ('open', 'offered');

CREATE TABLE IF NOT EXISTS public.service_request_private_details (
  request_id UUID PRIMARY KEY REFERENCES public.service_requests(id) ON DELETE RESTRICT,
  contact_name TEXT NOT NULL CHECK (length(btrim(contact_name)) BETWEEN 2 AND 120),
  contact_email TEXT,
  contact_phone TEXT,
  exact_address_line_1 TEXT,
  exact_address_line_2 TEXT,
  private_budget_ceiling_minor BIGINT CHECK (
    private_budget_ceiling_minor IS NULL OR private_budget_ceiling_minor >= 0
  ),
  disclosure_consent BOOLEAN NOT NULL DEFAULT FALSE,
  released_to_provider_id UUID REFERENCES public.providers(id) ON DELETE RESTRICT,
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT service_request_private_disclosure_valid CHECK (
    (released_to_provider_id IS NULL AND released_at IS NULL)
    OR (released_to_provider_id IS NOT NULL AND released_at IS NOT NULL AND disclosure_consent IS TRUE)
  )
);

CREATE TABLE IF NOT EXISTS public.service_request_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  service_id UUID NOT NULL,
  distance_km NUMERIC(7,2),
  recipient_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (recipient_status IN ('pending', 'declined', 'accepted', 'taken', 'expired', 'withdrawn')),
  matched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  UNIQUE (request_id, provider_id),
  UNIQUE (id, request_id, provider_id),
  CONSTRAINT service_request_recipients_service_provider_fkey
    FOREIGN KEY (service_id, provider_id)
    REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS service_request_recipients_provider_feed_idx
  ON public.service_request_recipients(provider_id, recipient_status, matched_at DESC);

CREATE TABLE IF NOT EXISTS public.service_request_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE RESTRICT,
  recipient_id UUID NOT NULL REFERENCES public.service_request_recipients(id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  created_by_type TEXT NOT NULL CHECK (created_by_type IN ('customer', 'provider')),
  created_by_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  offer_round SMALLINT NOT NULL CHECK (offer_round BETWEEN 1 AND 10),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  message TEXT CHECK (message IS NULL OR length(message) <= 1000),
  offer_status TEXT NOT NULL DEFAULT 'proposed'
    CHECK (offer_status IN ('proposed', 'accepted', 'rejected', 'superseded', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  idempotency_key TEXT CHECK (idempotency_key IS NULL OR length(idempotency_key) BETWEEN 8 AND 120),
  CONSTRAINT service_request_offers_recipient_request_provider_fkey
    FOREIGN KEY (recipient_id, request_id, provider_id)
    REFERENCES public.service_request_recipients(id, request_id, provider_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS service_request_offers_round_idx
  ON public.service_request_offers(request_id, recipient_id, offer_round DESC);
CREATE UNIQUE INDEX IF NOT EXISTS service_request_offers_round_unique_idx
  ON public.service_request_offers(request_id, recipient_id, offer_round);
CREATE UNIQUE INDEX IF NOT EXISTS service_request_offers_active_proposal_idx
  ON public.service_request_offers(recipient_id) WHERE offer_status = 'proposed';
CREATE UNIQUE INDEX IF NOT EXISTS service_request_offers_idempotency_idx
  ON public.service_request_offers(recipient_id, created_by_type, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.service_request_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE RESTRICT,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('customer', 'provider', 'system', 'admin')),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
  provider_id UUID REFERENCES public.providers(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  event_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT CHECK (idempotency_key IS NULL OR length(idempotency_key) BETWEEN 8 AND 120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (length(event_type) BETWEEN 2 AND 80)
);
CREATE UNIQUE INDEX IF NOT EXISTS service_request_events_idempotency_idx
  ON public.service_request_events(request_id, actor_user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.provider_service_booking_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES public.provider_service_bookings(id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('customer', 'provider', 'system', 'admin')),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  previous_status TEXT,
  next_status TEXT,
  event_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS provider_service_booking_events_idempotency_idx
  ON public.provider_service_booking_events(booking_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.service_waitlist_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  service_id UUID NOT NULL,
  waitlist_status TEXT NOT NULL DEFAULT 'waiting'
    CHECK (waitlist_status IN ('waiting', 'offered', 'accepted', 'withdrawn', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, provider_id),
  CONSTRAINT service_waitlist_service_provider_fkey
    FOREIGN KEY (service_id, provider_id)
    REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT
);

ALTER TABLE public.store_service_locations
  ADD COLUMN latitude NUMERIC(9,6),
  ADD COLUMN longitude NUMERIC(9,6),
  ADD CONSTRAINT store_service_locations_coordinates_pair CHECK ((latitude IS NULL) = (longitude IS NULL)),
  ADD CONSTRAINT store_service_locations_latitude_valid CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  ADD CONSTRAINT store_service_locations_longitude_valid CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);

CREATE TABLE IF NOT EXISTS public.provider_service_negotiation_settings (
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  service_id UUID NOT NULL,
  minimum_offer_minor BIGINT CHECK (minimum_offer_minor IS NULL OR minimum_offer_minor >= 0),
  maximum_offer_minor BIGINT CHECK (maximum_offer_minor IS NULL OR maximum_offer_minor >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (provider_id, service_id),
  CONSTRAINT provider_service_negotiation_range_valid CHECK (
    minimum_offer_minor IS NULL OR maximum_offer_minor IS NULL OR maximum_offer_minor >= minimum_offer_minor
  ),
  CONSTRAINT provider_service_negotiation_service_fkey FOREIGN KEY (service_id, provider_id)
    REFERENCES public.provider_services(id, provider_id) ON DELETE RESTRICT
);

ALTER TABLE public.provider_service_bookings
  ADD COLUMN request_id UUID UNIQUE REFERENCES public.service_requests(id) ON DELETE RESTRICT,
  ADD COLUMN accepted_price_minor BIGINT CHECK (accepted_price_minor IS NULL OR accepted_price_minor >= 0),
  ADD COLUMN accepted_terms_snapshot JSONB,
  ADD COLUMN payment_method TEXT CHECK (
    payment_method IS NULL OR payment_method IN ('cash', 'eft', 'provider_payment_link')
  ),
  ADD COLUMN commission_basis_points_snapshot INTEGER CHECK (
    commission_basis_points_snapshot IS NULL OR commission_basis_points_snapshot BETWEEN 0 AND 10000
  ),
  ADD COLUMN idempotency_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS provider_service_bookings_idempotency_idx
  ON public.provider_service_bookings(idempotency_key)
  WHERE idempotency_key IS NOT NULL;
ALTER TABLE public.provider_service_bookings
  DROP CONSTRAINT IF EXISTS provider_service_bookings_status_check;
ALTER TABLE public.provider_service_bookings
  ADD CONSTRAINT provider_service_bookings_status_check
  CHECK (status IN ('requested', 'confirmed', 'in_progress', 'completed', 'cancelled', 'declined', 'no_show', 'disputed'));

ALTER TABLE public.service_requests
  ADD CONSTRAINT service_requests_accepted_recipient_fkey
  FOREIGN KEY (accepted_recipient_id, id, accepted_provider_id)
  REFERENCES public.service_request_recipients(id, request_id, provider_id) ON DELETE RESTRICT;
ALTER TABLE public.service_requests
  ADD CONSTRAINT service_requests_booking_fkey
  FOREIGN KEY (booking_id) REFERENCES public.provider_service_bookings(id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.enforce_provider_service_eligibility()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
  v_provider_status TEXT;
  v_profile_status TEXT;
  v_store_active BOOLEAN;
BEGIN
  IF TG_OP = 'UPDATE' AND (
    NEW.provider_id IS DISTINCT FROM OLD.provider_id
    OR NEW.store_id IS DISTINCT FROM OLD.store_id
  ) THEN
    RAISE EXCEPTION 'Provider service ownership is immutable.'
      USING ERRCODE = '23514';
  END IF;

  SELECT status INTO v_provider_status
  FROM public.providers WHERE id = NEW.provider_id;
  IF v_provider_status IS NULL THEN
    RAISE EXCEPTION 'A canonical provider identity is required.'
      USING ERRCODE = '23503';
  END IF;

  IF NEW.service_category_slug IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.service_taxonomy_categories c
      JOIN public.provider_service_taxonomy_categories pc
        ON pc.category_slug = c.slug AND pc.provider_id = NEW.provider_id
       AND pc.participation_status = 'approved'
      WHERE c.slug = NEW.service_category_slug
        AND c.service_publishing_enabled IS TRUE
    ) THEN
      RAISE EXCEPTION 'Canonical provider category participation must be approved before creating a service.'
        USING ERRCODE = '23514';
    END IF;
    IF NEW.service_subcategory_slug IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.service_taxonomy_subcategories sc
      WHERE sc.slug = NEW.service_subcategory_slug
        AND sc.category_slug = NEW.service_category_slug
        AND sc.service_publishing_enabled IS TRUE
    ) THEN
      RAISE EXCEPTION 'The selected service subcategory is not accepting service publishing.'
        USING ERRCODE = '23503';
    END IF;
    SELECT profile_status INTO v_profile_status
    FROM public.provider_profiles WHERE provider_id = NEW.provider_id;
    IF NEW.status IN ('pending_review', 'published')
       AND (v_provider_status <> 'approved' OR v_profile_status <> 'published') THEN
      RAISE EXCEPTION 'Provider identity and profile approval are required before service review or publication.'
        USING ERRCODE = '23514';
    END IF;
  ELSE
    SELECT is_active INTO v_store_active FROM public.stores WHERE id = NEW.store_id;
    IF v_store_active IS DISTINCT FROM TRUE THEN
      RAISE EXCEPTION 'A legacy provider store must remain active while legacy category mapping is used.'
        USING ERRCODE = '23503';
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM public.store_marketplace_categories smc
      JOIN public.marketplace_categories mc ON mc.id = smc.marketplace_category_id
      WHERE smc.store_id = NEW.store_id
        AND smc.marketplace_category_id = NEW.marketplace_category_id
        AND smc.participation_status = 'approved'
        AND mc.is_active IS TRUE AND mc.publication_status = 'published'
        AND mc.audience_policy = 'general'
    ) THEN
      RAISE EXCEPTION 'Legacy provider category participation must be approved before a service can use this category.'
        USING ERRCODE = '23514';
    END IF;
    IF NEW.marketplace_subcategory_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.marketplace_subcategories msc
      WHERE msc.id = NEW.marketplace_subcategory_id
        AND msc.marketplace_category_id = NEW.marketplace_category_id
        AND msc.is_active IS TRUE AND msc.publication_status = 'published'
    ) THEN
      RAISE EXCEPTION 'The selected legacy provider service subcategory is unavailable.'
        USING ERRCODE = '23503';
    END IF;
    IF NEW.status IN ('pending_review', 'published') THEN
      SELECT profile_status INTO v_profile_status
      FROM public.store_provider_profiles WHERE store_id = NEW.store_id;
      IF v_profile_status IS DISTINCT FROM 'published' THEN
        RAISE EXCEPTION 'The legacy provider profile must be published before a service can be submitted or published.'
          USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;

  IF NEW.status = 'published' AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_prices
    WHERE service_id = NEW.id AND provider_id = NEW.provider_id
      AND is_active IS TRUE AND valid_from <= NOW()
      AND (valid_until IS NULL OR valid_until > NOW())
  ) THEN
    RAISE EXCEPTION 'A service requires an active price before publication.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_provider_availability_scope()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
  v_service_status TEXT;
  v_timezone_valid BOOLEAN;
BEGIN
  SELECT status INTO v_service_status
  FROM public.provider_services
  WHERE id = NEW.service_id AND provider_id = NEW.provider_id
  FOR UPDATE;

  IF v_service_status IS NULL THEN
    RAISE EXCEPTION 'A provider-owned service is required for availability.'
      USING ERRCODE = '23503';
  END IF;
  IF NEW.is_active IS TRUE AND v_service_status NOT IN ('draft', 'pending_review', 'published') THEN
    RAISE EXCEPTION 'Availability can only be activated for an eligible service.'
      USING ERRCODE = '23514';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names
    WHERE name = NEW.timezone AND (position('/' IN name) > 0 OR name = 'UTC')
  ) INTO v_timezone_valid;
  IF NOT v_timezone_valid THEN
    RAISE EXCEPTION 'A valid IANA timezone is required.' USING ERRCODE = '23514';
  END IF;

  IF NEW.is_active IS TRUE AND NEW.person_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_assignments
    WHERE service_id = NEW.service_id AND provider_id = NEW.provider_id
      AND person_id = NEW.person_id AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Availability person must be actively assigned to this service.' USING ERRCODE = '23514';
  END IF;
  IF NEW.is_active IS TRUE AND NEW.resource_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_assignments
    WHERE service_id = NEW.service_id AND provider_id = NEW.provider_id
      AND resource_id = NEW.resource_id AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Availability resource must be actively assigned to this service.' USING ERRCODE = '23514';
  END IF;

  IF NEW.is_active IS TRUE AND EXISTS (
    SELECT 1 FROM public.service_availability_rules r
    WHERE r.service_id = NEW.service_id AND r.provider_id = NEW.provider_id
      AND r.weekday = NEW.weekday AND r.is_active IS TRUE AND r.id <> NEW.id
      AND r.person_id IS NOT DISTINCT FROM NEW.person_id
      AND r.resource_id IS NOT DISTINCT FROM NEW.resource_id
      AND (r.effective_until IS NULL OR NEW.effective_from IS NULL OR r.effective_until >= NEW.effective_from)
      AND (NEW.effective_until IS NULL OR r.effective_from IS NULL OR NEW.effective_until >= r.effective_from)
      AND r.start_local_time < NEW.end_local_time
      AND NEW.start_local_time < r.end_local_time
  ) THEN
    RAISE EXCEPTION 'Availability rules cannot overlap for the same provider service and delivery scope.'
      USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_provider_exception_scope()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
  v_service_status TEXT;
BEGIN
  SELECT status INTO v_service_status
  FROM public.provider_services
  WHERE id = NEW.service_id AND provider_id = NEW.provider_id
  FOR UPDATE;
  IF v_service_status IS NULL THEN
    RAISE EXCEPTION 'A provider-owned service is required for an availability exception.'
      USING ERRCODE = '23503';
  END IF;
  IF NEW.is_active IS TRUE AND v_service_status NOT IN ('draft', 'pending_review', 'published') THEN
    RAISE EXCEPTION 'Availability exceptions can only be activated for an eligible service.'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.is_active IS TRUE AND NEW.person_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_assignments
    WHERE service_id = NEW.service_id AND provider_id = NEW.provider_id
      AND person_id = NEW.person_id AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Availability exception person must be actively assigned to this service.'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.is_active IS TRUE AND NEW.resource_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_assignments
    WHERE service_id = NEW.service_id AND provider_id = NEW.provider_id
      AND resource_id = NEW.resource_id AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Availability exception resource must be actively assigned to this service.'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.is_active IS TRUE AND EXISTS (
    SELECT 1 FROM public.service_availability_exceptions e
    WHERE e.service_id = NEW.service_id AND e.provider_id = NEW.provider_id
      AND e.is_active IS TRUE AND e.id <> NEW.id
      AND e.person_id IS NOT DISTINCT FROM NEW.person_id
      AND e.resource_id IS NOT DISTINCT FROM NEW.resource_id
      AND e.starts_at < NEW.ends_at AND NEW.starts_at < e.ends_at
  ) THEN
    RAISE EXCEPTION 'Availability exceptions cannot overlap for the same provider service and delivery scope.'
      USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_service_lifecycle_event_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION 'Service lifecycle events are append-only.'
    USING ERRCODE = '55000';
END;
$function$;

CREATE TRIGGER trg_service_request_events_immutable
BEFORE UPDATE OR DELETE ON public.service_request_events
FOR EACH ROW EXECUTE FUNCTION public.prevent_service_lifecycle_event_mutation();
CREATE TRIGGER trg_provider_booking_events_immutable
BEFORE UPDATE OR DELETE ON public.provider_service_booking_events
FOR EACH ROW EXECUTE FUNCTION public.prevent_service_lifecycle_event_mutation();

CREATE OR REPLACE FUNCTION public.provider_service_slot_is_available(
  p_service_id UUID,
  p_starts_at TIMESTAMPTZ,
  p_ends_at TIMESTAMPTZ,
  p_exclude_booking_id UUID DEFAULT NULL
) RETURNS BOOLEAN
LANGUAGE plpgsql
AS $function$
DECLARE
  v_service public.provider_services%ROWTYPE;
  v_has_schedule BOOLEAN;
  v_extra_hours BOOLEAN;
  v_capacity INTEGER;
  v_booked INTEGER;
  v_local_start TIMESTAMP;
  v_local_end TIMESTAMP;
BEGIN
  IF p_ends_at <= p_starts_at THEN RETURN FALSE; END IF;
  SELECT * INTO v_service FROM public.provider_services
  WHERE id = p_service_id AND status = 'published';
  IF NOT FOUND THEN RETURN FALSE; END IF;
  IF p_starts_at < NOW() + make_interval(mins => v_service.lead_time_minutes) THEN RETURN FALSE; END IF;
  IF v_service.booking_window_days IS NOT NULL
     AND p_starts_at > NOW() + make_interval(days => v_service.booking_window_days) THEN RETURN FALSE; END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.service_availability_rules r
    WHERE r.service_id = p_service_id
      AND r.provider_id = v_service.provider_id
      AND r.is_active IS TRUE
      AND (r.person_id IS NULL OR EXISTS (SELECT 1 FROM public.provider_service_assignments a WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id AND a.person_id = r.person_id AND a.is_active IS TRUE))
      AND (r.resource_id IS NULL OR EXISTS (SELECT 1 FROM public.provider_service_assignments a WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id AND a.resource_id = r.resource_id AND a.is_active IS TRUE))
      AND (r.effective_from IS NULL OR (p_starts_at AT TIME ZONE r.timezone)::date >= r.effective_from)
      AND (r.effective_until IS NULL OR (p_starts_at AT TIME ZONE r.timezone)::date <= r.effective_until)
      AND r.weekday = EXTRACT(DOW FROM (p_starts_at AT TIME ZONE r.timezone))::smallint
      AND r.start_local_time <= (p_starts_at AT TIME ZONE r.timezone)::time
      AND r.end_local_time >= (p_ends_at AT TIME ZONE r.timezone)::time
      AND (p_ends_at AT TIME ZONE r.timezone)::date = (p_starts_at AT TIME ZONE r.timezone)::date
  ) INTO v_has_schedule;

  SELECT EXISTS (
    SELECT 1 FROM public.service_availability_exceptions e
    WHERE e.service_id = p_service_id AND e.provider_id = v_service.provider_id
      AND e.is_active IS TRUE AND e.exception_type = 'extra_hours'
      AND e.person_id IS NULL AND e.resource_id IS NULL
      AND e.starts_at <= p_starts_at AND e.ends_at >= p_ends_at
  ) INTO v_extra_hours;

  IF EXISTS (
    SELECT 1 FROM public.service_availability_exceptions e
    WHERE e.service_id = p_service_id AND e.provider_id = v_service.provider_id
      AND e.is_active IS TRUE AND e.exception_type = 'closed'
      AND e.starts_at < p_ends_at AND p_starts_at < e.ends_at
      AND (e.person_id IS NULL OR EXISTS (SELECT 1 FROM public.provider_service_assignments a WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id AND a.person_id = e.person_id AND a.is_active IS TRUE))
      AND (e.resource_id IS NULL OR EXISTS (SELECT 1 FROM public.provider_service_assignments a WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id AND a.resource_id = e.resource_id AND a.is_active IS TRUE))
  ) THEN RETURN FALSE; END IF;

  IF NOT v_has_schedule AND NOT v_extra_hours THEN RETURN FALSE; END IF;

  SELECT COALESCE(MAX(e.capacity_override), v_service.capacity_per_slot, 1)
  INTO v_capacity
  FROM public.service_availability_exceptions e
  WHERE e.service_id = p_service_id AND e.provider_id = v_service.provider_id
    AND e.is_active IS TRUE AND e.exception_type = 'capacity_override'
    AND e.starts_at <= p_starts_at AND e.ends_at >= p_ends_at
    AND (e.person_id IS NULL OR EXISTS (SELECT 1 FROM public.provider_service_assignments a WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id AND a.person_id = e.person_id AND a.is_active IS TRUE))
    AND (e.resource_id IS NULL OR EXISTS (SELECT 1 FROM public.provider_service_assignments a WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id AND a.resource_id = e.resource_id AND a.is_active IS TRUE));

  SELECT COUNT(*)::integer INTO v_booked
  FROM public.provider_service_bookings b
  WHERE b.provider_id = v_service.provider_id
    AND b.service_id = p_service_id
    AND b.is_test_data IS FALSE
    AND b.status IN ('requested', 'confirmed', 'in_progress')
    AND b.id IS DISTINCT FROM p_exclude_booking_id
    AND (b.starts_at - make_interval(mins => v_service.buffer_before_minutes)) < p_ends_at
    AND (b.ends_at + make_interval(mins => v_service.buffer_after_minutes)) > p_starts_at;

  IF v_booked >= v_capacity THEN RETURN FALSE; END IF;

  IF EXISTS (
    SELECT 1 FROM public.provider_service_assignments a
    WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id
      AND a.resource_id IS NOT NULL AND a.is_active IS TRUE
  ) AND NOT EXISTS (
    SELECT 1
    FROM public.provider_service_assignments a
    JOIN public.store_service_resources resource
      ON resource.id = a.resource_id AND resource.provider_id = a.provider_id
    WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id
      AND a.resource_id IS NOT NULL AND a.is_active IS TRUE AND resource.is_active IS TRUE
      AND (
        SELECT COUNT(*) FROM public.provider_service_bookings b
        JOIN public.provider_service_assignments used
          ON used.service_id = b.service_id AND used.provider_id = b.provider_id
         AND used.resource_id = a.resource_id AND used.is_active IS TRUE
        WHERE b.provider_id = v_service.provider_id AND b.is_test_data IS FALSE
          AND b.status IN ('requested','confirmed','in_progress')
          AND b.id IS DISTINCT FROM p_exclude_booking_id
          AND (b.starts_at - make_interval(mins => v_service.buffer_before_minutes)) < p_ends_at
          AND (b.ends_at + make_interval(mins => v_service.buffer_after_minutes)) > p_starts_at
      ) < resource.capacity
  ) THEN RETURN FALSE; END IF;

  IF EXISTS (
    SELECT 1 FROM public.provider_service_assignments a
    WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id
      AND a.person_id IS NOT NULL AND a.is_active IS TRUE
  ) AND NOT EXISTS (
    SELECT 1
    FROM public.provider_service_assignments a
    JOIN public.store_service_people person
      ON person.id = a.person_id AND person.provider_id = a.provider_id
    WHERE a.service_id = p_service_id AND a.provider_id = v_service.provider_id
      AND a.person_id IS NOT NULL AND a.is_active IS TRUE AND person.is_active IS TRUE
      AND NOT EXISTS (
        SELECT 1
        FROM public.provider_service_bookings b
        JOIN public.provider_service_assignments used
          ON used.service_id = b.service_id AND used.provider_id = b.provider_id
         AND used.person_id = a.person_id AND used.is_active IS TRUE
        WHERE b.provider_id = v_service.provider_id AND b.is_test_data IS FALSE
          AND b.status IN ('requested','confirmed','in_progress')
          AND b.id IS DISTINCT FROM p_exclude_booking_id
          AND (b.starts_at - make_interval(mins => v_service.buffer_before_minutes)) < p_ends_at
          AND (b.ends_at + make_interval(mins => v_service.buffer_after_minutes)) > p_starts_at
      )
  ) THEN RETURN FALSE; END IF;

  RETURN TRUE;
END;
$function$;

CREATE OR REPLACE FUNCTION public.accept_service_request(
  p_request_id UUID,
  p_provider_id UUID,
  p_actor_user_id UUID,
  p_idempotency_key TEXT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_request public.service_requests%ROWTYPE;
  v_recipient public.service_request_recipients%ROWTYPE;
  v_service public.provider_services%ROWTYPE;
  v_price RECORD;
  v_amount BIGINT;
  v_commission_bps INTEGER;
  v_booking_id UUID;
  v_booking_number TEXT;
  v_customer RECORD;
BEGIN
  IF p_idempotency_key IS NULL OR length(p_idempotency_key) NOT BETWEEN 8 AND 120 THEN
    RAISE EXCEPTION 'A valid idempotency key is required.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_request FROM public.service_requests
  WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found.' USING ERRCODE = 'P0002'; END IF;

  IF v_request.request_status = 'accepted' THEN
    SELECT id INTO v_booking_id FROM public.provider_service_bookings WHERE request_id = p_request_id;
    IF v_request.accepted_provider_id = p_provider_id AND v_booking_id IS NOT NULL THEN
      RETURN v_booking_id;
    END IF;
    RAISE EXCEPTION 'This request has already been accepted.' USING ERRCODE = '40001';
  END IF;
  IF v_request.request_status NOT IN ('open', 'offered') OR v_request.expires_at <= NOW() THEN
    RAISE EXCEPTION 'This request is no longer available.' USING ERRCODE = '40001';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.provider_members m
    WHERE m.provider_id = p_provider_id AND m.auth_user_id = p_actor_user_id
      AND m.membership_status = 'active'
      AND m.member_role IN ('owner', 'admin', 'operations', 'worker')
  ) THEN
    RAISE EXCEPTION 'Active provider membership is required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_recipient FROM public.service_request_recipients
  WHERE request_id = p_request_id AND provider_id = p_provider_id
  FOR UPDATE;
  IF NOT FOUND OR v_recipient.recipient_status <> 'pending' THEN
    RAISE EXCEPTION 'This provider is not an eligible pending recipient.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_service FROM public.provider_services
  WHERE id = v_recipient.service_id AND provider_id = p_provider_id
    AND status = 'published'
  FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.providers p
    JOIN public.provider_profiles pp ON pp.provider_id = p.id
    WHERE p.id = p_provider_id AND p.status = 'approved'
      AND pp.profile_status = 'published'
  ) THEN
    RAISE EXCEPTION 'Provider or service is not currently eligible.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.service_taxonomy_categories c
    LEFT JOIN public.service_taxonomy_subcategories sc
      ON sc.category_slug = c.slug AND sc.slug = v_request.subcategory_slug
    WHERE c.slug = v_request.category_slug AND c.booking_request_enabled IS TRUE
      AND (v_request.subcategory_slug IS NULL OR sc.booking_request_enabled IS TRUE)
      AND v_service.service_category_slug = c.slug
      AND (v_request.subcategory_slug IS NULL OR v_service.service_subcategory_slug = v_request.subcategory_slug)
  ) THEN
    RAISE EXCEPTION 'Service taxonomy no longer permits booking requests.' USING ERRCODE = '42501';
  END IF;

  PERFORM resource.id
  FROM public.store_service_resources resource
  JOIN public.provider_service_assignments a
    ON a.resource_id = resource.id AND a.provider_id = resource.provider_id
  WHERE a.service_id = v_service.id AND a.provider_id = p_provider_id
    AND a.is_active IS TRUE AND resource.is_active IS TRUE
  ORDER BY resource.id
  FOR UPDATE OF resource;

  PERFORM person.id
  FROM public.store_service_people person
  JOIN public.provider_service_assignments a
    ON a.person_id = person.id AND a.provider_id = person.provider_id
  WHERE a.service_id = v_service.id AND a.provider_id = p_provider_id
    AND a.is_active IS TRUE AND person.is_active IS TRUE
  ORDER BY person.id
  FOR UPDATE OF person;

  IF NOT public.provider_service_slot_is_available(
    v_service.id, v_request.requested_starts_at, v_request.requested_ends_at
  ) THEN
    RAISE EXCEPTION 'The requested service slot is no longer available.' USING ERRCODE = '40001';
  END IF;

  SELECT price_type, amount_minor INTO v_price
  FROM public.provider_service_prices
  WHERE service_id = v_service.id AND provider_id = p_provider_id
    AND is_active IS TRUE AND is_primary IS TRUE
    AND valid_from <= NOW() AND (valid_until IS NULL OR valid_until > NOW())
  ORDER BY valid_from DESC LIMIT 1;

  IF v_price.price_type IN ('fixed', 'free') THEN
    v_amount := v_price.amount_minor;
  ELSE
    SELECT amount_minor INTO v_amount
    FROM public.service_request_offers
    WHERE request_id = p_request_id AND recipient_id = v_recipient.id
      AND provider_id = p_provider_id AND offer_status = 'accepted'
    ORDER BY offer_round DESC, created_at DESC LIMIT 1;
  END IF;
  IF v_amount IS NULL THEN
    RAISE EXCEPTION 'A mutually accepted service price is required.' USING ERRCODE = '23514';
  END IF;

  SELECT commission_basis_points INTO v_commission_bps
  FROM public.provider_commission_policies
  WHERE is_active IS TRUE AND effective_from <= NOW()
    AND (effective_until IS NULL OR effective_until > NOW())
  ORDER BY effective_from DESC LIMIT 1;
  IF v_commission_bps IS NULL THEN
    RAISE EXCEPTION 'Provider commission policy is not configured.' USING ERRCODE = '55000';
  END IF;

  SELECT d.contact_name, d.contact_email, d.contact_phone,
         d.exact_address_line_1, d.exact_address_line_2,
         d.disclosure_consent
  INTO v_customer
  FROM public.service_request_private_details d
  WHERE d.request_id = p_request_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Private customer details are unavailable.' USING ERRCODE = '23514'; END IF;

  v_booking_id := gen_random_uuid();
  v_booking_number := 'SV-' || to_char(NOW() AT TIME ZONE 'UTC', 'YYYYMMDD') || '-' ||
                      upper(substr(replace(v_booking_id::text, '-', ''), 1, 8));

  INSERT INTO public.provider_service_bookings (
    id, booking_number, store_id, provider_id, service_id, request_id,
    customer_account_id, customer_name, customer_email, customer_phone,
    starts_at, ends_at, timezone, status, amount_minor, accepted_price_minor,
    currency_code, customer_note, accepted_terms_snapshot,
    commission_basis_points_snapshot, is_test_data, test_batch_id,
    idempotency_key, created_at, updated_at
  )
  VALUES (
    v_booking_id, v_booking_number, v_service.store_id, p_provider_id, v_service.id, p_request_id,
    v_request.customer_account_id,
    CASE WHEN v_customer.disclosure_consent IS TRUE THEN v_customer.contact_name ELSE 'Customer' END,
    CASE WHEN v_customer.disclosure_consent IS TRUE THEN v_customer.contact_email ELSE NULL END,
    CASE WHEN v_customer.disclosure_consent IS TRUE THEN v_customer.contact_phone ELSE NULL END,
    v_request.requested_starts_at, v_request.requested_ends_at, v_request.timezone,
    'confirmed', v_amount, v_amount, 'ZAR', v_request.public_notes,
    jsonb_build_object(
      'service_id', v_service.id,
      'service_name', v_service.name,
      'category_slug', v_request.category_slug,
      'subcategory_slug', v_request.subcategory_slug,
      'delivery_mode', v_request.delivery_mode,
      'starts_at', v_request.requested_starts_at,
      'ends_at', v_request.requested_ends_at,
      'timezone', v_request.timezone,
      'payment_collection', 'direct_provider_payment'
    ),
    v_commission_bps, FALSE, NULL, p_idempotency_key, NOW(), NOW()
  );

  UPDATE public.service_requests
  SET request_status = 'accepted', accepted_provider_id = p_provider_id,
      accepted_recipient_id = v_recipient.id, accepted_at = NOW(),
      booking_id = v_booking_id, updated_at = NOW()
  WHERE id = p_request_id;

  UPDATE public.service_request_recipients
  SET recipient_status = CASE WHEN id = v_recipient.id THEN 'accepted' ELSE 'taken' END,
      responded_at = NOW()
  WHERE request_id = p_request_id AND recipient_status = 'pending';

  UPDATE public.service_waitlist_entries
  SET waitlist_status = 'withdrawn', updated_at = NOW()
  WHERE request_id = p_request_id AND waitlist_status IN ('waiting','offered');

  UPDATE public.service_request_offers
  SET offer_status = 'superseded', responded_at = NOW()
  WHERE request_id = p_request_id AND offer_status = 'proposed';

  IF v_customer.disclosure_consent IS TRUE THEN
    UPDATE public.service_request_private_details
    SET released_to_provider_id = p_provider_id, released_at = NOW()
    WHERE request_id = p_request_id;
  END IF;

  INSERT INTO public.service_request_events (
    request_id, actor_type, actor_user_id, provider_id, event_type, event_payload, idempotency_key
  ) VALUES (
    p_request_id, 'provider', p_actor_user_id, p_provider_id, 'request.accepted',
    jsonb_build_object('recipient_id', v_recipient.id, 'booking_id', v_booking_id), p_idempotency_key
  );
  INSERT INTO public.provider_service_booking_events (
    booking_id, provider_id, actor_type, actor_user_id, event_type,
    previous_status, next_status, event_payload, idempotency_key
  ) VALUES (
    v_booking_id, p_provider_id, 'provider', p_actor_user_id, 'booking.created_from_request',
    NULL, 'confirmed', jsonb_build_object('request_id', p_request_id), p_idempotency_key
  );

  RETURN v_booking_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.accept_service_request_offer(
  p_request_id UUID,
  p_offer_id UUID,
  p_customer_user_id UUID,
  p_idempotency_key TEXT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_request public.service_requests%ROWTYPE;
  v_offer public.service_request_offers%ROWTYPE;
  v_provider_user_id UUID;
  v_booking_id UUID;
BEGIN
  IF p_idempotency_key IS NULL OR length(p_idempotency_key) NOT BETWEEN 8 AND 120 THEN
    RAISE EXCEPTION 'A valid idempotency key is required.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_request FROM public.service_requests
  WHERE id = p_request_id AND requester_auth_user_id = p_customer_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer does not own this request.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_offer FROM public.service_request_offers
  WHERE id = p_offer_id AND request_id = p_request_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Offer is not available for acceptance.' USING ERRCODE = '40001';
  END IF;
  IF v_request.request_status = 'accepted' AND v_request.accepted_provider_id = v_offer.provider_id THEN
    SELECT id INTO v_booking_id FROM public.provider_service_bookings WHERE request_id = p_request_id;
    IF v_booking_id IS NOT NULL THEN RETURN v_booking_id; END IF;
  END IF;
  IF v_offer.offer_status <> 'proposed' THEN
    RAISE EXCEPTION 'Offer is not available for acceptance.' USING ERRCODE = '40001';
  END IF;
  IF v_offer.created_by_type <> 'provider' THEN
    RAISE EXCEPTION 'Only a provider proposal can be accepted by the customer.' USING ERRCODE = '23514';
  END IF;
  UPDATE public.service_request_offers SET offer_status = 'accepted', responded_at = NOW()
  WHERE id = p_offer_id;
  INSERT INTO public.service_request_events
    (request_id, actor_type, actor_user_id, provider_id, event_type, event_payload, idempotency_key)
  VALUES (p_request_id, 'customer', p_customer_user_id, v_offer.provider_id,
    'offer.accepted', jsonb_build_object('offer_id', p_offer_id), p_idempotency_key);
  SELECT auth_user_id INTO v_provider_user_id
  FROM public.provider_members
  WHERE provider_id = v_offer.provider_id AND membership_status = 'active'
    AND member_role IN ('owner', 'admin', 'operations', 'worker')
  ORDER BY CASE member_role WHEN 'owner' THEN 1 WHEN 'admin' THEN 2 ELSE 3 END
  LIMIT 1;
  IF v_provider_user_id IS NULL THEN
    RAISE EXCEPTION 'Provider has no active booking-capable member.' USING ERRCODE = '42501';
  END IF;
  RETURN public.accept_service_request(
    p_request_id, v_offer.provider_id, v_provider_user_id, p_idempotency_key
  );
END;
$function$;

ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_taxonomy_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_guest_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_private_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_booking_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_waitlist_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_negotiation_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.providers, public.provider_profiles, public.provider_members,
  public.provider_categories, public.provider_service_taxonomy_categories, public.service_request_policies, public.provider_commission_policies,
  public.service_guest_leads, public.service_requests, public.service_request_private_details,
  public.service_request_recipients, public.service_request_offers, public.service_request_events,
  public.provider_service_booking_events, public.service_waitlist_entries,
  public.provider_service_negotiation_settings
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.provider_service_slot_is_available(UUID, TIMESTAMPTZ, TIMESTAMPTZ, UUID)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accept_service_request(UUID, UUID, UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accept_service_request_offer(UUID, UUID, UUID, TEXT)
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.providers IS
  'Canonical service provider identity for individuals and businesses; legacy_store_id is a temporary migration bridge.';
COMMENT ON TABLE public.provider_service_taxonomy_categories IS
  'Canonical provider service-category participation and governance; separate from the legacy storefront category bridge.';
COMMENT ON TABLE public.provider_members IS
  'Authenticated provider team membership. Delivery people and resources are not dashboard members.';
COMMENT ON TABLE public.service_requests IS
  'Client service requests broadcast to eligible providers. Exact contact and address are held separately.';
COMMENT ON TABLE public.service_request_private_details IS
  'Restricted customer contact, exact address and private budget ceiling; disclose only to accepted provider with consent.';
COMMENT ON TABLE public.service_request_events IS
  'Append-only service request audit history. Payloads must not contain private contact, exact address or private budgets.';
COMMENT ON TABLE public.provider_service_booking_events IS
  'Append-only provider booking lifecycle audit history.';
COMMENT ON TABLE public.provider_service_negotiation_settings IS
  'Restricted provider negotiation bounds. Minimum offers are never included in customer or public projections.';
COMMENT ON TABLE public.provider_commission_policies IS
  'Effective-dated provider commission policy. No rate is seeded; booking/request actions stay gated until configured.';

COMMIT;
