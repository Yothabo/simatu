BEGIN;

-- Synthetic customer directory records are deliberately separate from authenticated
-- customer_accounts. Test fixtures must never fabricate auth.users identities.
CREATE TABLE IF NOT EXISTS public.marketplace_test_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name TEXT NOT NULL CHECK (length(btrim(display_name)) BETWEEN 2 AND 120),
  email TEXT NOT NULL CHECK (email ~* '^[^@[:space:]]+@example[.]invalid$'),
  phone TEXT,
  test_batch_id TEXT NOT NULL CHECK (test_batch_id = 'marketplace-payment-simulation'),
  is_test_data BOOLEAN NOT NULL DEFAULT TRUE CHECK (is_test_data IS TRUE),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT marketplace_test_customers_email_batch_unique UNIQUE (email, test_batch_id)
);

CREATE TABLE IF NOT EXISTS public.provider_service_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_number TEXT NOT NULL UNIQUE,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
  service_id UUID NOT NULL,
  test_customer_id UUID REFERENCES public.marketplace_test_customers(id) ON DELETE RESTRICT,
  customer_account_id UUID REFERENCES public.customer_accounts(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL CHECK (length(btrim(customer_name)) BETWEEN 2 AND 120),
  customer_email TEXT,
  customer_phone TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
  status TEXT NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested','confirmed','in_progress','completed','cancelled','declined','no_show')),
  amount_minor BIGINT CHECK (amount_minor IS NULL OR amount_minor >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  customer_note TEXT CHECK (customer_note IS NULL OR length(customer_note) <= 2000),
  internal_note TEXT CHECK (internal_note IS NULL OR length(internal_note) <= 2000),
  is_test_data BOOLEAN NOT NULL DEFAULT FALSE,
  test_batch_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT provider_service_bookings_time_valid CHECK (ends_at > starts_at),
  CONSTRAINT provider_service_bookings_test_identity_valid CHECK (
    (is_test_data IS TRUE AND test_customer_id IS NOT NULL
      AND customer_account_id IS NULL
      AND test_batch_id = 'marketplace-payment-simulation')
    OR
    (is_test_data IS FALSE AND test_customer_id IS NULL AND test_batch_id IS NULL)
  ),
  CONSTRAINT provider_service_bookings_service_store_fkey
    FOREIGN KEY (service_id, store_id)
    REFERENCES public.provider_services(id, store_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS provider_service_bookings_store_schedule_idx
  ON public.provider_service_bookings(store_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS provider_service_bookings_store_status_idx
  ON public.provider_service_bookings(store_id, status, starts_at DESC);
CREATE INDEX IF NOT EXISTS provider_service_bookings_service_schedule_idx
  ON public.provider_service_bookings(service_id, starts_at);

ALTER TABLE public.marketplace_test_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_service_bookings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_test_customers
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.provider_service_bookings
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.marketplace_test_customers IS
  'Synthetic-only customer directory for isolated Beta screen/workflow testing. Not linked to auth.users and never a real customer account.';
COMMENT ON TABLE public.provider_service_bookings IS
  'Provider-owned service booking lifecycle. Test bookings require an isolated marketplace_test_customers identity and the fixed test batch; live bookings cannot reference synthetic customers.';

COMMIT;