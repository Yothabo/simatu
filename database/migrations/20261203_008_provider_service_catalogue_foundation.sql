BEGIN;

-- Provider-owned service definitions are separate from Simatu-owned products.
CREATE TABLE public.provider_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  marketplace_category_id UUID NOT NULL
    REFERENCES public.marketplace_categories(id) ON DELETE RESTRICT,
  marketplace_subcategory_id UUID,
  delivery_model TEXT NOT NULL,
  delivery_mode TEXT NOT NULL,
  duration_minutes INTEGER,
  buffer_before_minutes INTEGER NOT NULL DEFAULT 0,
  buffer_after_minutes INTEGER NOT NULL DEFAULT 0,
  requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
  lead_time_minutes INTEGER NOT NULL DEFAULT 0,
  booking_window_days INTEGER,
  capacity_per_slot INTEGER,
  minimum_participants INTEGER,
  maximum_participants INTEGER,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT provider_services_name_valid
    CHECK (length(trim(name)) BETWEEN 2 AND 160),
  CONSTRAINT provider_services_slug_valid
    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT provider_services_description_valid
    CHECK (description IS NULL OR length(description) <= 10000),
  CONSTRAINT provider_services_subcategory_category_fkey
    FOREIGN KEY (marketplace_subcategory_id, marketplace_category_id)
    REFERENCES public.marketplace_subcategories(id, marketplace_category_id)
    ON DELETE RESTRICT,
  CONSTRAINT provider_services_id_store_unique
    UNIQUE (id, store_id),
  CONSTRAINT provider_services_store_slug_unique
    UNIQUE (store_id, slug),
  CONSTRAINT provider_services_delivery_model_valid
    CHECK (delivery_model IN ('appointment', 'on_demand', 'consultation', 'project', 'recurring', 'experience')),
  CONSTRAINT provider_services_delivery_mode_valid
    CHECK (delivery_mode IN ('at_provider', 'at_customer', 'remote', 'venue', 'hybrid')),
  CONSTRAINT provider_services_duration_valid
    CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 10080),
  CONSTRAINT provider_services_buffers_valid
    CHECK (buffer_before_minutes BETWEEN 0 AND 1440 AND buffer_after_minutes BETWEEN 0 AND 1440),
  CONSTRAINT provider_services_lead_time_valid
    CHECK (lead_time_minutes BETWEEN 0 AND 525600),
  CONSTRAINT provider_services_booking_window_valid
    CHECK (booking_window_days IS NULL OR booking_window_days BETWEEN 1 AND 730),
  CONSTRAINT provider_services_capacity_valid
    CHECK (capacity_per_slot IS NULL OR capacity_per_slot BETWEEN 1 AND 10000),
  CONSTRAINT provider_services_participants_valid
    CHECK (
      (minimum_participants IS NULL OR minimum_participants >= 1)
      AND (maximum_participants IS NULL OR maximum_participants >= 1)
      AND (
        minimum_participants IS NULL OR maximum_participants IS NULL
        OR maximum_participants >= minimum_participants
      )
    ),
  CONSTRAINT provider_services_status_valid
    CHECK (status IN ('draft', 'pending_review', 'published', 'suspended', 'retired'))
);

CREATE INDEX provider_services_store_status_idx
  ON public.provider_services (store_id, status, updated_at DESC);
CREATE INDEX provider_services_category_status_idx
  ON public.provider_services (marketplace_category_id, status, store_id);
CREATE INDEX provider_services_subcategory_idx
  ON public.provider_services (marketplace_subcategory_id)
  WHERE marketplace_subcategory_id IS NOT NULL;

CREATE TABLE public.provider_service_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL,
  price_type TEXT NOT NULL,
  amount_minor BIGINT,
  minimum_amount_minor BIGINT,
  maximum_amount_minor BIGINT,
  currency_code CHAR(3) NOT NULL,
  billing_unit TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT provider_service_prices_service_fkey
    FOREIGN KEY (service_id) REFERENCES public.provider_services(id) ON DELETE RESTRICT,
  CONSTRAINT provider_service_prices_type_valid
    CHECK (price_type IN ('fixed', 'starting_at', 'hourly', 'per_person', 'package', 'recurring', 'quote_required', 'free')),
  CONSTRAINT provider_service_prices_amount_valid
    CHECK (
      (price_type = 'quote_required' AND amount_minor IS NULL AND minimum_amount_minor IS NULL AND maximum_amount_minor IS NULL)
      OR (price_type = 'free' AND amount_minor IS NOT NULL AND amount_minor = 0 AND minimum_amount_minor IS NULL AND maximum_amount_minor IS NULL)
      OR (
        price_type NOT IN ('quote_required', 'free')
        AND amount_minor IS NOT NULL AND amount_minor >= 0
        AND (minimum_amount_minor IS NULL OR minimum_amount_minor >= 0)
        AND (maximum_amount_minor IS NULL OR maximum_amount_minor >= 0)
        AND (minimum_amount_minor IS NULL OR maximum_amount_minor IS NULL OR maximum_amount_minor >= minimum_amount_minor)
      )
    ),
  CONSTRAINT provider_service_prices_currency_valid
    CHECK (currency_code ~ '^[A-Z]{3}$'),
  CONSTRAINT provider_service_prices_billing_unit_valid
    CHECK (billing_unit IS NULL OR billing_unit IN ('session', 'hour', 'person', 'visit', 'project', 'month', 'package')),
  CONSTRAINT provider_service_prices_validity_valid
    CHECK (valid_until IS NULL OR valid_until > valid_from)
);

CREATE INDEX provider_service_prices_service_active_idx
  ON public.provider_service_prices (service_id, is_active, valid_from DESC);
CREATE UNIQUE INDEX provider_service_prices_one_primary_active_idx
  ON public.provider_service_prices (service_id)
  WHERE is_primary IS TRUE AND is_active IS TRUE;

CREATE TABLE public.provider_service_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL
    REFERENCES public.provider_services(id) ON DELETE RESTRICT,
  media_url TEXT NOT NULL,
  alt_text TEXT NOT NULL,
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT provider_service_media_url_valid
    CHECK (length(media_url) <= 2048 AND media_url ~ '^https://'),
  CONSTRAINT provider_service_media_alt_valid
    CHECK (length(trim(alt_text)) BETWEEN 1 AND 250),
  CONSTRAINT provider_service_media_caption_valid
    CHECK (caption IS NULL OR length(caption) <= 500),
  CONSTRAINT provider_service_media_sort_valid
    CHECK (sort_order BETWEEN 0 AND 1000),
  CONSTRAINT provider_service_media_service_order_unique
    UNIQUE (service_id, sort_order)
);

CREATE INDEX provider_service_media_service_idx
  ON public.provider_service_media (service_id, sort_order);

-- Tenant ownership, approved category participation and publication gates are
-- enforced by PostgreSQL, not by client-supplied store/category identifiers.
CREATE OR REPLACE FUNCTION public.enforce_provider_service_eligibility()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
  v_store_active BOOLEAN;
  v_profile_status TEXT;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.store_id IS DISTINCT FROM OLD.store_id THEN
    RAISE EXCEPTION 'Provider service ownership is immutable.'
      USING ERRCODE = '23514';
  END IF;

  SELECT is_active INTO v_store_active
  FROM public.stores
  WHERE id = NEW.store_id;

  IF v_store_active IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'An active provider storefront is required.'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.store_marketplace_categories smc
    JOIN public.marketplace_categories mc
      ON mc.id = smc.marketplace_category_id
    WHERE smc.store_id = NEW.store_id
      AND smc.marketplace_category_id = NEW.marketplace_category_id
      AND smc.participation_status = 'approved'
      AND mc.is_active IS TRUE
      AND mc.publication_status = 'published'
      AND mc.audience_policy = 'general'
  ) THEN
    RAISE EXCEPTION 'Provider category participation must be approved before a service can use this category.'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.marketplace_subcategory_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.marketplace_subcategories msc
    WHERE msc.id = NEW.marketplace_subcategory_id
      AND msc.marketplace_category_id = NEW.marketplace_category_id
      AND msc.is_active IS TRUE
      AND msc.publication_status = 'published'
  ) THEN
    RAISE EXCEPTION 'The selected provider service subcategory is unavailable.'
      USING ERRCODE = '23503';
  END IF;

  IF NEW.status IN ('pending_review', 'published') THEN
    SELECT profile_status INTO v_profile_status
    FROM public.store_provider_profiles
    WHERE store_id = NEW.store_id;

    IF v_profile_status IS DISTINCT FROM 'published' THEN
      RAISE EXCEPTION 'The provider profile must be published before a service can be submitted or published.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.status = 'published' AND NOT EXISTS (
    SELECT 1 FROM public.provider_service_prices
    WHERE service_id = NEW.id AND is_active IS TRUE
      AND (valid_until IS NULL OR valid_until > NOW())
      AND valid_from <= NOW()
  ) THEN
    RAISE EXCEPTION 'A service requires an active price before publication.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_enforce_provider_service_eligibility
BEFORE INSERT OR UPDATE ON public.provider_services
FOR EACH ROW
EXECUTE FUNCTION public.enforce_provider_service_eligibility();

ALTER TABLE public.provider_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_media ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.provider_services
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.provider_service_prices
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.provider_service_media
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.provider_services IS
  'Provider-owned service definitions. Never use this table for physical products or product orders.';
COMMENT ON TABLE public.provider_service_prices IS
  'Provider service catalogue pricing in integer minor currency units; accepted quote/booking snapshots are separate.';
COMMENT ON TABLE public.provider_service_media IS
  'Provider service media references; deleting a reference does not delete an underlying shared asset.';

COMMIT;
