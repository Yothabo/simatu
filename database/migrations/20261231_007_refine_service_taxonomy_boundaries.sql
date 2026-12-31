-- Clarify service boundaries and customer-facing labels across the canonical taxonomy.
-- These are provider-performed services; no goods or product-selling categories are introduced.

BEGIN;

UPDATE public.moodboard_subcategories AS subcategory
SET name = changes.name,
    description = changes.description,
    image_alt_text = changes.name,
    updated_at = now()
FROM public.moodboard_categories AS category
JOIN (VALUES
  ('beauty-grooming', 'massage-and-beauty-therapy', 'Beauty Therapy',
   'Non-clinical beauty therapy treatments provided by a qualified beauty practitioner.'),
  ('african-traditional', 'cultural-event-services', 'Cultural Ceremony Services',
   'Specialist support for traditional and cultural ceremonies.'),
  ('technology-digital', 'digital-setup-and-training', 'Device & Software Setup',
   'Installation, configuration and troubleshooting of devices and software.'),
  ('events-entertainment', 'coordination', 'Event Coordination',
   'Coordination of event schedules, suppliers and on-the-day logistics.'),
  ('events-entertainment', 'dj-services', 'DJ Services',
   'Music selection and DJ performance for events and private functions.'),
  ('events-entertainment', 'mc-and-hosting', 'MC & Hosting',
   'Event hosting, announcements and programme facilitation.'),
  ('pets-animal-care', 'boarding', 'Pet Boarding',
   'Short- and long-term supervised boarding for pets.'),
  ('pets-animal-care', 'basic-animal-care', 'General Pet Care',
   'Everyday non-veterinary care and assistance for household pets.'),
  ('agriculture-outdoor', 'fencing', 'Farm Fencing',
   'Installation and repair of fencing for farms, livestock and agricultural land.'),
  ('agriculture-outdoor', 'crop-support', 'Crop Care Services',
   'Field support, crop monitoring and seasonal crop-care services.'),
  ('creative-media', 'printing-coordination', 'Print Production Coordination',
   'Coordination of client print specifications, suppliers and production.'),
  ('lifestyle-personal-assistance', 'personal-shopping-as-a-service', 'Personal Shopping Assistance',
   'A provider sources and purchases requested items on a client’s behalf.')
) AS changes(category_slug, subcategory_slug, name, description)
  ON category.slug = changes.category_slug
WHERE subcategory.category_id = category.id
  AND subcategory.slug = changes.subcategory_slug;

COMMIT;
