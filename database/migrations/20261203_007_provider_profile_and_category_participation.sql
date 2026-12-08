BEGIN;

-- Provider storefront identity remains public.stores. This one-to-one extension
-- holds customer-facing profile content and its moderation lifecycle.
CREATE TABLE public.store_provider_profiles (
  store_id UUID PRIMARY KEY
    REFERENCES public.stores(id) ON DELETE RESTRICT,
  display_name TEXT NOT NULL,
  short_description TEXT,
  description TEXT,
  logo_url TEXT,
  cover_url TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  website_url TEXT,
  public_contact_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  profile_status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT store_provider_profiles_display_name_valid
    CHECK (length(trim(display_name)) BETWEEN 1 AND 120),
  CONSTRAINT store_provider_profiles_short_description_valid
    CHECK (short_description IS NULL OR length(trim(short_description)) <= 240),
  CONSTRAINT store_provider_profiles_description_valid
    CHECK (description IS NULL OR length(description) <= 5000),
  CONSTRAINT store_provider_profiles_logo_url_valid
    CHECK (logo_url IS NULL OR (length(logo_url) <= 2048 AND logo_url ~ '^https://')),
  CONSTRAINT store_provider_profiles_cover_url_valid
    CHECK (cover_url IS NULL OR (length(cover_url) <= 2048 AND cover_url ~ '^https://')),
  CONSTRAINT store_provider_profiles_contact_email_valid
    CHECK (contact_email IS NULL OR (length(contact_email) <= 254 AND contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  CONSTRAINT store_provider_profiles_contact_phone_valid
    CHECK (contact_phone IS NULL OR length(trim(contact_phone)) BETWEEN 7 AND 32),
  CONSTRAINT store_provider_profiles_website_url_valid
    CHECK (website_url IS NULL OR (length(website_url) <= 2048 AND website_url ~ '^https://')),
  CONSTRAINT store_provider_profiles_status_valid
    CHECK (profile_status IN ('draft', 'pending_review', 'published', 'suspended', 'retired'))
);

CREATE INDEX store_provider_profiles_status_idx
  ON public.store_provider_profiles (profile_status, updated_at DESC);

-- Seed a draft profile for each existing provider without changing store identity.
INSERT INTO public.store_provider_profiles (store_id, display_name)
SELECT id, name
FROM public.stores
ON CONFLICT (store_id) DO NOTHING;

-- The existing association becomes a reviewed provider category participation
-- record. Existing platform-assigned categories are trusted as approved.
ALTER TABLE public.store_marketplace_categories
  ADD COLUMN IF NOT EXISTS participation_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS review_note TEXT;

UPDATE public.store_marketplace_categories
SET reviewed_at = COALESCE(reviewed_at, created_at)
WHERE participation_status = 'approved';

ALTER TABLE public.store_marketplace_categories
  ADD CONSTRAINT store_marketplace_categories_status_valid
    CHECK (participation_status IN ('requested', 'approved', 'rejected', 'suspended')),
  ADD CONSTRAINT store_marketplace_categories_review_note_valid
    CHECK (review_note IS NULL OR length(review_note) <= 1000);

CREATE INDEX store_marketplace_categories_provider_status_idx
  ON public.store_marketplace_categories (store_id, participation_status, requested_at DESC);

CREATE INDEX store_marketplace_categories_review_queue_idx
  ON public.store_marketplace_categories (participation_status, requested_at)
  WHERE participation_status = 'requested';

ALTER TABLE public.store_provider_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_marketplace_categories ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.store_provider_profiles
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.store_marketplace_categories
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.store_provider_profiles IS
  'Customer-facing provider profile extension for public.stores; profile publication is separately moderated.';
COMMENT ON TABLE public.store_marketplace_categories IS
  'Provider category participation. Approval permits a provider to offer services in a category; it does not grant product-selling rights or publish a service.';

COMMIT;
