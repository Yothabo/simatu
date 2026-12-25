BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'intelligence_ingest') THEN
    EXECUTE 'CREATE ROLE intelligence_ingest LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS';
  ELSE
    ALTER ROLE intelligence_ingest LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS intelligence AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA intelligence FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA intelligence TO intelligence_ingest;

CREATE TABLE IF NOT EXISTS intelligence.events (
  event_id uuid NOT NULL,
  source text NOT NULL CHECK (source ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  event_type text NOT NULL CHECK (event_type IN (
    'discovery.category_viewed',
    'discovery.subcategory_viewed',
    'catalogue.product_viewed',
    'catalogue.service_viewed',
    'cart.item_added',
    'cart.item_removed',
    'checkout.started',
    'checkout.abandoned',
    'order.created',
    'order.paid',
    'order.cancelled',
    'inventory.availability_changed'
  )),
  schema_version smallint NOT NULL CHECK (schema_version = 1),
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  correlation_id uuid NOT NULL,
  session_key uuid,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  processing_status text NOT NULL DEFAULT 'pending'
    CHECK (processing_status IN ('pending', 'processing', 'processed', 'retry', 'dead_lettered')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  processed_at timestamptz,
  last_error_code text,
  PRIMARY KEY (source, event_id)
);

CREATE INDEX IF NOT EXISTS intelligence_events_pending_idx
  ON intelligence.events (next_attempt_at, received_at)
  WHERE processing_status IN ('pending', 'retry');

CREATE INDEX IF NOT EXISTS intelligence_events_correlation_idx
  ON intelligence.events (correlation_id);

CREATE INDEX IF NOT EXISTS intelligence_events_retention_idx
  ON intelligence.events (received_at);

ALTER TABLE intelligence.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence.events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS intelligence_ingest_select ON intelligence.events;
CREATE POLICY intelligence_ingest_select
  ON intelligence.events
  FOR SELECT
  TO intelligence_ingest
  USING (true);

DROP POLICY IF EXISTS intelligence_ingest_insert ON intelligence.events;
CREATE POLICY intelligence_ingest_insert
  ON intelligence.events
  FOR INSERT
  TO intelligence_ingest
  WITH CHECK (true);

REVOKE ALL ON ALL TABLES IN SCHEMA intelligence FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON intelligence.events TO intelligence_ingest;

COMMIT;
