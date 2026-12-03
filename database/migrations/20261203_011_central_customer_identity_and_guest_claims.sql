BEGIN;
CREATE TABLE public.customer_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active','suspended','deactivated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE public.customer_profiles (
  customer_id UUID PRIMARY KEY REFERENCES public.customer_accounts(id) ON DELETE RESTRICT,
  display_name TEXT,
  preferred_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (display_name IS NULL OR length(trim(display_name)) BETWEEN 1 AND 120),
  CHECK (preferred_name IS NULL OR length(trim(preferred_name)) BETWEEN 1 AND 80)
);
CREATE TABLE public.customer_consent_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customer_accounts(id) ON DELETE RESTRICT,
  store_id UUID REFERENCES public.stores(id) ON DELETE RESTRICT,
  purpose TEXT NOT NULL CHECK (purpose IN ('platform_marketing','store_marketing','service_updates')),
  channel TEXT NOT NULL CHECK (channel IN ('email','sms','whatsapp','push')),
  decision TEXT NOT NULL CHECK (decision IN ('granted','withdrawn','declined')),
  collection_source TEXT NOT NULL CHECK (length(trim(collection_source)) BETWEEN 1 AND 80),
  notice_version TEXT CHECK (notice_version IS NULL OR length(notice_version) <= 80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((purpose = 'store_marketing' AND store_id IS NOT NULL) OR (purpose <> 'store_marketing' AND store_id IS NULL))
);
CREATE INDEX customer_consent_events_customer_idx ON public.customer_consent_events(customer_id, created_at DESC);
CREATE INDEX customer_consent_events_store_idx ON public.customer_consent_events(store_id, created_at DESC) WHERE store_id IS NOT NULL;

ALTER TABLE public.marketplace_orders
  ADD COLUMN customer_id UUID REFERENCES public.customer_accounts(id) ON DELETE RESTRICT,
  ADD COLUMN customer_linked_at TIMESTAMPTZ;
CREATE INDEX marketplace_orders_customer_history_idx
  ON public.marketplace_orders(customer_id, created_at DESC) WHERE customer_id IS NOT NULL;

CREATE TABLE public.customer_transaction_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customer_accounts(id) ON DELETE RESTRICT,
  auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  marketplace_order_id UUID NOT NULL UNIQUE REFERENCES public.marketplace_orders(id) ON DELETE RESTRICT,
  claim_method TEXT NOT NULL DEFAULT 'verified_phone_and_order_reference'
    CHECK (claim_method = 'verified_phone_and_order_reference'),
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX customer_transaction_claims_customer_idx
  ON public.customer_transaction_claims(customer_id, claimed_at DESC);

CREATE OR REPLACE FUNCTION public.guard_marketplace_order_customer_link()
RETURNS TRIGGER LANGUAGE plpgsql AS $function$
BEGIN
  IF OLD.customer_id IS NOT NULL AND NEW.customer_id IS DISTINCT FROM OLD.customer_id THEN
    RAISE EXCEPTION 'Marketplace order customer ownership is immutable.' USING ERRCODE = '23514';
  END IF;
  IF OLD.customer_id IS NULL AND NEW.customer_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.customer_accounts ca WHERE ca.id = NEW.customer_id AND ca.account_status = 'active') THEN
      RAISE EXCEPTION 'An active customer account is required.' USING ERRCODE = '23503';
    END IF;
    NEW.customer_linked_at := COALESCE(NEW.customer_linked_at, NOW());
  END IF;
  RETURN NEW;
END;
$function$;
CREATE TRIGGER marketplace_orders_customer_link_guard
  BEFORE UPDATE OF customer_id ON public.marketplace_orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_marketplace_order_customer_link();

ALTER TABLE public.customer_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_consent_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_transaction_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.customer_accounts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.customer_profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.customer_consent_events FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.customer_transaction_claims FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.customer_accounts IS 'Central Simatu customer identity linked to Supabase Auth; never store-owned.';
COMMENT ON TABLE public.customer_profiles IS 'Minimal optional customer profile data; credentials remain in Supabase Auth.';
COMMENT ON TABLE public.customer_consent_events IS 'Append-only purpose- and scope-specific consent evidence; account activation does not grant marketing consent.';
COMMENT ON TABLE public.customer_transaction_claims IS 'Audit trail for guest marketplace transactions linked after verified customer phone authentication.';
COMMENT ON COLUMN public.marketplace_orders.customer_id IS 'Nullable central customer reference. NULL means this remains a guest transaction.';
COMMIT;
