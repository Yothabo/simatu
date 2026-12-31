-- SIM-066: canonical Moodboard-only taxonomy and Super Admin media foundation.
-- Independent of provider, store, product and service schemas.
BEGIN;

CREATE TABLE IF NOT EXISTS public.moodboard_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  image_jxl_url text,
  image_alt_text text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.moodboard_subcategories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.moodboard_categories(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  image_jxl_url text,
  image_alt_text text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(category_id, slug)
);
CREATE INDEX IF NOT EXISTS moodboard_subcategories_category_order_idx
  ON public.moodboard_subcategories(category_id, sort_order, name);

ALTER TABLE public.moodboard_categories
  ADD COLUMN IF NOT EXISTS publication_status text NOT NULL DEFAULT 'published'
    CHECK (publication_status IN ('draft','published','archived')),
  ADD COLUMN IF NOT EXISTS image_media_id uuid;
ALTER TABLE public.moodboard_subcategories
  ADD COLUMN IF NOT EXISTS publication_status text NOT NULL DEFAULT 'published'
    CHECK (publication_status IN ('draft','published','archived')),
  ADD COLUMN IF NOT EXISTS image_media_id uuid;

CREATE TABLE IF NOT EXISTS public.moodboard_content_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  moodboard_category_id uuid REFERENCES public.moodboard_categories(id) ON DELETE CASCADE,
  moodboard_subcategory_id uuid REFERENCES public.moodboard_subcategories(id) ON DELETE CASCADE,
  jpeg_path text NOT NULL,
  jxl_path text NOT NULL,
  jpeg_size_bytes bigint NOT NULL CHECK (jpeg_size_bytes > 0),
  jxl_size_bytes bigint NOT NULL CHECK (jxl_size_bytes > 0),
  width integer NOT NULL CHECK (width BETWEEN 1 AND 6000),
  height integer NOT NULL CHECK (height BETWEEN 1 AND 6000),
  alt_text text NOT NULL CHECK (length(btrim(alt_text)) BETWEEN 1 AND 250),
  created_by uuid,
  retired_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((moodboard_category_id IS NOT NULL)::integer + (moodboard_subcategory_id IS NOT NULL)::integer = 1)
);
CREATE INDEX IF NOT EXISTS moodboard_content_media_category_idx
  ON public.moodboard_content_media(moodboard_category_id) WHERE retired_at IS NULL;
CREATE INDEX IF NOT EXISTS moodboard_content_media_subcategory_idx
  ON public.moodboard_content_media(moodboard_subcategory_id) WHERE retired_at IS NULL;
ALTER TABLE public.moodboard_content_media ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='moodboard_categories_image_media_fkey') THEN
    ALTER TABLE public.moodboard_categories
      ADD CONSTRAINT moodboard_categories_image_media_fkey
      FOREIGN KEY (image_media_id) REFERENCES public.moodboard_content_media(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='moodboard_subcategories_image_media_fkey') THEN
    ALTER TABLE public.moodboard_subcategories
      ADD CONSTRAINT moodboard_subcategories_image_media_fkey
      FOREIGN KEY (image_media_id) REFERENCES public.moodboard_content_media(id) ON DELETE SET NULL;
  END IF;
END $$;

ALTER TABLE public.moodboard_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moodboard_subcategories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS moodboard_categories_public_read ON public.moodboard_categories;
CREATE POLICY moodboard_categories_public_read ON public.moodboard_categories
  FOR SELECT TO anon, authenticated USING (is_active IS TRUE);
DROP POLICY IF EXISTS moodboard_subcategories_public_read ON public.moodboard_subcategories;
CREATE POLICY moodboard_subcategories_public_read ON public.moodboard_subcategories
  FOR SELECT TO anon, authenticated USING (
    is_active IS TRUE AND EXISTS (
      SELECT 1 FROM public.moodboard_categories c
      WHERE c.id = category_id AND c.is_active IS TRUE
    )
  );

INSERT INTO public.moodboard_categories
  (slug, name, description, image_url, image_alt_text, sort_order, is_active)
VALUES
  ('beauty-grooming', 'Beauty & Grooming', 'Personal grooming, beauty treatments and wellness services.', 'https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=900&q=85', 'Beauty & Grooming', 0, true),
  ('home-property', 'Home & Property', 'Repairs, maintenance, property care and home improvement services.', 'https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=900&q=85', 'Home & Property', 10, true),
  ('technology-digital', 'Technology & Digital', 'Technology, software, web, IT and digital expertise.', 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&q=85', 'Technology & Digital', 20, true),
  ('african-traditional', 'African & Traditional', 'Commissioned traditional making, cultural craft and heritage services.', 'https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=900&q=85', 'African & Traditional', 30, true),
  ('fashion-textile-services', 'Fashion & Textile Services', 'Commissioned tailoring, garment construction, alterations and textile work.', 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85', 'Fashion & Textile Services', 40, true),
  ('automotive', 'Automotive', 'Vehicle maintenance, repair, recovery and detailing services.', 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85', 'Automotive', 50, true),
  ('events-entertainment', 'Events & Entertainment', 'Planning, coordination, technical and performance services.', 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85', 'Events & Entertainment', 60, true),
  ('food-catering', 'Food & Catering', 'Prepared food and event catering as provider-delivered services.', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=85', 'Food & Catering', 70, true),
  ('education-skills', 'Education & Skills', 'Tutoring, lessons, coaching, training and mentorship.', 'https://images.unsplash.com/photo-1529390079861-591de354faf5?auto=format&fit=crop&w=900&q=85', 'Education & Skills', 80, true),
  ('health-wellness', 'Health & Wellness', 'Wellness and regulated health services subject to eligibility checks.', 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=85', 'Health & Wellness', 90, true),
  ('professional-business', 'Professional & Business', 'Professional, financial, legal and operational business services.', 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=85', 'Professional & Business', 100, true),
  ('transport-moving', 'Transport & Moving', 'Passenger transport, delivery, moving and relocation services.', 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=900&q=85', 'Transport & Moving', 110, true),
  ('kids-family', 'Kids & Family', 'Childcare, family assistance and non-clinical support services.', 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=85', 'Kids & Family', 120, true),
  ('pets-animal-care', 'Pets & Animal Care', 'Animal care, grooming, training and veterinary services where licensed.', 'https://images.unsplash.com/photo-1551717743-49959800b1f6?auto=format&fit=crop&w=900&q=85', 'Pets & Animal Care', 130, true),
  ('creative-media', 'Creative & Media', 'Creative production, design, photography, media and writing services.', 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=85', 'Creative & Media', 140, true),
  ('cleaning-hygiene', 'Cleaning & Hygiene', 'Residential, commercial, specialist cleaning and hygiene services.', 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85', 'Cleaning & Hygiene', 150, true),
  ('agriculture-outdoor', 'Agriculture & Outdoor', 'Gardening, landscaping, farm and outdoor maintenance services.', 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85', 'Agriculture & Outdoor', 160, true),
  ('lifestyle-personal-assistance', 'Lifestyle & Personal Assistance', 'Personal assistance, household support and concierge services.', 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85', 'Lifestyle & Personal Assistance', 170, true)
ON CONFLICT (slug) DO UPDATE SET
  name=EXCLUDED.name, description=EXCLUDED.description, image_url=EXCLUDED.image_url,
  image_alt_text=EXCLUDED.image_alt_text, sort_order=EXCLUDED.sort_order, updated_at=now();

INSERT INTO public.moodboard_subcategories
  (category_id, slug, name, description, image_url, image_alt_text, sort_order, is_active)
SELECT c.id, seed.slug, seed.name, seed.description, seed.image_url, seed.image_alt_text, seed.sort_order, true
FROM (VALUES
  ('beauty-grooming'::text, 'hair-styling-and-treatment', 'Hair Styling And Treatment', 'Hair Styling And Treatment services from independent providers.', 'https://picsum.photos/seed/simatu-beauty-grooming-hair-styling-and-treatment/900/900', 'Hair Styling And Treatment', 0::integer),
  ('beauty-grooming'::text, 'barbering', 'Barbering', 'Barbering services from independent providers.', 'https://picsum.photos/seed/simatu-beauty-grooming-barbering/900/900', 'Barbering', 10::integer),
  ('beauty-grooming'::text, 'braiding-and-protective-styles', 'Braiding And Protective Styles', 'Braiding And Protective Styles services from independent providers.', 'https://picsum.photos/seed/simatu-beauty-grooming-braiding-and-protective-styles/900/900', 'Braiding And Protective Styles', 20::integer),
  ('beauty-grooming'::text, 'nails-and-nail-art', 'Nails And Nail Art', 'Nails And Nail Art services from independent providers.', 'https://picsum.photos/seed/simatu-beauty-grooming-nails-and-nail-art/900/900', 'Nails And Nail Art', 30::integer),
  ('beauty-grooming'::text, 'makeup', 'Makeup', 'Makeup services from independent providers.', 'https://picsum.photos/seed/simatu-beauty-grooming-makeup/900/900', 'Makeup', 40::integer),
  ('beauty-grooming'::text, 'skincare-treatments', 'Skincare Treatments', 'Skincare Treatments services from independent providers.', 'https://picsum.photos/seed/simatu-beauty-grooming-skincare-treatments/900/900', 'Skincare Treatments', 50::integer),
  ('beauty-grooming'::text, 'lashes-and-brows', 'Lashes And Brows', 'Lashes And Brows services from independent providers.', 'https://picsum.photos/seed/simatu-beauty-grooming-lashes-and-brows/900/900', 'Lashes And Brows', 60::integer),
  ('beauty-grooming'::text, 'waxing-and-grooming', 'Waxing And Grooming', 'Waxing And Grooming services from independent providers.', 'https://picsum.photos/seed/simatu-beauty-grooming-waxing-and-grooming/900/900', 'Waxing And Grooming', 70::integer),
  ('beauty-grooming'::text, 'massage-and-beauty-therapy', 'Massage And Beauty Therapy', 'Massage And Beauty Therapy services from independent providers.', 'https://picsum.photos/seed/simatu-beauty-grooming-massage-and-beauty-therapy/900/900', 'Massage And Beauty Therapy', 80::integer),
  ('home-property'::text, 'plumbing', 'Plumbing', 'Plumbing services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-plumbing/900/900', 'Plumbing', 0::integer),
  ('home-property'::text, 'electrical', 'Electrical', 'Electrical services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-electrical/900/900', 'Electrical', 10::integer),
  ('home-property'::text, 'handyman-callouts', 'Handyman Callouts', 'Handyman Callouts services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-handyman-callouts/900/900', 'Handyman Callouts', 20::integer),
  ('home-property'::text, 'carpentry-and-joinery', 'Carpentry And Joinery', 'Carpentry And Joinery services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-carpentry-and-joinery/900/900', 'Carpentry And Joinery', 30::integer),
  ('home-property'::text, 'painting', 'Painting', 'Painting services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-painting/900/900', 'Painting', 40::integer),
  ('home-property'::text, 'roofing-and-waterproofing', 'Roofing And Waterproofing', 'Roofing And Waterproofing services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-roofing-and-waterproofing/900/900', 'Roofing And Waterproofing', 50::integer),
  ('home-property'::text, 'appliance-repair', 'Appliance Repair', 'Appliance Repair services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-appliance-repair/900/900', 'Appliance Repair', 60::integer),
  ('home-property'::text, 'furniture-assembly', 'Furniture Assembly', 'Furniture Assembly services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-furniture-assembly/900/900', 'Furniture Assembly', 70::integer),
  ('home-property'::text, 'interior-design', 'Interior Design', 'Interior Design services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-interior-design/900/900', 'Interior Design', 80::integer),
  ('home-property'::text, 'property-maintenance', 'Property Maintenance', 'Property Maintenance services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-property-maintenance/900/900', 'Property Maintenance', 90::integer),
  ('home-property'::text, 'pest-control', 'Pest Control', 'Pest Control services from independent providers.', 'https://picsum.photos/seed/simatu-home-property-pest-control/900/900', 'Pest Control', 100::integer),
  ('technology-digital'::text, 'website-design', 'Website Design', 'Website Design services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-website-design/900/900', 'Website Design', 0::integer),
  ('technology-digital'::text, 'web-development', 'Web Development', 'Web Development services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-web-development/900/900', 'Web Development', 10::integer),
  ('technology-digital'::text, 'software-and-app-development', 'Software And App Development', 'Software And App Development services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-software-and-app-development/900/900', 'Software And App Development', 20::integer),
  ('technology-digital'::text, 'it-support', 'It Support', 'It Support services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-it-support/900/900', 'It Support', 30::integer),
  ('technology-digital'::text, 'computer-and-phone-repair', 'Computer And Phone Repair', 'Computer And Phone Repair services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-computer-and-phone-repair/900/900', 'Computer And Phone Repair', 40::integer),
  ('technology-digital'::text, 'networking-and-wi-fi', 'Networking And Wi Fi', 'Networking And Wi Fi services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-networking-and-wi-fi/900/900', 'Networking And Wi Fi', 50::integer),
  ('technology-digital'::text, 'cybersecurity', 'Cybersecurity', 'Cybersecurity services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-cybersecurity/900/900', 'Cybersecurity', 60::integer),
  ('technology-digital'::text, 'cloud-and-hosting-support', 'Cloud And Hosting Support', 'Cloud And Hosting Support services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-cloud-and-hosting-support/900/900', 'Cloud And Hosting Support', 70::integer),
  ('technology-digital'::text, 'data-and-automation', 'Data And Automation', 'Data And Automation services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-data-and-automation/900/900', 'Data And Automation', 80::integer),
  ('technology-digital'::text, 'digital-setup-and-training', 'Digital Setup And Training', 'Digital Setup And Training services from independent providers.', 'https://picsum.photos/seed/simatu-technology-digital-digital-setup-and-training/900/900', 'Digital Setup And Training', 90::integer),
  ('african-traditional'::text, 'traditional-tailoring', 'Traditional Tailoring', 'Traditional Tailoring services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-traditional-tailoring/900/900', 'Traditional Tailoring', 0::integer),
  ('african-traditional'::text, 'traditional-wear-design-and-made-to-measure-manufacturing', 'Traditional Wear Design And Made To Measure Manufacturing', 'Traditional Wear Design And Made To Measure Manufacturing services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-traditional-wear-design-and-made-to-measure-manufacturing/900/900', 'Traditional Wear Design And Made To Measure Manufacturing', 10::integer),
  ('african-traditional'::text, 'beadwork', 'Beadwork', 'Beadwork services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-beadwork/900/900', 'Beadwork', 20::integer),
  ('african-traditional'::text, 'cultural-attire-styling', 'Cultural Attire Styling', 'Cultural Attire Styling services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-cultural-attire-styling/900/900', 'Cultural Attire Styling', 30::integer),
  ('african-traditional'::text, 'traditional-craft-commissions', 'Traditional Craft Commissions', 'Traditional Craft Commissions services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-traditional-craft-commissions/900/900', 'Traditional Craft Commissions', 40::integer),
  ('african-traditional'::text, 'ceremonial-preparation', 'Ceremonial Preparation', 'Ceremonial Preparation services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-ceremonial-preparation/900/900', 'Ceremonial Preparation', 50::integer),
  ('african-traditional'::text, 'cultural-event-services', 'Cultural Event Services', 'Cultural Event Services services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-cultural-event-services/900/900', 'Cultural Event Services', 60::integer),
  ('african-traditional'::text, 'heritage-and-cultural-consulting', 'Heritage And Cultural Consulting', 'Heritage And Cultural Consulting services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-heritage-and-cultural-consulting/900/900', 'Heritage And Cultural Consulting', 70::integer),
  ('african-traditional'::text, 'african-textile-craft', 'African Textile Craft', 'African Textile Craft services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-african-textile-craft/900/900', 'African Textile Craft', 80::integer),
  ('african-traditional'::text, 'handiwork', 'Handiwork', 'Handiwork services from independent providers.', 'https://picsum.photos/seed/simatu-african-traditional-handiwork/900/900', 'Handiwork', 90::integer),
  ('african-traditional'::text, 'handyman-services', 'Handyman Services', 'Hands-on handyman and practical repair services in African and traditional community contexts.', 'https://picsum.photos/seed/simatu-african-traditional-handyman-services/900/900', 'Handyman Services', 100::integer),
  ('fashion-textile-services'::text, 'clothing-alterations', 'Clothing Alterations', 'Clothing Alterations services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-clothing-alterations/900/900', 'Clothing Alterations', 0::integer),
  ('fashion-textile-services'::text, 'bespoke-tailoring', 'Bespoke Tailoring', 'Bespoke Tailoring services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-bespoke-tailoring/900/900', 'Bespoke Tailoring', 10::integer),
  ('fashion-textile-services'::text, 'garment-construction', 'Garment Construction', 'Garment Construction services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-garment-construction/900/900', 'Garment Construction', 20::integer),
  ('fashion-textile-services'::text, 'pattern-making', 'Pattern Making', 'Pattern Making services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-pattern-making/900/900', 'Pattern Making', 30::integer),
  ('fashion-textile-services'::text, 'sewing-services', 'Sewing Services', 'Sewing Services services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-sewing-services/900/900', 'Sewing Services', 40::integer),
  ('fashion-textile-services'::text, 'embroidery', 'Embroidery', 'Embroidery services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-embroidery/900/900', 'Embroidery', 50::integer),
  ('fashion-textile-services'::text, 'textile-repair', 'Textile Repair', 'Textile Repair services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-textile-repair/900/900', 'Textile Repair', 60::integer),
  ('fashion-textile-services'::text, 'fashion-design', 'Fashion Design', 'Fashion Design services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-fashion-design/900/900', 'Fashion Design', 70::integer),
  ('fashion-textile-services'::text, 'wardrobe-styling', 'Wardrobe Styling', 'Wardrobe Styling services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-wardrobe-styling/900/900', 'Wardrobe Styling', 80::integer),
  ('fashion-textile-services'::text, 'costume-design', 'Costume Design', 'Costume Design services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-costume-design/900/900', 'Costume Design', 90::integer),
  ('fashion-textile-services'::text, 'garment-fitting', 'Garment Fitting', 'Garment Fitting services from independent providers.', 'https://picsum.photos/seed/simatu-fashion-textile-services-garment-fitting/900/900', 'Garment Fitting', 100::integer),
  ('automotive'::text, 'mechanical-repairs', 'Mechanical Repairs', 'Mechanical Repairs services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-mechanical-repairs/900/900', 'Mechanical Repairs', 0::integer),
  ('automotive'::text, 'vehicle-diagnostics', 'Vehicle Diagnostics', 'Vehicle Diagnostics services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-vehicle-diagnostics/900/900', 'Vehicle Diagnostics', 10::integer),
  ('automotive'::text, 'auto-electrical', 'Auto Electrical', 'Auto Electrical services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-auto-electrical/900/900', 'Auto Electrical', 20::integer),
  ('automotive'::text, 'tyre-and-wheel-services', 'Tyre And Wheel Services', 'Tyre And Wheel Services services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-tyre-and-wheel-services/900/900', 'Tyre And Wheel Services', 30::integer),
  ('automotive'::text, 'mobile-detailing', 'Mobile Detailing', 'Mobile Detailing services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-mobile-detailing/900/900', 'Mobile Detailing', 40::integer),
  ('automotive'::text, 'car-washing', 'Car Washing', 'Car Washing services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-car-washing/900/900', 'Car Washing', 50::integer),
  ('automotive'::text, 'vehicle-inspections', 'Vehicle Inspections', 'Vehicle Inspections services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-vehicle-inspections/900/900', 'Vehicle Inspections', 60::integer),
  ('automotive'::text, 'roadside-assistance', 'Roadside Assistance', 'Roadside Assistance services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-roadside-assistance/900/900', 'Roadside Assistance', 70::integer),
  ('automotive'::text, 'towing', 'Towing', 'Towing services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-towing/900/900', 'Towing', 80::integer),
  ('automotive'::text, 'vehicle-customisation', 'Vehicle Customisation', 'Vehicle Customisation services from independent providers.', 'https://picsum.photos/seed/simatu-automotive-vehicle-customisation/900/900', 'Vehicle Customisation', 90::integer),
  ('events-entertainment'::text, 'event-planning', 'Event Planning', 'Event Planning services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-event-planning/900/900', 'Event Planning', 0::integer),
  ('events-entertainment'::text, 'coordination', 'Coordination', 'Coordination services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-coordination/900/900', 'Coordination', 10::integer),
  ('events-entertainment'::text, 'dj-services', 'Dj Services', 'Dj Services services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-dj-services/900/900', 'Dj Services', 20::integer),
  ('events-entertainment'::text, 'mc-and-hosting', 'Mc And Hosting', 'Mc And Hosting services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-mc-and-hosting/900/900', 'Mc And Hosting', 30::integer),
  ('events-entertainment'::text, 'sound-and-lighting', 'Sound And Lighting', 'Sound And Lighting services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-sound-and-lighting/900/900', 'Sound And Lighting', 40::integer),
  ('events-entertainment'::text, 'event-setup', 'Event Setup', 'Event Setup services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-event-setup/900/900', 'Event Setup', 50::integer),
  ('events-entertainment'::text, 'decor-and-styling', 'Decor And Styling', 'Decor And Styling services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-decor-and-styling/900/900', 'Decor And Styling', 60::integer),
  ('events-entertainment'::text, 'venue-coordination', 'Venue Coordination', 'Venue Coordination services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-venue-coordination/900/900', 'Venue Coordination', 70::integer),
  ('events-entertainment'::text, 'performers', 'Performers', 'Performers services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-performers/900/900', 'Performers', 80::integer),
  ('events-entertainment'::text, 'event-equipment-operation', 'Event Equipment Operation', 'Event Equipment Operation services from independent providers.', 'https://picsum.photos/seed/simatu-events-entertainment-event-equipment-operation/900/900', 'Event Equipment Operation', 90::integer),
  ('food-catering'::text, 'event-catering', 'Event Catering', 'Event Catering services from independent providers.', 'https://picsum.photos/seed/simatu-food-catering-event-catering/900/900', 'Event Catering', 0::integer),
  ('food-catering'::text, 'private-chef', 'Private Chef', 'Private Chef services from independent providers.', 'https://picsum.photos/seed/simatu-food-catering-private-chef/900/900', 'Private Chef', 10::integer),
  ('food-catering'::text, 'meal-preparation', 'Meal Preparation', 'Meal Preparation services from independent providers.', 'https://picsum.photos/seed/simatu-food-catering-meal-preparation/900/900', 'Meal Preparation', 20::integer),
  ('food-catering'::text, 'baking-for-events', 'Baking For Events', 'Baking For Events services from independent providers.', 'https://picsum.photos/seed/simatu-food-catering-baking-for-events/900/900', 'Baking For Events', 30::integer),
  ('food-catering'::text, 'mobile-food-service', 'Mobile Food Service', 'Mobile Food Service services from independent providers.', 'https://picsum.photos/seed/simatu-food-catering-mobile-food-service/900/900', 'Mobile Food Service', 40::integer),
  ('food-catering'::text, 'barista-service', 'Barista Service', 'Barista Service services from independent providers.', 'https://picsum.photos/seed/simatu-food-catering-barista-service/900/900', 'Barista Service', 50::integer),
  ('food-catering'::text, 'food-preparation-classes', 'Food Preparation Classes', 'Food Preparation Classes services from independent providers.', 'https://picsum.photos/seed/simatu-food-catering-food-preparation-classes/900/900', 'Food Preparation Classes', 60::integer),
  ('food-catering'::text, 'kitchen-staffing', 'Kitchen Staffing', 'Kitchen Staffing services from independent providers.', 'https://picsum.photos/seed/simatu-food-catering-kitchen-staffing/900/900', 'Kitchen Staffing', 70::integer),
  ('education-skills'::text, 'academic-tutoring', 'Academic Tutoring', 'Academic Tutoring services from independent providers.', 'https://picsum.photos/seed/simatu-education-skills-academic-tutoring/900/900', 'Academic Tutoring', 0::integer),
  ('education-skills'::text, 'exam-preparation', 'Exam Preparation', 'Exam Preparation services from independent providers.', 'https://picsum.photos/seed/simatu-education-skills-exam-preparation/900/900', 'Exam Preparation', 10::integer),
  ('education-skills'::text, 'language-lessons', 'Language Lessons', 'Language Lessons services from independent providers.', 'https://picsum.photos/seed/simatu-education-skills-language-lessons/900/900', 'Language Lessons', 20::integer),
  ('education-skills'::text, 'music-lessons', 'Music Lessons', 'Music Lessons services from independent providers.', 'https://picsum.photos/seed/simatu-education-skills-music-lessons/900/900', 'Music Lessons', 30::integer),
  ('education-skills'::text, 'coding-and-digital-literacy', 'Coding And Digital Literacy', 'Coding And Digital Literacy services from independent providers.', 'https://picsum.photos/seed/simatu-education-skills-coding-and-digital-literacy/900/900', 'Coding And Digital Literacy', 40::integer),
  ('education-skills'::text, 'vocational-training', 'Vocational Training', 'Vocational Training services from independent providers.', 'https://picsum.photos/seed/simatu-education-skills-vocational-training/900/900', 'Vocational Training', 50::integer),
  ('education-skills'::text, 'professional-coaching', 'Professional Coaching', 'Professional Coaching services from independent providers.', 'https://picsum.photos/seed/simatu-education-skills-professional-coaching/900/900', 'Professional Coaching', 60::integer),
  ('education-skills'::text, 'skills-workshops', 'Skills Workshops', 'Skills Workshops services from independent providers.', 'https://picsum.photos/seed/simatu-education-skills-skills-workshops/900/900', 'Skills Workshops', 70::integer),
  ('education-skills'::text, 'mentorship', 'Mentorship', 'Mentorship services from independent providers.', 'https://picsum.photos/seed/simatu-education-skills-mentorship/900/900', 'Mentorship', 80::integer),
  ('health-wellness'::text, 'licensed-clinical-services', 'Licensed Clinical Services', 'Licensed Clinical Services services from independent providers.', 'https://picsum.photos/seed/simatu-health-wellness-licensed-clinical-services/900/900', 'Licensed Clinical Services', 0::integer),
  ('health-wellness'::text, 'physiotherapy', 'Physiotherapy', 'Physiotherapy services from independent providers.', 'https://picsum.photos/seed/simatu-health-wellness-physiotherapy/900/900', 'Physiotherapy', 10::integer),
  ('health-wellness'::text, 'counselling-and-therapy', 'Counselling And Therapy', 'Counselling And Therapy services from independent providers.', 'https://picsum.photos/seed/simatu-health-wellness-counselling-and-therapy/900/900', 'Counselling And Therapy', 20::integer),
  ('health-wellness'::text, 'occupational-therapy', 'Occupational Therapy', 'Occupational Therapy services from independent providers.', 'https://picsum.photos/seed/simatu-health-wellness-occupational-therapy/900/900', 'Occupational Therapy', 30::integer),
  ('health-wellness'::text, 'personal-training', 'Personal Training', 'Personal Training services from independent providers.', 'https://picsum.photos/seed/simatu-health-wellness-personal-training/900/900', 'Personal Training', 40::integer),
  ('health-wellness'::text, 'fitness-coaching', 'Fitness Coaching', 'Fitness Coaching services from independent providers.', 'https://picsum.photos/seed/simatu-health-wellness-fitness-coaching/900/900', 'Fitness Coaching', 50::integer),
  ('health-wellness'::text, 'wellness-consultations', 'Wellness Consultations', 'Wellness Consultations services from independent providers.', 'https://picsum.photos/seed/simatu-health-wellness-wellness-consultations/900/900', 'Wellness Consultations', 60::integer),
  ('health-wellness'::text, 'nutrition-services', 'Nutrition Services', 'Nutrition Services services from independent providers.', 'https://picsum.photos/seed/simatu-health-wellness-nutrition-services/900/900', 'Nutrition Services', 70::integer),
  ('health-wellness'::text, 'massage-therapy', 'Massage Therapy', 'Massage Therapy services from independent providers.', 'https://picsum.photos/seed/simatu-health-wellness-massage-therapy/900/900', 'Massage Therapy', 80::integer),
  ('professional-business'::text, 'accounting', 'Accounting', 'Accounting services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-accounting/900/900', 'Accounting', 0::integer),
  ('professional-business'::text, 'bookkeeping', 'Bookkeeping', 'Bookkeeping services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-bookkeeping/900/900', 'Bookkeeping', 10::integer),
  ('professional-business'::text, 'tax-preparation', 'Tax Preparation', 'Tax Preparation services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-tax-preparation/900/900', 'Tax Preparation', 20::integer),
  ('professional-business'::text, 'legal-consultation', 'Legal Consultation', 'Legal Consultation services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-legal-consultation/900/900', 'Legal Consultation', 30::integer),
  ('professional-business'::text, 'business-registration-support', 'Business Registration Support', 'Business Registration Support services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-business-registration-support/900/900', 'Business Registration Support', 40::integer),
  ('professional-business'::text, 'hr-services', 'Hr Services', 'Hr Services services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-hr-services/900/900', 'Hr Services', 50::integer),
  ('professional-business'::text, 'recruitment', 'Recruitment', 'Recruitment services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-recruitment/900/900', 'Recruitment', 60::integer),
  ('professional-business'::text, 'business-consulting', 'Business Consulting', 'Business Consulting services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-business-consulting/900/900', 'Business Consulting', 70::integer),
  ('professional-business'::text, 'admin-support', 'Admin Support', 'Admin Support services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-admin-support/900/900', 'Admin Support', 80::integer),
  ('professional-business'::text, 'compliance-services', 'Compliance Services', 'Compliance Services services from independent providers.', 'https://picsum.photos/seed/simatu-professional-business-compliance-services/900/900', 'Compliance Services', 90::integer),
  ('transport-moving'::text, 'local-transport', 'Local Transport', 'Local Transport services from independent providers.', 'https://picsum.photos/seed/simatu-transport-moving-local-transport/900/900', 'Local Transport', 0::integer),
  ('transport-moving'::text, 'private-driver', 'Private Driver', 'Private Driver services from independent providers.', 'https://picsum.photos/seed/simatu-transport-moving-private-driver/900/900', 'Private Driver', 10::integer),
  ('transport-moving'::text, 'airport-transfer', 'Airport Transfer', 'Airport Transfer services from independent providers.', 'https://picsum.photos/seed/simatu-transport-moving-airport-transfer/900/900', 'Airport Transfer', 20::integer),
  ('transport-moving'::text, 'moving-services', 'Moving Services', 'Moving Services services from independent providers.', 'https://picsum.photos/seed/simatu-transport-moving-moving-services/900/900', 'Moving Services', 30::integer),
  ('transport-moving'::text, 'furniture-removal', 'Furniture Removal', 'Furniture Removal services from independent providers.', 'https://picsum.photos/seed/simatu-transport-moving-furniture-removal/900/900', 'Furniture Removal', 40::integer),
  ('transport-moving'::text, 'courier-services', 'Courier Services', 'Courier Services services from independent providers.', 'https://picsum.photos/seed/simatu-transport-moving-courier-services/900/900', 'Courier Services', 50::integer),
  ('transport-moving'::text, 'delivery-services', 'Delivery Services', 'Delivery Services services from independent providers.', 'https://picsum.photos/seed/simatu-transport-moving-delivery-services/900/900', 'Delivery Services', 60::integer),
  ('transport-moving'::text, 'vehicle-with-driver-hire', 'Vehicle With Driver Hire', 'Vehicle With Driver Hire services from independent providers.', 'https://picsum.photos/seed/simatu-transport-moving-vehicle-with-driver-hire/900/900', 'Vehicle With Driver Hire', 70::integer),
  ('transport-moving'::text, 'packing-and-relocation-assistance', 'Packing And Relocation Assistance', 'Packing And Relocation Assistance services from independent providers.', 'https://picsum.photos/seed/simatu-transport-moving-packing-and-relocation-assistance/900/900', 'Packing And Relocation Assistance', 80::integer),
  ('kids-family'::text, 'babysitting', 'Babysitting', 'Babysitting services from independent providers.', 'https://picsum.photos/seed/simatu-kids-family-babysitting/900/900', 'Babysitting', 0::integer),
  ('kids-family'::text, 'nanny-services', 'Nanny Services', 'Nanny Services services from independent providers.', 'https://picsum.photos/seed/simatu-kids-family-nanny-services/900/900', 'Nanny Services', 10::integer),
  ('kids-family'::text, 'childcare', 'Childcare', 'Childcare services from independent providers.', 'https://picsum.photos/seed/simatu-kids-family-childcare/900/900', 'Childcare', 20::integer),
  ('kids-family'::text, 'after-school-care', 'After School Care', 'After School Care services from independent providers.', 'https://picsum.photos/seed/simatu-kids-family-after-school-care/900/900', 'After School Care', 30::integer),
  ('kids-family'::text, 'maternity-and-newborn-support', 'Maternity And Newborn Support', 'Maternity And Newborn Support services from independent providers.', 'https://picsum.photos/seed/simatu-kids-family-maternity-and-newborn-support/900/900', 'Maternity And Newborn Support', 40::integer),
  ('kids-family'::text, 'family-assistance', 'Family Assistance', 'Family Assistance services from independent providers.', 'https://picsum.photos/seed/simatu-kids-family-family-assistance/900/900', 'Family Assistance', 50::integer),
  ('kids-family'::text, 'elderly-companionship', 'Elderly Companionship', 'Elderly Companionship services from independent providers.', 'https://picsum.photos/seed/simatu-kids-family-elderly-companionship/900/900', 'Elderly Companionship', 60::integer),
  ('kids-family'::text, 'supervised-activity-services', 'Supervised Activity Services', 'Supervised Activity Services services from independent providers.', 'https://picsum.photos/seed/simatu-kids-family-supervised-activity-services/900/900', 'Supervised Activity Services', 70::integer),
  ('pets-animal-care'::text, 'pet-grooming', 'Pet Grooming', 'Pet Grooming services from independent providers.', 'https://picsum.photos/seed/simatu-pets-animal-care-pet-grooming/900/900', 'Pet Grooming', 0::integer),
  ('pets-animal-care'::text, 'dog-walking', 'Dog Walking', 'Dog Walking services from independent providers.', 'https://picsum.photos/seed/simatu-pets-animal-care-dog-walking/900/900', 'Dog Walking', 10::integer),
  ('pets-animal-care'::text, 'pet-sitting', 'Pet Sitting', 'Pet Sitting services from independent providers.', 'https://picsum.photos/seed/simatu-pets-animal-care-pet-sitting/900/900', 'Pet Sitting', 20::integer),
  ('pets-animal-care'::text, 'pet-training', 'Pet Training', 'Pet Training services from independent providers.', 'https://picsum.photos/seed/simatu-pets-animal-care-pet-training/900/900', 'Pet Training', 30::integer),
  ('pets-animal-care'::text, 'boarding', 'Boarding', 'Boarding services from independent providers.', 'https://picsum.photos/seed/simatu-pets-animal-care-boarding/900/900', 'Boarding', 40::integer),
  ('pets-animal-care'::text, 'animal-transport', 'Animal Transport', 'Animal Transport services from independent providers.', 'https://picsum.photos/seed/simatu-pets-animal-care-animal-transport/900/900', 'Animal Transport', 50::integer),
  ('pets-animal-care'::text, 'licensed-veterinary-services', 'Licensed Veterinary Services', 'Licensed Veterinary Services services from independent providers.', 'https://picsum.photos/seed/simatu-pets-animal-care-licensed-veterinary-services/900/900', 'Licensed Veterinary Services', 60::integer),
  ('pets-animal-care'::text, 'basic-animal-care', 'Basic Animal Care', 'Basic Animal Care services from independent providers.', 'https://picsum.photos/seed/simatu-pets-animal-care-basic-animal-care/900/900', 'Basic Animal Care', 70::integer),
  ('creative-media'::text, 'photography', 'Photography', 'Photography services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-photography/900/900', 'Photography', 0::integer),
  ('creative-media'::text, 'videography', 'Videography', 'Videography services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-videography/900/900', 'Videography', 10::integer),
  ('creative-media'::text, 'editing', 'Editing', 'Editing services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-editing/900/900', 'Editing', 20::integer),
  ('creative-media'::text, 'graphic-design', 'Graphic Design', 'Graphic Design services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-graphic-design/900/900', 'Graphic Design', 30::integer),
  ('creative-media'::text, 'branding', 'Branding', 'Branding services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-branding/900/900', 'Branding', 40::integer),
  ('creative-media'::text, 'illustration', 'Illustration', 'Illustration services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-illustration/900/900', 'Illustration', 50::integer),
  ('creative-media'::text, 'copywriting', 'Copywriting', 'Copywriting services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-copywriting/900/900', 'Copywriting', 60::integer),
  ('creative-media'::text, 'content-production', 'Content Production', 'Content Production services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-content-production/900/900', 'Content Production', 70::integer),
  ('creative-media'::text, 'music-production', 'Music Production', 'Music Production services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-music-production/900/900', 'Music Production', 80::integer),
  ('creative-media'::text, 'voice-over', 'Voice Over', 'Voice Over services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-voice-over/900/900', 'Voice Over', 90::integer),
  ('creative-media'::text, 'animation', 'Animation', 'Animation services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-animation/900/900', 'Animation', 100::integer),
  ('creative-media'::text, 'printing-coordination', 'Printing Coordination', 'Printing Coordination services from independent providers.', 'https://picsum.photos/seed/simatu-creative-media-printing-coordination/900/900', 'Printing Coordination', 110::integer),
  ('cleaning-hygiene'::text, 'home-cleaning', 'Home Cleaning', 'Home Cleaning services from independent providers.', 'https://picsum.photos/seed/simatu-cleaning-hygiene-home-cleaning/900/900', 'Home Cleaning', 0::integer),
  ('cleaning-hygiene'::text, 'office-cleaning', 'Office Cleaning', 'Office Cleaning services from independent providers.', 'https://picsum.photos/seed/simatu-cleaning-hygiene-office-cleaning/900/900', 'Office Cleaning', 10::integer),
  ('cleaning-hygiene'::text, 'deep-cleaning', 'Deep Cleaning', 'Deep Cleaning services from independent providers.', 'https://picsum.photos/seed/simatu-cleaning-hygiene-deep-cleaning/900/900', 'Deep Cleaning', 20::integer),
  ('cleaning-hygiene'::text, 'move-in-move-out-cleaning', 'Move In Move Out Cleaning', 'Move In Move Out Cleaning services from independent providers.', 'https://picsum.photos/seed/simatu-cleaning-hygiene-move-in-move-out-cleaning/900/900', 'Move In Move Out Cleaning', 30::integer),
  ('cleaning-hygiene'::text, 'laundry-and-ironing', 'Laundry And Ironing', 'Laundry And Ironing services from independent providers.', 'https://picsum.photos/seed/simatu-cleaning-hygiene-laundry-and-ironing/900/900', 'Laundry And Ironing', 40::integer),
  ('cleaning-hygiene'::text, 'upholstery-cleaning', 'Upholstery Cleaning', 'Upholstery Cleaning services from independent providers.', 'https://picsum.photos/seed/simatu-cleaning-hygiene-upholstery-cleaning/900/900', 'Upholstery Cleaning', 50::integer),
  ('cleaning-hygiene'::text, 'sanitation', 'Sanitation', 'Sanitation services from independent providers.', 'https://picsum.photos/seed/simatu-cleaning-hygiene-sanitation/900/900', 'Sanitation', 60::integer),
  ('cleaning-hygiene'::text, 'waste-removal', 'Waste Removal', 'Waste Removal services from independent providers.', 'https://picsum.photos/seed/simatu-cleaning-hygiene-waste-removal/900/900', 'Waste Removal', 70::integer),
  ('cleaning-hygiene'::text, 'hygiene-services', 'Hygiene Services', 'Hygiene Services services from independent providers.', 'https://picsum.photos/seed/simatu-cleaning-hygiene-hygiene-services/900/900', 'Hygiene Services', 80::integer),
  ('agriculture-outdoor'::text, 'gardening', 'Gardening', 'Gardening services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-gardening/900/900', 'Gardening', 0::integer),
  ('agriculture-outdoor'::text, 'landscaping', 'Landscaping', 'Landscaping services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-landscaping/900/900', 'Landscaping', 10::integer),
  ('agriculture-outdoor'::text, 'lawn-care', 'Lawn Care', 'Lawn Care services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-lawn-care/900/900', 'Lawn Care', 20::integer),
  ('agriculture-outdoor'::text, 'tree-care', 'Tree Care', 'Tree Care services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-tree-care/900/900', 'Tree Care', 30::integer),
  ('agriculture-outdoor'::text, 'irrigation', 'Irrigation', 'Irrigation services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-irrigation/900/900', 'Irrigation', 40::integer),
  ('agriculture-outdoor'::text, 'fencing', 'Fencing', 'Fencing services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-fencing/900/900', 'Fencing', 50::integer),
  ('agriculture-outdoor'::text, 'farm-labour', 'Farm Labour', 'Farm Labour services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-farm-labour/900/900', 'Farm Labour', 60::integer),
  ('agriculture-outdoor'::text, 'crop-support', 'Crop Support', 'Crop Support services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-crop-support/900/900', 'Crop Support', 70::integer),
  ('agriculture-outdoor'::text, 'outdoor-maintenance', 'Outdoor Maintenance', 'Outdoor Maintenance services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-outdoor-maintenance/900/900', 'Outdoor Maintenance', 80::integer),
  ('agriculture-outdoor'::text, 'agricultural-equipment-operation', 'Agricultural Equipment Operation', 'Agricultural Equipment Operation services from independent providers.', 'https://picsum.photos/seed/simatu-agriculture-outdoor-agricultural-equipment-operation/900/900', 'Agricultural Equipment Operation', 90::integer),
  ('lifestyle-personal-assistance'::text, 'personal-assistant', 'Personal Assistant', 'Personal Assistant services from independent providers.', 'https://picsum.photos/seed/simatu-lifestyle-personal-assistance-personal-assistant/900/900', 'Personal Assistant', 0::integer),
  ('lifestyle-personal-assistance'::text, 'errands', 'Errands', 'Errands services from independent providers.', 'https://picsum.photos/seed/simatu-lifestyle-personal-assistance-errands/900/900', 'Errands', 10::integer),
  ('lifestyle-personal-assistance'::text, 'home-organisation', 'Home Organisation', 'Home Organisation services from independent providers.', 'https://picsum.photos/seed/simatu-lifestyle-personal-assistance-home-organisation/900/900', 'Home Organisation', 20::integer),
  ('lifestyle-personal-assistance'::text, 'concierge', 'Concierge', 'Concierge services from independent providers.', 'https://picsum.photos/seed/simatu-lifestyle-personal-assistance-concierge/900/900', 'Concierge', 30::integer),
  ('lifestyle-personal-assistance'::text, 'event-assistance', 'Event Assistance', 'Event Assistance services from independent providers.', 'https://picsum.photos/seed/simatu-lifestyle-personal-assistance-event-assistance/900/900', 'Event Assistance', 40::integer),
  ('lifestyle-personal-assistance'::text, 'personal-shopping-as-a-service', 'Personal Shopping As A Service', 'Personal Shopping As A Service services from independent providers.', 'https://picsum.photos/seed/simatu-lifestyle-personal-assistance-personal-shopping-as-a-service/900/900', 'Personal Shopping As A Service', 50::integer),
  ('lifestyle-personal-assistance'::text, 'travel-planning', 'Travel Planning', 'Travel Planning services from independent providers.', 'https://picsum.photos/seed/simatu-lifestyle-personal-assistance-travel-planning/900/900', 'Travel Planning', 60::integer),
  ('lifestyle-personal-assistance'::text, 'household-support', 'Household Support', 'Household Support services from independent providers.', 'https://picsum.photos/seed/simatu-lifestyle-personal-assistance-household-support/900/900', 'Household Support', 70::integer),
  ('lifestyle-personal-assistance'::text, 'non-clinical-personal-assistance', 'Non Clinical Personal Assistance', 'Non Clinical Personal Assistance services from independent providers.', 'https://picsum.photos/seed/simatu-lifestyle-personal-assistance-non-clinical-personal-assistance/900/900', 'Non Clinical Personal Assistance', 80::integer)
) AS seed(category_slug, slug, name, description, image_url, image_alt_text, sort_order)
JOIN public.moodboard_categories c ON c.slug=seed.category_slug
ON CONFLICT (category_id, slug) DO UPDATE SET
  name=EXCLUDED.name, description=EXCLUDED.description, image_url=EXCLUDED.image_url,
  image_alt_text=EXCLUDED.image_alt_text, sort_order=EXCLUDED.sort_order, updated_at=now();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('moodboard-media', 'moodboard-media', true, 4194304, ARRAY['image/jpeg','image/jxl'])
ON CONFLICT (id) DO UPDATE SET public=true, file_size_limit=4194304,
  allowed_mime_types=ARRAY['image/jpeg','image/jxl'];
DROP POLICY IF EXISTS moodboard_media_public_read ON storage.objects;
CREATE POLICY moodboard_media_public_read ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id='moodboard-media');
COMMIT;
