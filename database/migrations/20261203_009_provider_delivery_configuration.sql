BEGIN;

-- Provider operating locations. Public discovery must explicitly select only
-- public_address rows; private addresses remain available to trusted workflows.
CREATE TABLE public.store_service_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  location_type TEXT NOT NULL DEFAULT 'business',
  address_line_1 TEXT,
  address_line_2 TEXT,
  locality TEXT NOT NULL,
  administrative_area TEXT,
  postal_code TEXT,
  country_code CHAR(2) NOT NULL,
  public_address BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT store_service_locations_id_store_unique UNIQUE (id, store_id),
  CONSTRAINT store_service_locations_name_valid CHECK (length(trim(name)) BETWEEN 1 AND 120),
  CONSTRAINT store_service_locations_type_valid CHECK (location_type IN ('business', 'venue', 'service_base', 'remote_contact')),
  CONSTRAINT store_service_locations_locality_valid CHECK (length(trim(locality)) BETWEEN 1 AND 120),
  CONSTRAINT store_service_locations_country_valid CHECK (country_code ~ '^[A-Z]{2}$'),
  CONSTRAINT store_service_locations_address_valid CHECK (
    (location_type = 'remote_contact' AND address_line_1 IS NULL AND address_line_2 IS NULL)
    OR location_type <> 'remote_contact'
  )
);
CREATE INDEX store_service_locations_store_active_idx
  ON public.store_service_locations (store_id, is_active, name);

-- A service can cover a specific provider location or a searchable geographic
-- area. Radius/coordinate matching is intentionally deferred.
CREATE TABLE public.provider_service_coverage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL,
  service_id UUID NOT NULL,
  location_id UUID,
  coverage_type TEXT NOT NULL,
  country_code CHAR(2),
  administrative_area TEXT,
  locality TEXT,
  postal_code TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT provider_service_coverage_service_store_fkey
    FOREIGN KEY (service_id, store_id)
    REFERENCES public.provider_services(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT provider_service_coverage_location_store_fkey
    FOREIGN KEY (location_id, store_id)
    REFERENCES public.store_service_locations(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT provider_service_coverage_type_valid
    CHECK (coverage_type IN ('location', 'country', 'administrative_area', 'locality', 'postal_code')),
  CONSTRAINT provider_service_coverage_country_valid
    CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
  CONSTRAINT provider_service_coverage_shape_valid CHECK (
    (coverage_type = 'location' AND location_id IS NOT NULL AND country_code IS NULL AND administrative_area IS NULL AND locality IS NULL AND postal_code IS NULL)
    OR (coverage_type = 'country' AND location_id IS NULL AND country_code IS NOT NULL AND administrative_area IS NULL AND locality IS NULL AND postal_code IS NULL)
    OR (coverage_type = 'administrative_area' AND location_id IS NULL AND country_code IS NOT NULL AND administrative_area IS NOT NULL AND locality IS NULL AND postal_code IS NULL)
    OR (coverage_type = 'locality' AND location_id IS NULL AND country_code IS NOT NULL AND locality IS NOT NULL AND postal_code IS NULL)
    OR (coverage_type = 'postal_code' AND location_id IS NULL AND country_code IS NOT NULL AND postal_code IS NOT NULL)
  )
);
CREATE INDEX provider_service_coverage_lookup_idx
  ON public.provider_service_coverage (coverage_type, country_code, administrative_area, locality, postal_code)
  WHERE is_active IS TRUE;
CREATE INDEX provider_service_coverage_service_idx
  ON public.provider_service_coverage (service_id, is_active);

-- Deliverers are provider-owned operational records, not dashboard accounts.
CREATE TABLE public.store_service_people (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  display_name TEXT NOT NULL,
  public_bio TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT store_service_people_id_store_unique UNIQUE (id, store_id),
  CONSTRAINT store_service_people_name_valid CHECK (length(trim(display_name)) BETWEEN 1 AND 120),
  CONSTRAINT store_service_people_bio_valid CHECK (public_bio IS NULL OR length(public_bio) <= 1000)
);
CREATE INDEX store_service_people_store_active_idx
  ON public.store_service_people (store_id, is_active, display_name);

-- Resources model capacity-bearing assets such as rooms, chairs, vehicles or
-- equipment. They do not imply staff login or platform-wide resource sharing.
CREATE TABLE public.store_service_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  resource_type TEXT NOT NULL,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT store_service_resources_id_store_unique UNIQUE (id, store_id),
  CONSTRAINT store_service_resources_type_valid CHECK (resource_type IN ('room', 'chair', 'vehicle', 'equipment', 'venue', 'other')),
  CONSTRAINT store_service_resources_name_valid CHECK (length(trim(name)) BETWEEN 1 AND 120),
  CONSTRAINT store_service_resources_capacity_valid CHECK (capacity BETWEEN 1 AND 10000)
);
CREATE INDEX store_service_resources_store_active_idx
  ON public.store_service_resources (store_id, is_active, resource_type, name);

-- Each assignment is explicitly tied to one provider tenant through composite
-- foreign keys. A service may be assigned a person, a resource, or both.
CREATE TABLE public.provider_service_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL,
  service_id UUID NOT NULL,
  person_id UUID,
  resource_id UUID,
  assignment_role TEXT NOT NULL DEFAULT 'delivery',
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT provider_service_assignments_service_store_fkey
    FOREIGN KEY (service_id, store_id)
    REFERENCES public.provider_services(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT provider_service_assignments_person_store_fkey
    FOREIGN KEY (person_id, store_id)
    REFERENCES public.store_service_people(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT provider_service_assignments_resource_store_fkey
    FOREIGN KEY (resource_id, store_id)
    REFERENCES public.store_service_resources(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT provider_service_assignments_target_valid
    CHECK (person_id IS NOT NULL OR resource_id IS NOT NULL),
  CONSTRAINT provider_service_assignments_role_valid
    CHECK (assignment_role IN ('delivery', 'lead', 'support', 'capacity')),
  CONSTRAINT provider_service_assignments_dates_valid
    CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);
CREATE INDEX provider_service_assignments_service_idx
  ON public.provider_service_assignments (service_id, is_active, assignment_role);
CREATE UNIQUE INDEX provider_service_assignments_person_unique
  ON public.provider_service_assignments (service_id, person_id, assignment_role)
  WHERE person_id IS NOT NULL AND is_active IS TRUE AND starts_at IS NULL;
CREATE UNIQUE INDEX provider_service_assignments_resource_unique
  ON public.provider_service_assignments (service_id, resource_id, assignment_role)
  WHERE resource_id IS NOT NULL AND is_active IS TRUE AND starts_at IS NULL;

ALTER TABLE public.store_service_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_coverage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_service_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_service_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_assignments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.store_service_locations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.provider_service_coverage FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.store_service_people FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.store_service_resources FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.provider_service_assignments FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.store_service_locations IS
  'Provider operating locations. Public address disclosure is opt-in and must be explicit in public projections.';
COMMENT ON TABLE public.provider_service_coverage IS
  'Searchable provider service coverage without requiring public disclosure of private operating addresses.';
COMMENT ON TABLE public.store_service_people IS
  'Provider service deliverers; these records do not grant dashboard or authentication access.';
COMMENT ON TABLE public.store_service_resources IS
  'Provider-owned capacity resources; resources are never shared across provider tenants.';
COMMENT ON TABLE public.provider_service_assignments IS
  'Tenant-consistent service-to-person/resource assignments enforced by composite foreign keys.';

COMMIT;
