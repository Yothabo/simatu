BEGIN;

CREATE TABLE IF NOT EXISTS public.service_taxonomy_categories (
  slug TEXT PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 120),
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL CHECK (sort_order >= 0),
  discovery_visible BOOLEAN NOT NULL DEFAULT FALSE,
  provider_onboarding_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  service_publishing_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  booking_request_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  waitlist_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  negotiation_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  image_media_id UUID REFERENCES public.marketplace_content_media(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.service_taxonomy_subcategories (
  slug TEXT PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_slug TEXT NOT NULL REFERENCES public.service_taxonomy_categories(slug) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 120),
  sort_order INTEGER NOT NULL CHECK (sort_order >= 0),
  discovery_visible BOOLEAN NOT NULL DEFAULT FALSE,
  provider_onboarding_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  service_publishing_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  booking_request_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  waitlist_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  negotiation_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_slug, slug)
);

CREATE INDEX IF NOT EXISTS service_taxonomy_subcategories_category_order_idx
  ON public.service_taxonomy_subcategories(category_slug, sort_order);

ALTER TABLE public.service_taxonomy_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_taxonomy_subcategories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.service_taxonomy_categories FROM anon, authenticated;
REVOKE ALL ON public.service_taxonomy_subcategories FROM anon, authenticated;

ALTER TABLE public.provider_services
  ADD COLUMN IF NOT EXISTS service_category_slug TEXT,
  ADD COLUMN IF NOT EXISTS service_subcategory_slug TEXT,
  ADD COLUMN IF NOT EXISTS negotiation_enabled BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.provider_services'::regclass AND conname = 'provider_services_service_category_fkey') THEN
    ALTER TABLE public.provider_services
      ADD CONSTRAINT provider_services_service_category_fkey
      FOREIGN KEY (service_category_slug)
      REFERENCES public.service_taxonomy_categories(slug) ON DELETE RESTRICT
      NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.provider_services'::regclass AND conname = 'provider_services_service_subcategory_fkey') THEN
    ALTER TABLE public.provider_services
      ADD CONSTRAINT provider_services_service_subcategory_fkey
      FOREIGN KEY (service_subcategory_slug)
      REFERENCES public.service_taxonomy_subcategories(slug) ON DELETE RESTRICT
      NOT VALID;
  END IF;
END $;

ALTER TABLE public.provider_services
  VALIDATE CONSTRAINT provider_services_service_category_fkey;
ALTER TABLE public.provider_services
  VALIDATE CONSTRAINT provider_services_service_subcategory_fkey;

CREATE INDEX IF NOT EXISTS provider_services_service_taxonomy_published_idx
  ON public.provider_services(service_category_slug, service_subcategory_slug, store_id)
  WHERE status = 'published' AND service_category_slug IS NOT NULL;

CREATE INDEX IF NOT EXISTS provider_service_prices_active_discovery_idx
  ON public.provider_service_prices(service_id, valid_from, valid_until)
  WHERE is_active IS TRUE;

WITH categories(slug,name,description,sort_order,subcategories) AS (
  VALUES
  ('beauty-grooming','Beauty & Grooming','Personal grooming, beauty treatments and wellness services.',1,
   '["hair-styling-and-treatment","barbering","braiding-and-protective-styles","nails-and-nail-art","makeup","skincare-treatments","lashes-and-brows","waxing-and-grooming","massage-and-beauty-therapy"]'::jsonb),
  ('home-property','Home & Property','Repairs, maintenance, property care and home improvement services.',2,
   '["plumbing","electrical","handyman-callouts","carpentry-and-joinery","painting","roofing-and-waterproofing","appliance-repair","furniture-assembly","interior-design","property-maintenance","pest-control"]'::jsonb),
  ('technology-digital','Technology & Digital','Technology, software, web, IT and digital expertise.',3,
   '["website-design","web-development","software-and-app-development","it-support","computer-and-phone-repair","networking-and-wi-fi","cybersecurity","cloud-and-hosting-support","data-and-automation","digital-setup-and-training"]'::jsonb),
  ('african-traditional','African & Traditional','Commissioned traditional making, cultural craft and heritage services.',4,
   '["traditional-tailoring","traditional-wear-design-and-made-to-measure-manufacturing","beadwork","cultural-attire-styling","traditional-craft-commissions","ceremonial-preparation","cultural-event-services","heritage-and-cultural-consulting","african-textile-craft","handiwork","handyman-services"]'::jsonb),
  ('fashion-textile-services','Fashion & Textile Services','Commissioned tailoring, garment construction, alterations and textile work.',5,
   '["clothing-alterations","bespoke-tailoring","garment-construction","pattern-making","sewing-services","embroidery","textile-repair","fashion-design","wardrobe-styling","costume-design","garment-fitting"]'::jsonb),
  ('automotive','Automotive','Vehicle maintenance, repair, recovery and detailing services.',6,
   '["mechanical-repairs","vehicle-diagnostics","auto-electrical","tyre-and-wheel-services","mobile-detailing","car-washing","vehicle-inspections","roadside-assistance","towing","vehicle-customisation"]'::jsonb),
  ('events-entertainment','Events & Entertainment','Planning, coordination, technical and performance services.',7,
   '["event-planning","coordination","dj-services","mc-and-hosting","sound-and-lighting","event-setup","decor-and-styling","venue-coordination","performers","event-equipment-operation"]'::jsonb),
  ('food-catering','Food & Catering','Prepared food and event catering as provider-delivered services.',8,
   '["event-catering","private-chef","meal-preparation","baking-for-events","mobile-food-service","barista-service","food-preparation-classes","kitchen-staffing"]'::jsonb),
  ('education-skills','Education & Skills','Tutoring, lessons, coaching, training and mentorship.',9,
   '["academic-tutoring","exam-preparation","language-lessons","music-lessons","coding-and-digital-literacy","vocational-training","professional-coaching","skills-workshops","mentorship"]'::jsonb),
  ('health-wellness','Health & Wellness','Wellness and regulated health services subject to eligibility checks.',10,
   '["licensed-clinical-services","physiotherapy","counselling-and-therapy","occupational-therapy","personal-training","fitness-coaching","wellness-consultations","nutrition-services","massage-therapy"]'::jsonb),
  ('professional-business','Professional & Business','Professional, financial, legal and operational business services.',11,
   '["accounting","bookkeeping","tax-preparation","legal-consultation","business-registration-support","hr-services","recruitment","business-consulting","admin-support","compliance-services"]'::jsonb),
  ('transport-moving','Transport & Moving','Passenger transport, delivery, moving and relocation services.',12,
   '["local-transport","private-driver","airport-transfer","moving-services","furniture-removal","courier-services","delivery-services","vehicle-with-driver-hire","packing-and-relocation-assistance"]'::jsonb),
  ('kids-family','Kids & Family','Childcare, family assistance and non-clinical support services.',13,
   '["babysitting","nanny-services","childcare","after-school-care","maternity-and-newborn-support","family-assistance","elderly-companionship","supervised-activity-services"]'::jsonb),
  ('pets-animal-care','Pets & Animal Care','Animal care, grooming, training and veterinary services where licensed.',14,
   '["pet-grooming","dog-walking","pet-sitting","pet-training","boarding","animal-transport","licensed-veterinary-services","basic-animal-care"]'::jsonb),
  ('creative-media','Creative & Media','Creative production, design, photography, media and writing services.',15,
   '["photography","videography","editing","graphic-design","branding","illustration","copywriting","content-production","music-production","voice-over","animation","printing-coordination"]'::jsonb),
  ('cleaning-hygiene','Cleaning & Hygiene','Residential, commercial, specialist cleaning and hygiene services.',16,
   '["home-cleaning","office-cleaning","deep-cleaning","move-in-move-out-cleaning","laundry-and-ironing","upholstery-cleaning","sanitation","waste-removal","hygiene-services"]'::jsonb),
  ('agriculture-outdoor','Agriculture & Outdoor','Gardening, landscaping, farm and outdoor maintenance services.',17,
   '["gardening","landscaping","lawn-care","tree-care","irrigation","fencing","farm-labour","crop-support","outdoor-maintenance","agricultural-equipment-operation"]'::jsonb),
  ('lifestyle-personal-assistance','Lifestyle & Personal Assistance','Personal assistance, household support and concierge services.',18,
   '["personal-assistant","errands","home-organisation","concierge","event-assistance","personal-shopping-as-a-service","travel-planning","household-support","non-clinical-personal-assistance"]'::jsonb)
)
INSERT INTO public.service_taxonomy_categories
  (slug,name,description,sort_order,discovery_visible,provider_onboarding_enabled,service_publishing_enabled,booking_request_enabled,waitlist_enabled,negotiation_enabled)
SELECT slug,name,description,sort_order,TRUE,TRUE,TRUE,TRUE,FALSE,FALSE
FROM categories
ON CONFLICT (slug) DO UPDATE SET
  name=EXCLUDED.name, description=EXCLUDED.description, sort_order=EXCLUDED.sort_order,
  updated_at=NOW();

WITH categories(slug,subcategories) AS (
  VALUES
  ('beauty-grooming','["hair-styling-and-treatment","barbering","braiding-and-protective-styles","nails-and-nail-art","makeup","skincare-treatments","lashes-and-brows","waxing-and-grooming","massage-and-beauty-therapy"]'::jsonb),
  ('home-property','["plumbing","electrical","handyman-callouts","carpentry-and-joinery","painting","roofing-and-waterproofing","appliance-repair","furniture-assembly","interior-design","property-maintenance","pest-control"]'::jsonb),
  ('technology-digital','["website-design","web-development","software-and-app-development","it-support","computer-and-phone-repair","networking-and-wi-fi","cybersecurity","cloud-and-hosting-support","data-and-automation","digital-setup-and-training"]'::jsonb),
  ('african-traditional','["traditional-tailoring","traditional-wear-design-and-made-to-measure-manufacturing","beadwork","cultural-attire-styling","traditional-craft-commissions","ceremonial-preparation","cultural-event-services","heritage-and-cultural-consulting","african-textile-craft","handiwork"]'::jsonb),
  ('fashion-textile-services','["clothing-alterations","bespoke-tailoring","garment-construction","pattern-making","sewing-services","embroidery","textile-repair","fashion-design","wardrobe-styling","costume-design","garment-fitting"]'::jsonb),
  ('automotive','["mechanical-repairs","vehicle-diagnostics","auto-electrical","tyre-and-wheel-services","mobile-detailing","car-washing","vehicle-inspections","roadside-assistance","towing","vehicle-customisation"]'::jsonb),
  ('events-entertainment','["event-planning","coordination","dj-services","mc-and-hosting","sound-and-lighting","event-setup","decor-and-styling","venue-coordination","performers","event-equipment-operation"]'::jsonb),
  ('food-catering','["event-catering","private-chef","meal-preparation","baking-for-events","mobile-food-service","barista-service","food-preparation-classes","kitchen-staffing"]'::jsonb),
  ('education-skills','["academic-tutoring","exam-preparation","language-lessons","music-lessons","coding-and-digital-literacy","vocational-training","professional-coaching","skills-workshops","mentorship"]'::jsonb),
  ('health-wellness','["licensed-clinical-services","physiotherapy","counselling-and-therapy","occupational-therapy","personal-training","fitness-coaching","wellness-consultations","nutrition-services","massage-therapy"]'::jsonb),
  ('professional-business','["accounting","bookkeeping","tax-preparation","legal-consultation","business-registration-support","hr-services","recruitment","business-consulting","admin-support","compliance-services"]'::jsonb),
  ('transport-moving','["local-transport","private-driver","airport-transfer","moving-services","furniture-removal","courier-services","delivery-services","vehicle-with-driver-hire","packing-and-relocation-assistance"]'::jsonb),
  ('kids-family','["babysitting","nanny-services","childcare","after-school-care","maternity-and-newborn-support","family-assistance","elderly-companionship","supervised-activity-services"]'::jsonb),
  ('pets-animal-care','["pet-grooming","dog-walking","pet-sitting","pet-training","boarding","animal-transport","licensed-veterinary-services","basic-animal-care"]'::jsonb),
  ('creative-media','["photography","videography","editing","graphic-design","branding","illustration","copywriting","content-production","music-production","voice-over","animation","printing-coordination"]'::jsonb),
  ('cleaning-hygiene','["home-cleaning","office-cleaning","deep-cleaning","move-in-move-out-cleaning","laundry-and-ironing","upholstery-cleaning","sanitation","waste-removal","hygiene-services"]'::jsonb),
  ('agriculture-outdoor','["gardening","landscaping","lawn-care","tree-care","irrigation","fencing","farm-labour","crop-support","outdoor-maintenance","agricultural-equipment-operation"]'::jsonb),
  ('lifestyle-personal-assistance','["personal-assistant","errands","home-organisation","concierge","event-assistance","personal-shopping-as-a-service","travel-planning","household-support","non-clinical-personal-assistance"]'::jsonb)
)
INSERT INTO public.service_taxonomy_subcategories
  (slug,category_slug,name,sort_order,discovery_visible,provider_onboarding_enabled,service_publishing_enabled,booking_request_enabled,waitlist_enabled,negotiation_enabled)
SELECT item.slug, categories.slug,
       initcap(replace(item.slug,'-',' ')),
       item.ordinality::integer,
       TRUE,TRUE,TRUE,TRUE,FALSE,FALSE
FROM categories
CROSS JOIN LATERAL jsonb_array_elements_text(categories.subcategories) WITH ORDINALITY AS item(slug,ordinality)
ON CONFLICT (slug) DO UPDATE SET
  category_slug=EXCLUDED.category_slug,name=EXCLUDED.name,sort_order=EXCLUDED.sort_order,updated_at=NOW();

CREATE OR REPLACE FUNCTION public.enforce_service_taxonomy_eligibility()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  category_row public.service_taxonomy_categories%ROWTYPE;
  subcategory_row public.service_taxonomy_subcategories%ROWTYPE;
  v_category_changed BOOLEAN := FALSE;
  v_subcategory_changed BOOLEAN := FALSE;
  v_status_changed BOOLEAN := FALSE;
  v_negotiation_changed BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_category_changed := TRUE;
    v_subcategory_changed := TRUE;
    v_status_changed := TRUE;
    v_negotiation_changed := TRUE;
  ELSE
    v_category_changed := NEW.service_category_slug IS DISTINCT FROM OLD.service_category_slug;
    v_subcategory_changed := NEW.service_subcategory_slug IS DISTINCT FROM OLD.service_subcategory_slug;
    v_status_changed := NEW.status IS DISTINCT FROM OLD.status;
    v_negotiation_changed := NEW.negotiation_enabled IS DISTINCT FROM OLD.negotiation_enabled;
  END IF;

  IF NEW.service_category_slug IS NULL THEN
    IF NEW.status IN ('pending_review','published') THEN
      RAISE EXCEPTION 'A canonical service category is required before review or publication.'
        USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;

  SELECT * INTO category_row FROM public.service_taxonomy_categories
    WHERE slug=NEW.service_category_slug;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The canonical service category does not exist.'
      USING ERRCODE='23503';
  END IF;

  -- Closing onboarding blocks new category selections, not maintenance or
  -- moderation of services that were already assigned to this category.
  IF v_category_changed AND NOT category_row.provider_onboarding_enabled THEN
    RAISE EXCEPTION 'Provider onboarding is disabled for this service category.'
      USING ERRCODE='23514';
  END IF;

  IF NEW.status IN ('pending_review','published')
     AND (v_status_changed OR v_category_changed OR v_subcategory_changed)
     AND NOT category_row.service_publishing_enabled THEN
    RAISE EXCEPTION 'Service publishing is disabled for this category.'
      USING ERRCODE='23514';
  END IF;
  IF NEW.status='published'
     AND (v_status_changed OR v_category_changed OR v_subcategory_changed)
     AND NOT category_row.discovery_visible THEN
    RAISE EXCEPTION 'A service cannot be published in a hidden category.'
      USING ERRCODE='23514';
  END IF;
  IF NEW.service_subcategory_slug IS NOT NULL THEN
    SELECT * INTO subcategory_row FROM public.service_taxonomy_subcategories
      WHERE slug=NEW.service_subcategory_slug AND category_slug=NEW.service_category_slug;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'The canonical service subcategory does not belong to this category.'
        USING ERRCODE='23503';
    END IF;
    IF v_subcategory_changed AND NOT subcategory_row.provider_onboarding_enabled THEN
      RAISE EXCEPTION 'Provider onboarding is disabled for this service subcategory.'
        USING ERRCODE='23514';
    END IF;
    IF NEW.status IN ('pending_review','published')
       AND (v_status_changed OR v_category_changed OR v_subcategory_changed)
       AND NOT subcategory_row.service_publishing_enabled THEN
      RAISE EXCEPTION 'Service publishing is disabled for this subcategory.'
        USING ERRCODE='23514';
    END IF;
    IF NEW.status='published'
       AND (v_status_changed OR v_category_changed OR v_subcategory_changed)
       AND NOT subcategory_row.discovery_visible THEN
      RAISE EXCEPTION 'This subcategory is hidden from public discovery.'
        USING ERRCODE='23514';
    END IF;
  END IF;

  IF NEW.negotiation_enabled IS TRUE
     AND (v_negotiation_changed OR v_category_changed OR v_subcategory_changed
       OR (v_status_changed AND NEW.status IN ('pending_review','published'))) THEN
    IF NOT category_row.negotiation_enabled
       OR (NEW.service_subcategory_slug IS NOT NULL AND NOT subcategory_row.negotiation_enabled) THEN
      RAISE EXCEPTION 'Negotiation must be enabled by both the category and subcategory.'
        USING ERRCODE='23514';
    END IF;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_enforce_service_taxonomy_eligibility ON public.provider_services;
CREATE TRIGGER trg_enforce_service_taxonomy_eligibility
BEFORE INSERT OR UPDATE OF service_category_slug,service_subcategory_slug,negotiation_enabled,status
ON public.provider_services FOR EACH ROW
EXECUTE FUNCTION public.enforce_service_taxonomy_eligibility();

CREATE OR REPLACE FUNCTION public.enforce_service_booking_request_capability()
RETURNS TRIGGER LANGUAGE plpgsql AS $
DECLARE
  booking_enabled BOOLEAN;
BEGIN
  SELECT category.booking_request_enabled
      AND (NEW.service_id IS NOT NULL)
      AND (service.service_subcategory_slug IS NULL OR subcategory.booking_request_enabled)
    INTO booking_enabled
  FROM public.provider_services service
  JOIN public.service_taxonomy_categories category
    ON category.slug = service.service_category_slug
  LEFT JOIN public.service_taxonomy_subcategories subcategory
    ON subcategory.slug = service.service_subcategory_slug
   AND subcategory.category_slug = category.slug
  WHERE service.id = NEW.service_id
    AND service.store_id = NEW.store_id
    AND service.status = 'published';

  IF booking_enabled IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Booking requests are disabled for this service classification or the service is not published.'
      USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $;

DROP TRIGGER IF EXISTS trg_enforce_service_booking_request_capability
  ON public.provider_service_bookings;
CREATE TRIGGER trg_enforce_service_booking_request_capability
BEFORE INSERT OR UPDATE OF service_id, store_id
ON public.provider_service_bookings FOR EACH ROW
EXECUTE FUNCTION public.enforce_service_booking_request_capability();

ALTER TABLE public.service_taxonomy_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_taxonomy_subcategories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.service_taxonomy_categories FROM PUBLIC,anon,authenticated;
REVOKE ALL ON TABLE public.service_taxonomy_subcategories FROM PUBLIC,anon,authenticated;

COMMENT ON TABLE public.service_taxonomy_categories IS
  'Canonical service-only taxonomy and independently controlled launch capabilities; legacy marketplace product taxonomy remains untouched.';
COMMENT ON TABLE public.service_taxonomy_subcategories IS
  'Canonical service subcategories sharing the provider/service engine; commissioned work is a service, not a stocked good.';

COMMIT;
