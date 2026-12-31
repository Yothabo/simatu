BEGIN;

-- Forward-only retirement of product-shopping Intelligence event types.
-- The original 001 migration is historical and is intentionally not rewritten.
ALTER TABLE intelligence.events
  DROP CONSTRAINT IF EXISTS events_event_type_check;

ALTER TABLE intelligence.events
  ADD CONSTRAINT events_event_type_check
  CHECK (event_type IN (
    'discovery.category_viewed',
    'discovery.subcategory_viewed',
    'service.viewed',
    'service.search_submitted'
  ));

COMMENT ON TABLE intelligence.events IS
  'Allowlisted service-discovery telemetry only. No customer profile, commerce, booking or payment events.';

COMMIT;
