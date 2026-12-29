BEGIN;

CREATE TABLE private.marketplace_checkout_idempotency (
  idempotency_key uuid PRIMARY KEY,
  request_fingerprint text NOT NULL
    CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
  order_id uuid NOT NULL UNIQUE
    REFERENCES public.marketplace_orders(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE private.marketplace_checkout_idempotency
  ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.marketplace_checkout_idempotency
  FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE private.marketplace_checkout_idempotency
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE private.marketplace_checkout_idempotency
  TO postgres;

COMMENT ON TABLE private.marketplace_checkout_idempotency IS
  'Private checkout request deduplication records. One idempotency key maps to one immutable request fingerprint and one marketplace order.';

COMMIT;
