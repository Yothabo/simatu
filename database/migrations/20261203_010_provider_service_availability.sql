BEGIN;

CREATE TABLE public.service_availability_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL,
  service_id UUID NOT NULL,
  person_id UUID,
  resource_id UUID,
  weekday SMALLINT NOT NULL,
  start_local_time TIME NOT NULL,
  end_local_time TIME NOT NULL,
  timezone TEXT NOT NULL,
  effective_from DATE,
  effective_until DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT service_availability_rules_service_store_fkey
    FOREIGN KEY (service_id, store_id)
    REFERENCES public.provider_services(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT service_availability_rules_person_store_fkey
    FOREIGN KEY (person_id, store_id)
    REFERENCES public.store_service_people(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT service_availability_rules_resource_store_fkey
    FOREIGN KEY (resource_id, store_id)
    REFERENCES public.store_service_resources(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT service_availability_rules_weekday_valid CHECK (weekday BETWEEN 0 AND 6),
  CONSTRAINT service_availability_rules_time_valid CHECK (end_local_time > start_local_time),
  CONSTRAINT service_availability_rules_scope_valid CHECK (person_id IS NULL OR resource_id IS NULL),
  CONSTRAINT service_availability_rules_dates_valid CHECK (
    effective_until IS NULL OR effective_from IS NULL OR effective_until >= effective_from
  ),
  CONSTRAINT service_availability_rules_timezone_valid CHECK (length(timezone) BETWEEN 1 AND 100)
);
CREATE INDEX service_availability_rules_service_idx
  ON public.service_availability_rules (service_id, weekday, is_active);
CREATE INDEX service_availability_rules_person_idx
  ON public.service_availability_rules (person_id, weekday, is_active)
  WHERE person_id IS NOT NULL;
CREATE INDEX service_availability_rules_resource_idx
  ON public.service_availability_rules (resource_id, weekday, is_active)
  WHERE resource_id IS NOT NULL;

CREATE TABLE public.service_availability_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL,
  service_id UUID NOT NULL,
  person_id UUID,
  resource_id UUID,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  exception_type TEXT NOT NULL,
  capacity_override INTEGER,
  private_reason TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT service_availability_exceptions_service_store_fkey
    FOREIGN KEY (service_id, store_id)
    REFERENCES public.provider_services(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT service_availability_exceptions_person_store_fkey
    FOREIGN KEY (person_id, store_id)
    REFERENCES public.store_service_people(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT service_availability_exceptions_resource_store_fkey
    FOREIGN KEY (resource_id, store_id)
    REFERENCES public.store_service_resources(id, store_id) ON DELETE RESTRICT,
  CONSTRAINT service_availability_exceptions_scope_valid CHECK (person_id IS NULL OR resource_id IS NULL),
  CONSTRAINT service_availability_exceptions_range_valid CHECK (ends_at > starts_at),
  CONSTRAINT service_availability_exceptions_type_valid CHECK (
    exception_type IN ('closed', 'extra_hours', 'capacity_override')
  ),
  CONSTRAINT service_availability_exceptions_capacity_valid CHECK (
    (exception_type = 'capacity_override' AND capacity_override BETWEEN 1 AND 10000)
    OR (exception_type <> 'capacity_override' AND capacity_override IS NULL)
  ),
  CONSTRAINT service_availability_exceptions_reason_valid CHECK (
    private_reason IS NULL OR length(private_reason) <= 1000
  )
);
CREATE INDEX service_availability_exceptions_service_range_idx
  ON public.service_availability_exceptions (service_id, starts_at, ends_at)
  WHERE is_active IS TRUE;
CREATE INDEX service_availability_exceptions_person_range_idx
  ON public.service_availability_exceptions (person_id, starts_at, ends_at)
  WHERE is_active IS TRUE AND person_id IS NOT NULL;
CREATE INDEX service_availability_exceptions_resource_range_idx
  ON public.service_availability_exceptions (resource_id, starts_at, ends_at)
  WHERE is_active IS TRUE AND resource_id IS NOT NULL;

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
  WHERE id = NEW.service_id AND store_id = NEW.store_id
  FOR UPDATE;

  IF NEW.is_active IS TRUE AND v_service_status NOT IN ('draft', 'pending_review', 'published') THEN
    RAISE EXCEPTION 'Availability can only be activated for an eligible service.'
      USING ERRCODE = '23514';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.timezone
      AND (position('/' IN name) > 0 OR name = 'UTC')
  ) INTO v_timezone_valid;

  IF NOT v_timezone_valid THEN
    RAISE EXCEPTION 'A valid IANA timezone is required.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.is_active IS TRUE AND NEW.person_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_assignments
    WHERE service_id = NEW.service_id AND store_id = NEW.store_id
      AND person_id = NEW.person_id AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Availability person must be actively assigned to this service.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.is_active IS TRUE AND NEW.resource_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_assignments
    WHERE service_id = NEW.service_id AND store_id = NEW.store_id
      AND resource_id = NEW.resource_id AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Availability resource must be actively assigned to this service.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.is_active IS TRUE THEN
    IF EXISTS (
      SELECT 1 FROM public.service_availability_rules r
      WHERE r.service_id = NEW.service_id AND r.store_id = NEW.store_id
        AND r.weekday = NEW.weekday AND r.is_active IS TRUE
        AND r.id <> NEW.id
        AND r.person_id IS NOT DISTINCT FROM NEW.person_id
        AND r.resource_id IS NOT DISTINCT FROM NEW.resource_id
        AND (r.effective_until IS NULL OR NEW.effective_from IS NULL OR r.effective_until >= NEW.effective_from)
        AND (NEW.effective_until IS NULL OR r.effective_from IS NULL OR NEW.effective_until >= r.effective_from)
        AND r.start_local_time < NEW.end_local_time
        AND NEW.start_local_time < r.end_local_time
    ) THEN
      RAISE EXCEPTION 'Availability rules cannot overlap for the same service and delivery scope.'
        USING ERRCODE = '23505';
    END IF;
  ELSE
    IF EXISTS (
      SELECT 1 FROM public.service_availability_exceptions e
      WHERE e.service_id = NEW.service_id AND e.store_id = NEW.store_id
        AND e.is_active IS TRUE AND e.id <> NEW.id
        AND e.person_id IS NOT DISTINCT FROM NEW.person_id
        AND e.resource_id IS NOT DISTINCT FROM NEW.resource_id
        AND e.starts_at < NEW.ends_at AND NEW.starts_at < e.ends_at
    ) THEN
      RAISE EXCEPTION 'Availability exceptions cannot overlap for the same service and delivery scope.'
        USING ERRCODE = '23505';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_enforce_provider_availability_rules
BEFORE INSERT OR UPDATE ON public.service_availability_rules
FOR EACH ROW EXECUTE FUNCTION public.enforce_provider_availability_scope();

-- Exceptions use the service's provider timezone only when converted by the
-- server; their stored instants are absolute timestamptz values.
CREATE OR REPLACE FUNCTION public.enforce_provider_exception_scope()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
  v_service_status TEXT;
BEGIN
  SELECT status INTO v_service_status
  FROM public.provider_services
  WHERE id = NEW.service_id AND store_id = NEW.store_id
  FOR UPDATE;

  IF NEW.is_active IS TRUE AND v_service_status NOT IN ('draft', 'pending_review', 'published') THEN
    RAISE EXCEPTION 'Availability exceptions can only be activated for an eligible service.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.is_active IS TRUE AND NEW.person_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_assignments
    WHERE service_id = NEW.service_id AND store_id = NEW.store_id
      AND person_id = NEW.person_id AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Availability exception person must be actively assigned to this service.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.is_active IS TRUE AND NEW.resource_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_assignments
    WHERE service_id = NEW.service_id AND store_id = NEW.store_id
      AND resource_id = NEW.resource_id AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Availability exception resource must be actively assigned to this service.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.is_active IS TRUE AND EXISTS (
    SELECT 1 FROM public.service_availability_exceptions e
    WHERE e.service_id = NEW.service_id AND e.store_id = NEW.store_id
      AND e.is_active IS TRUE AND e.id <> NEW.id
      AND e.person_id IS NOT DISTINCT FROM NEW.person_id
      AND e.resource_id IS NOT DISTINCT FROM NEW.resource_id
      AND e.starts_at < NEW.ends_at AND NEW.starts_at < e.ends_at
  ) THEN
    RAISE EXCEPTION 'Availability exceptions cannot overlap for the same service and delivery scope.'
      USING ERRCODE = '23505';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_enforce_provider_availability_exceptions
  ON public.service_availability_exceptions;
CREATE TRIGGER trg_enforce_provider_availability_exceptions
BEFORE INSERT OR UPDATE ON public.service_availability_exceptions
FOR EACH ROW EXECUTE FUNCTION public.enforce_provider_exception_scope();

ALTER TABLE public.service_availability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_availability_exceptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.service_availability_rules FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.service_availability_exceptions FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.service_availability_rules IS
  'Provider-local weekly availability in validated IANA timezones; overnight windows are represented as separate rules.';
COMMENT ON TABLE public.service_availability_exceptions IS
  'Provider service availability exceptions stored as absolute instants; private reasons are never part of public discovery.';

COMMIT;
