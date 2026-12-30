BEGIN;

-- SIM-052: provider-funded commission subledger. This migration is source-only;
-- it is not applied to any hosted database by this task.
ALTER TABLE public.provider_service_bookings
  ADD COLUMN IF NOT EXISTS commission_policy_id_snapshot UUID
    REFERENCES public.provider_commission_policies(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS commission_amount_minor_snapshot BIGINT
    CHECK (commission_amount_minor_snapshot IS NULL OR commission_amount_minor_snapshot >= 0),
  ADD COLUMN IF NOT EXISTS provider_net_minor_snapshot BIGINT
    CHECK (provider_net_minor_snapshot IS NULL OR provider_net_minor_snapshot >= 0);

CREATE TABLE IF NOT EXISTS public.provider_commission_policy_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES public.provider_commission_policies(id) ON DELETE RESTRICT,
  approval_status TEXT NOT NULL CHECK (approval_status IN ('approved', 'revoked')),
  submitted_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  approved_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  approval_note TEXT,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (policy_id, id),
  CONSTRAINT provider_commission_policy_separation_of_duties
    CHECK (submitted_by IS NULL OR submitted_by <> approved_by)
);
CREATE UNIQUE INDEX IF NOT EXISTS provider_commission_policy_one_approval_idx
  ON public.provider_commission_policy_approvals(policy_id)
  WHERE approval_status = 'approved';

CREATE TABLE IF NOT EXISTS public.provider_commission_accounts (
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  available_minor BIGINT NOT NULL DEFAULT 0 CHECK (available_minor >= 0),
  held_minor BIGINT NOT NULL DEFAULT 0 CHECK (held_minor >= 0),
  captured_minor BIGINT NOT NULL DEFAULT 0 CHECK (captured_minor >= 0),
  version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (provider_id, currency_code)
);

CREATE TABLE IF NOT EXISTS public.provider_commission_journal_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  source_type TEXT NOT NULL CHECK (source_type IN (
    'topup', 'booking_hold', 'booking_capture', 'booking_release',
    'adjustment', 'reversal', 'fee', 'settlement', 'internal_allocation'
  )),
  source_id UUID,
  idempotency_key TEXT NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 180),
  description TEXT NOT NULL CHECK (length(btrim(description)) BETWEEN 2 AND 240),
  reverses_transaction_id UUID REFERENCES public.provider_commission_journal_transactions(id) ON DELETE RESTRICT,
  actor_admin_id UUID REFERENCES public.admins(id) ON DELETE RESTRICT,
  CONSTRAINT provider_commission_reversal_reference_valid CHECK (
    (source_type='reversal' AND reverses_transaction_id IS NOT NULL)
    OR (source_type<>'reversal' AND reverses_transaction_id IS NULL)
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS provider_commission_journal_provider_created_idx
  ON public.provider_commission_journal_transactions(provider_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS provider_commission_journal_single_reversal_idx
  ON public.provider_commission_journal_transactions(reverses_transaction_id)
  WHERE reverses_transaction_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.provider_commission_journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES public.provider_commission_journal_transactions(id) ON DELETE RESTRICT,
  account_code TEXT NOT NULL CHECK (account_code IN (
    'provider_available', 'provider_held', 'platform_commission_clearing',
    'external_funding_clearing', 'provider_adjustment'
  )),
  debit_minor BIGINT NOT NULL DEFAULT 0 CHECK (debit_minor >= 0),
  credit_minor BIGINT NOT NULL DEFAULT 0 CHECK (credit_minor >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT provider_commission_journal_entry_one_side
    CHECK ((debit_minor > 0 AND credit_minor = 0) OR (credit_minor > 0 AND debit_minor = 0))
);
CREATE INDEX IF NOT EXISTS provider_commission_journal_entries_transaction_idx
  ON public.provider_commission_journal_entries(transaction_id);

CREATE TABLE IF NOT EXISTS public.provider_commission_obligations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES public.provider_service_bookings(id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  policy_id UUID NOT NULL REFERENCES public.provider_commission_policies(id) ON DELETE RESTRICT,
  policy_approval_id UUID NOT NULL REFERENCES public.provider_commission_policy_approvals(id) ON DELETE RESTRICT,
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  gross_amount_minor BIGINT NOT NULL CHECK (gross_amount_minor >= 0),
  commission_basis_points INTEGER NOT NULL CHECK (commission_basis_points BETWEEN 0 AND 10000),
  commission_amount_minor BIGINT NOT NULL CHECK (commission_amount_minor >= 0),
  provider_net_minor BIGINT NOT NULL CHECK (provider_net_minor >= 0),
  obligation_status TEXT NOT NULL CHECK (obligation_status IN ('held', 'captured', 'released', 'no_charge')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  captured_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ,
  CONSTRAINT provider_commission_obligation_amounts_valid
    CHECK (gross_amount_minor = commission_amount_minor + provider_net_minor),
  CONSTRAINT provider_commission_obligation_lifecycle_valid CHECK (
    (obligation_status = 'held' AND captured_at IS NULL AND released_at IS NULL)
    OR (obligation_status = 'captured' AND captured_at IS NOT NULL AND released_at IS NULL)
    OR (obligation_status = 'released' AND captured_at IS NULL AND released_at IS NOT NULL)
    OR (obligation_status = 'reversed' AND captured_at IS NOT NULL AND released_at IS NOT NULL)
    OR (obligation_status = 'no_charge' AND commission_amount_minor = 0 AND captured_at IS NULL AND released_at IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.provider_commission_topups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  bank_reference TEXT NOT NULL CHECK (length(btrim(bank_reference)) BETWEEN 4 AND 160),
  evidence_reference TEXT NOT NULL CHECK (length(btrim(evidence_reference)) BETWEEN 4 AND 500),
  submitted_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  verified_by UUID REFERENCES public.admins(id) ON DELETE RESTRICT,
  topup_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (topup_status IN ('pending', 'verified', 'rejected', 'posted')),
  journal_transaction_id UUID REFERENCES public.provider_commission_journal_transactions(id) ON DELETE RESTRICT,
  verification_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  posted_at TIMESTAMPTZ,
  CONSTRAINT provider_commission_topup_separation_of_duties
    CHECK (verified_by IS NULL OR verified_by::text <> submitted_by::text),
  CONSTRAINT provider_commission_topup_posting_state CHECK (
    (topup_status = 'posted' AND journal_transaction_id IS NOT NULL AND posted_at IS NOT NULL)
    OR (topup_status <> 'posted' AND journal_transaction_id IS NULL AND posted_at IS NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS provider_commission_topup_bank_reference_idx
  ON public.provider_commission_topups(bank_reference);

CREATE TABLE IF NOT EXISTS public.provider_commission_allocation_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  config_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (config_status IN ('draft', 'approved', 'active', 'retired')),
  infrastructure_operations_bps INTEGER CHECK (infrastructure_operations_bps BETWEEN 0 AND 10000),
  discovery_acquisition_bps INTEGER CHECK (discovery_acquisition_bps BETWEEN 0 AND 10000),
  community_investment_bps INTEGER CHECK (community_investment_bps BETWEEN 0 AND 10000),
  promotions_benefits_bps INTEGER CHECK (promotions_benefits_bps BETWEEN 0 AND 10000),
  retained_operating_bps INTEGER CHECK (retained_operating_bps BETWEEN 0 AND 10000),
  created_by UUID REFERENCES public.admins(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.admins(id) ON DELETE RESTRICT,
  effective_from TIMESTAMPTZ,
  effective_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ,
  CONSTRAINT provider_commission_allocation_total_valid CHECK (
    config_status NOT IN ('approved', 'active')
    OR (
      infrastructure_operations_bps IS NOT NULL
      AND discovery_acquisition_bps IS NOT NULL
      AND community_investment_bps IS NOT NULL
      AND promotions_benefits_bps IS NOT NULL
      AND retained_operating_bps IS NOT NULL
      AND infrastructure_operations_bps + discovery_acquisition_bps
        + community_investment_bps + promotions_benefits_bps
        + retained_operating_bps = 10000
      AND approved_by IS NOT NULL AND approved_at IS NOT NULL
      AND effective_from IS NOT NULL
    )
  ),
  CONSTRAINT provider_commission_allocation_dates_valid CHECK (
    effective_until IS NULL OR (effective_from IS NOT NULL AND effective_until > effective_from)
  ),
  CONSTRAINT provider_commission_allocation_separation_of_duties
    CHECK (created_by IS NULL OR approved_by IS NULL OR created_by <> approved_by)
);
CREATE UNIQUE INDEX IF NOT EXISTS provider_commission_allocation_one_active_idx
  ON public.provider_commission_allocation_configs ((config_status))
  WHERE config_status = 'active';

CREATE TABLE IF NOT EXISTS public.provider_commission_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  capture_transaction_id UUID NOT NULL REFERENCES public.provider_commission_journal_transactions(id) ON DELETE RESTRICT,
  config_id UUID NOT NULL REFERENCES public.provider_commission_allocation_configs(id) ON DELETE RESTRICT,
  cost_centre TEXT NOT NULL CHECK (cost_centre IN (
    'infrastructure_operations', 'discovery_acquisition',
    'community_investment', 'promotions_benefits', 'retained_operating'
  )),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (capture_transaction_id, cost_centre)
);

CREATE TABLE IF NOT EXISTS public.provider_commission_internal_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cost_centre TEXT NOT NULL CHECK (cost_centre IN (
    'infrastructure_operations', 'discovery_acquisition',
    'community_investment', 'promotions_benefits', 'retained_operating'
  )),
  vendor_name TEXT NOT NULL CHECK (length(btrim(vendor_name)) BETWEEN 2 AND 160),
  description TEXT NOT NULL CHECK (length(btrim(description)) BETWEEN 2 AND 500),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  incurred_on DATE NOT NULL,
  evidence_reference TEXT NOT NULL CHECK (length(btrim(evidence_reference)) BETWEEN 4 AND 500),
  recorded_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.provider_commission_internal_cost_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cost_id UUID NOT NULL UNIQUE REFERENCES public.provider_commission_internal_costs(id) ON DELETE RESTRICT,
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected')),
  recorded_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  reviewed_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  approval_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT provider_commission_internal_cost_approval_separation CHECK (recorded_by <> reviewed_by)
);

CREATE TABLE IF NOT EXISTS public.provider_commission_community_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_type TEXT NOT NULL CHECK (movement_type IN ('inflow', 'outflow')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  programme_name TEXT NOT NULL CHECK (length(btrim(programme_name)) BETWEEN 2 AND 160),
  recipient_or_supplier TEXT NOT NULL CHECK (length(btrim(recipient_or_supplier)) BETWEEN 2 AND 160),
  purpose TEXT NOT NULL CHECK (length(btrim(purpose)) BETWEEN 2 AND 500),
  evidence_reference TEXT NOT NULL CHECK (length(btrim(evidence_reference)) BETWEEN 4 AND 500),
  recorded_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.provider_commission_community_movement_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_id UUID NOT NULL UNIQUE REFERENCES public.provider_commission_community_movements(id) ON DELETE RESTRICT,
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected')),
  recorded_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  reviewed_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  approval_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT provider_commission_community_approval_separation CHECK (recorded_by <> reviewed_by)
);

CREATE TABLE IF NOT EXISTS public.provider_commission_adjustment_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  adjustment_direction TEXT NOT NULL CHECK (adjustment_direction IN ('credit','debit')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code='ZAR'),
  reason TEXT NOT NULL CHECK (length(btrim(reason)) BETWEEN 8 AND 1000),
  evidence_reference TEXT NOT NULL CHECK (length(btrim(evidence_reference)) BETWEEN 4 AND 500),
  requested_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.provider_commission_adjustment_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL UNIQUE REFERENCES public.provider_commission_adjustment_requests(id) ON DELETE RESTRICT,
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected')),
  requested_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  reviewed_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  approval_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT provider_commission_adjustment_separation CHECK (requested_by <> reviewed_by)
);
CREATE TABLE IF NOT EXISTS public.provider_commission_adjustment_postings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL UNIQUE REFERENCES public.provider_commission_adjustment_requests(id) ON DELETE RESTRICT,
  journal_transaction_id UUID NOT NULL UNIQUE REFERENCES public.provider_commission_journal_transactions(id) ON DELETE RESTRICT,
  posted_by UUID NOT NULL REFERENCES public.admins(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.provider_commission_controls (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  live_topups_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  legal_review_approved BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO public.provider_commission_controls(id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.provider_commission_statements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  journal_cutoff_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  supersedes_statement_id UUID REFERENCES public.provider_commission_statements(id) ON DELETE RESTRICT,
  currency_code CHAR(3) NOT NULL DEFAULT 'ZAR' CHECK (currency_code = 'ZAR'),
  opening_available_minor BIGINT NOT NULL,
  closing_available_minor BIGINT NOT NULL,
  opening_held_minor BIGINT NOT NULL,
  closing_held_minor BIGINT NOT NULL,
  booking_count INTEGER NOT NULL DEFAULT 0 CHECK (booking_count >= 0),
  gross_service_value_minor BIGINT NOT NULL DEFAULT 0 CHECK (gross_service_value_minor >= 0),
  commission_captured_minor BIGINT NOT NULL DEFAULT 0 CHECK (commission_captured_minor >= 0),
  commission_held_minor BIGINT NOT NULL DEFAULT 0 CHECK (commission_held_minor >= 0),
  commission_released_minor BIGINT NOT NULL DEFAULT 0 CHECK (commission_released_minor >= 0),
  verified_topups_minor BIGINT NOT NULL DEFAULT 0 CHECK (verified_topups_minor >= 0),
  high_level_allocations JSONB NOT NULL DEFAULT '{}'::jsonb,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  issued_by UUID REFERENCES public.admins(id) ON DELETE RESTRICT,
  UNIQUE (provider_id, period_start, period_end, version),
  CONSTRAINT provider_commission_statement_period_valid CHECK (period_end > period_start)
);
CREATE INDEX IF NOT EXISTS provider_commission_statements_provider_period_idx
  ON public.provider_commission_statements(provider_id, period_start DESC);

CREATE TABLE IF NOT EXISTS public.provider_commission_statement_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  statement_id UUID NOT NULL REFERENCES public.provider_commission_statements(id) ON DELETE RESTRICT,
  line_type TEXT NOT NULL CHECK (line_type IN (
    'booking_commission', 'hold', 'release', 'capture', 'verified_topup', 'allocation', 'adjustment'
  )),
  source_id UUID,
  description TEXT NOT NULL CHECK (length(btrim(description)) BETWEEN 2 AND 240),
  amount_minor BIGINT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS provider_commission_statement_lines_statement_idx
  ON public.provider_commission_statement_lines(statement_id, created_at);

CREATE OR REPLACE FUNCTION public.reject_provider_commission_ledger_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $function$
BEGIN
  RAISE EXCEPTION 'Posted provider commission financial records are immutable; post a linked reversal or adjustment.'
    USING ERRCODE = '55000';
END;
$function$;

DROP TRIGGER IF EXISTS provider_commission_journal_transactions_immutable ON public.provider_commission_journal_transactions;
CREATE TRIGGER provider_commission_journal_transactions_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_journal_transactions
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_journal_entries_immutable ON public.provider_commission_journal_entries;
CREATE TRIGGER provider_commission_journal_entries_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_journal_entries
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_obligations_immutable ON public.provider_commission_obligations;
CREATE TRIGGER provider_commission_obligations_immutable
BEFORE DELETE ON public.provider_commission_obligations
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_allocations_immutable ON public.provider_commission_allocations;
CREATE TRIGGER provider_commission_allocations_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_allocations
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_statements_immutable ON public.provider_commission_statements;
CREATE TRIGGER provider_commission_statements_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_statements
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_statement_lines_immutable ON public.provider_commission_statement_lines;
CREATE TRIGGER provider_commission_statement_lines_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_statement_lines
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();



CREATE OR REPLACE FUNCTION public.protect_approved_provider_commission_policy()
RETURNS TRIGGER LANGUAGE plpgsql AS $function$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.provider_commission_policy_approvals a
    WHERE a.policy_id=OLD.id AND a.approval_status='approved'
  ) AND (
    NEW.id IS DISTINCT FROM OLD.id
    OR NEW.policy_name IS DISTINCT FROM OLD.policy_name
    OR NEW.commission_basis_points IS DISTINCT FROM OLD.commission_basis_points
    OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
    OR NEW.effective_until IS DISTINCT FROM OLD.effective_until
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
  ) THEN
    RAISE EXCEPTION 'Approved commission policy terms are immutable; create a new policy version.'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS provider_commission_policy_terms_guard ON public.provider_commission_policies;
CREATE TRIGGER provider_commission_policy_terms_guard
BEFORE UPDATE ON public.provider_commission_policies
FOR EACH ROW EXECUTE FUNCTION public.protect_approved_provider_commission_policy();

CREATE OR REPLACE FUNCTION public.protect_provider_commission_obligation_snapshot()
RETURNS TRIGGER LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.booking_id IS DISTINCT FROM OLD.booking_id
    OR NEW.provider_id IS DISTINCT FROM OLD.provider_id
    OR NEW.policy_id IS DISTINCT FROM OLD.policy_id
    OR NEW.policy_approval_id IS DISTINCT FROM OLD.policy_approval_id
    OR NEW.currency_code IS DISTINCT FROM OLD.currency_code
    OR NEW.gross_amount_minor IS DISTINCT FROM OLD.gross_amount_minor
    OR NEW.commission_basis_points IS DISTINCT FROM OLD.commission_basis_points
    OR NEW.commission_amount_minor IS DISTINCT FROM OLD.commission_amount_minor
    OR NEW.provider_net_minor IS DISTINCT FROM OLD.provider_net_minor
    OR NOT (
      (OLD.obligation_status='held' AND NEW.obligation_status IN ('captured','released'))
      OR (OLD.obligation_status='captured' AND NEW.obligation_status='reversed')
    ) THEN
    RAISE EXCEPTION 'Commission obligation snapshots are immutable; only valid lifecycle transitions are permitted.'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS provider_commission_obligation_snapshot_guard ON public.provider_commission_obligations;
CREATE TRIGGER provider_commission_obligation_snapshot_guard
BEFORE UPDATE ON public.provider_commission_obligations
FOR EACH ROW EXECUTE FUNCTION public.protect_provider_commission_obligation_snapshot();

DROP TRIGGER IF EXISTS provider_commission_policy_approvals_immutable ON public.provider_commission_policy_approvals;
CREATE TRIGGER provider_commission_policy_approvals_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_policy_approvals
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_internal_costs_immutable ON public.provider_commission_internal_costs;
CREATE TRIGGER provider_commission_internal_costs_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_internal_costs
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_internal_cost_approvals_immutable ON public.provider_commission_internal_cost_approvals;
CREATE TRIGGER provider_commission_internal_cost_approvals_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_internal_cost_approvals
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_community_movement_approvals_immutable ON public.provider_commission_community_movement_approvals;
CREATE TRIGGER provider_commission_community_movement_approvals_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_community_movement_approvals
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_adjustment_requests_immutable ON public.provider_commission_adjustment_requests;
CREATE TRIGGER provider_commission_adjustment_requests_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_adjustment_requests
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_adjustment_approvals_immutable ON public.provider_commission_adjustment_approvals;
CREATE TRIGGER provider_commission_adjustment_approvals_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_adjustment_approvals
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_adjustment_postings_immutable ON public.provider_commission_adjustment_postings;
CREATE TRIGGER provider_commission_adjustment_postings_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_adjustment_postings
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();
DROP TRIGGER IF EXISTS provider_commission_community_movements_immutable ON public.provider_commission_community_movements;
CREATE TRIGGER provider_commission_community_movements_immutable
BEFORE UPDATE OR DELETE ON public.provider_commission_community_movements
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();

CREATE OR REPLACE FUNCTION public.protect_provider_commission_topup()
RETURNS TRIGGER LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.provider_id IS DISTINCT FROM OLD.provider_id
    OR NEW.amount_minor IS DISTINCT FROM OLD.amount_minor
    OR NEW.currency_code IS DISTINCT FROM OLD.currency_code
    OR NEW.bank_reference IS DISTINCT FROM OLD.bank_reference
    OR NEW.evidence_reference IS DISTINCT FROM OLD.evidence_reference
    OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NOT (
      (OLD.topup_status='pending' AND NEW.topup_status IN ('verified','rejected'))
      OR (OLD.topup_status='verified' AND NEW.topup_status='posted')
    ) THEN
    RAISE EXCEPTION 'Provider top-up evidence is immutable; only verified state transitions are permitted.'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS provider_commission_topup_guard ON public.provider_commission_topups;
CREATE TRIGGER provider_commission_topup_guard
BEFORE UPDATE ON public.provider_commission_topups
FOR EACH ROW EXECUTE FUNCTION public.protect_provider_commission_topup();


CREATE OR REPLACE FUNCTION public.protect_provider_commission_allocation_config()
RETURNS TRIGGER LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.infrastructure_operations_bps IS DISTINCT FROM OLD.infrastructure_operations_bps
    OR NEW.discovery_acquisition_bps IS DISTINCT FROM OLD.discovery_acquisition_bps
    OR NEW.community_investment_bps IS DISTINCT FROM OLD.community_investment_bps
    OR NEW.promotions_benefits_bps IS DISTINCT FROM OLD.promotions_benefits_bps
    OR NEW.retained_operating_bps IS DISTINCT FROM OLD.retained_operating_bps
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NOT (
      (OLD.config_status='draft' AND NEW.config_status='approved')
      OR (OLD.config_status='approved' AND NEW.config_status='active')
      OR (OLD.config_status='active' AND NEW.config_status='retired')
    )
    OR (OLD.config_status <> 'draft' AND (
      NEW.approved_by IS DISTINCT FROM OLD.approved_by
      OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
      OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
      OR NEW.effective_until IS DISTINCT FROM OLD.effective_until
    )) THEN
    RAISE EXCEPTION 'Approved commission allocation percentages and approval evidence are immutable.'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS provider_commission_allocation_config_guard ON public.provider_commission_allocation_configs;
CREATE TRIGGER provider_commission_allocation_config_guard
BEFORE UPDATE ON public.provider_commission_allocation_configs
FOR EACH ROW EXECUTE FUNCTION public.protect_provider_commission_allocation_config();
DROP TRIGGER IF EXISTS provider_commission_topups_immutable_delete ON public.provider_commission_topups;
CREATE TRIGGER provider_commission_topups_immutable_delete
BEFORE DELETE ON public.provider_commission_topups
FOR EACH ROW EXECUTE FUNCTION public.reject_provider_commission_ledger_mutation();

CREATE OR REPLACE FUNCTION public.assert_provider_commission_journal_balanced()
RETURNS TRIGGER LANGUAGE plpgsql AS $function$
DECLARE
  v_debits NUMERIC;
  v_credits NUMERIC;
  v_count INTEGER;
BEGIN
  SELECT COUNT(*), COALESCE(SUM(debit_minor), 0), COALESCE(SUM(credit_minor), 0)
    INTO v_count, v_debits, v_credits
  FROM public.provider_commission_journal_entries
  WHERE transaction_id = NEW.id;
  IF v_count < 2 OR v_debits <> v_credits THEN
    RAISE EXCEPTION 'Provider commission journal transaction % is not balanced.', NEW.id
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$function$;
DROP TRIGGER IF EXISTS provider_commission_journal_balanced ON public.provider_commission_journal_transactions;
CREATE CONSTRAINT TRIGGER provider_commission_journal_balanced
AFTER INSERT ON public.provider_commission_journal_transactions
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.assert_provider_commission_journal_balanced();

CREATE OR REPLACE FUNCTION public.post_provider_commission_journal(
  p_provider_id UUID,
  p_source_type TEXT,
  p_source_id UUID,
  p_idempotency_key TEXT,
  p_description TEXT,
  p_entries JSONB,
  p_actor_admin_id UUID DEFAULT NULL,
  p_reverses_transaction_id UUID DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_transaction_id UUID;
  v_debits NUMERIC;
  v_credits NUMERIC;
  v_count INTEGER;
  v_existing_source_type TEXT;
  v_existing_source_id UUID;
  v_existing_description TEXT;
  v_existing_reverses_transaction_id UUID;
  v_existing_entries JSONB;
  v_requested_entries JSONB;
  v_original_provider_id UUID;
BEGIN
  IF p_idempotency_key IS NULL OR length(p_idempotency_key) NOT BETWEEN 8 AND 180
     OR jsonb_typeof(p_entries) <> 'array' THEN
    RAISE EXCEPTION 'A valid journal idempotency key and entry array are required.'
      USING ERRCODE = '22023';
  END IF;
  SELECT COUNT(*), COALESCE(SUM((entry->>'debit_minor')::bigint), 0),
         COALESCE(SUM((entry->>'credit_minor')::bigint), 0)
    INTO v_count, v_debits, v_credits
  FROM jsonb_array_elements(p_entries) entry;
  IF v_count < 2 OR v_debits <= 0 OR v_debits <> v_credits THEN
    RAISE EXCEPTION 'Journal entries must contain at least two positive, balanced sides.'
      USING ERRCODE = '23514';
  END IF;
  IF p_source_type='reversal' THEN
    SELECT provider_id INTO v_original_provider_id
    FROM public.provider_commission_journal_transactions
    WHERE id=p_reverses_transaction_id AND source_type IN ('booking_capture','topup','adjustment');
    IF v_original_provider_id IS NULL OR v_original_provider_id <> p_provider_id THEN
      RAISE EXCEPTION 'A reversal must reference an existing source transaction for the same provider.'
        USING ERRCODE='23514';
    END IF;
  ELSIF p_reverses_transaction_id IS NOT NULL THEN
    RAISE EXCEPTION 'Only reversal transactions may reference a transaction being reversed.'
      USING ERRCODE='23514';
  END IF;

  INSERT INTO public.provider_commission_journal_transactions(
    provider_id, source_type, source_id, idempotency_key, description, actor_admin_id, reverses_transaction_id
  ) VALUES (p_provider_id, p_source_type, p_source_id, p_idempotency_key, p_description, p_actor_admin_id, p_reverses_transaction_id)
  ON CONFLICT (provider_id, idempotency_key) DO NOTHING
  RETURNING id INTO v_transaction_id;

  IF v_transaction_id IS NULL THEN
    SELECT id,source_type,source_id,description,reverses_transaction_id
      INTO v_transaction_id,v_existing_source_type,v_existing_source_id,v_existing_description,v_existing_reverses_transaction_id
    FROM public.provider_commission_journal_transactions
    WHERE provider_id = p_provider_id AND idempotency_key = p_idempotency_key;
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'account_code',account_code,'debit_minor',debit_minor,'credit_minor',credit_minor
    ) ORDER BY account_code,debit_minor,credit_minor),'[]'::jsonb)
      INTO v_existing_entries
    FROM public.provider_commission_journal_entries WHERE transaction_id=v_transaction_id;
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'account_code',entry.account_code,'debit_minor',entry.debit_minor,'credit_minor',entry.credit_minor
    ) ORDER BY entry.account_code,entry.debit_minor,entry.credit_minor),'[]'::jsonb)
      INTO v_requested_entries
    FROM jsonb_to_recordset(p_entries) AS entry(
      account_code TEXT,debit_minor BIGINT,credit_minor BIGINT
    );
    IF v_existing_source_type IS DISTINCT FROM p_source_type
      OR v_existing_source_id IS DISTINCT FROM p_source_id
      OR v_existing_description IS DISTINCT FROM p_description
      OR v_existing_reverses_transaction_id IS DISTINCT FROM p_reverses_transaction_id
      OR v_existing_entries IS DISTINCT FROM v_requested_entries THEN
      RAISE EXCEPTION 'Journal idempotency key was reused with a different source or entry payload.'
        USING ERRCODE = '23505';
    END IF;
    RETURN v_transaction_id;
  END IF;

  INSERT INTO public.provider_commission_journal_entries(
    transaction_id, account_code, debit_minor, credit_minor
  )
  SELECT v_transaction_id, entry.account_code, entry.debit_minor, entry.credit_minor
  FROM jsonb_to_recordset(p_entries) AS entry(
    account_code TEXT, debit_minor BIGINT, credit_minor BIGINT
  );
  RETURN v_transaction_id;
END;
$function$;


CREATE OR REPLACE FUNCTION public.post_provider_commission_adjustment(
  p_request_id UUID, p_posting_admin_id UUID
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_request public.provider_commission_adjustment_requests%ROWTYPE;
  v_approval public.provider_commission_adjustment_approvals%ROWTYPE;
  v_account public.provider_commission_accounts%ROWTYPE;
  v_existing UUID;
  v_transaction_id UUID;
  v_entries JSONB;
BEGIN
  SELECT journal_transaction_id INTO v_existing
  FROM public.provider_commission_adjustment_postings
  WHERE request_id=p_request_id;
  IF v_existing IS NOT NULL THEN RETURN v_existing; END IF;

  SELECT * INTO v_request FROM public.provider_commission_adjustment_requests
  WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Commission adjustment request not found.' USING ERRCODE='P0002'; END IF;
  SELECT journal_transaction_id INTO v_existing
  FROM public.provider_commission_adjustment_postings WHERE request_id=p_request_id;
  IF v_existing IS NOT NULL THEN RETURN v_existing; END IF;
  SELECT * INTO v_approval FROM public.provider_commission_adjustment_approvals
  WHERE request_id=p_request_id;
  IF NOT FOUND OR v_approval.decision <> 'approved'
    OR p_posting_admin_id=v_request.requested_by
    OR p_posting_admin_id=v_approval.reviewed_by THEN
    RAISE EXCEPTION 'Approved adjustment and independent posting administrator are required.'
      USING ERRCODE='42501';
  END IF;

  INSERT INTO public.provider_commission_accounts(provider_id,currency_code)
  VALUES (v_request.provider_id,v_request.currency_code)
  ON CONFLICT (provider_id,currency_code) DO NOTHING;
  SELECT * INTO v_account FROM public.provider_commission_accounts
  WHERE provider_id=v_request.provider_id AND currency_code=v_request.currency_code
  FOR UPDATE;

  IF v_request.adjustment_direction='debit'
    AND v_account.available_minor < v_request.amount_minor THEN
    RAISE EXCEPTION 'Insufficient provider commission balance for approved adjustment. Required top-up: % minor units.',
      v_request.amount_minor-v_account.available_minor
      USING ERRCODE='P0001',
      DETAIL=jsonb_build_object(
        'required_minor',v_request.amount_minor,
        'available_minor',v_account.available_minor,
        'shortfall_minor',v_request.amount_minor-v_account.available_minor,
        'currency_code',v_request.currency_code
      )::text;
  END IF;

  IF v_request.adjustment_direction='credit' THEN
    UPDATE public.provider_commission_accounts
    SET available_minor=available_minor+v_request.amount_minor,
        version=version+1,updated_at=NOW()
    WHERE provider_id=v_request.provider_id AND currency_code=v_request.currency_code;
    v_entries:=jsonb_build_array(
      jsonb_build_object('account_code','provider_adjustment','debit_minor',v_request.amount_minor,'credit_minor',0),
      jsonb_build_object('account_code','provider_available','debit_minor',0,'credit_minor',v_request.amount_minor)
    );
  ELSE
    UPDATE public.provider_commission_accounts
    SET available_minor=available_minor-v_request.amount_minor,
        version=version+1,updated_at=NOW()
    WHERE provider_id=v_request.provider_id AND currency_code=v_request.currency_code
      AND available_minor>=v_request.amount_minor;
    IF NOT FOUND THEN RAISE EXCEPTION 'Provider balance changed before adjustment posting.' USING ERRCODE='40001'; END IF;
    v_entries:=jsonb_build_array(
      jsonb_build_object('account_code','provider_available','debit_minor',v_request.amount_minor,'credit_minor',0),
      jsonb_build_object('account_code','provider_adjustment','debit_minor',0,'credit_minor',v_request.amount_minor)
    );
  END IF;

  v_transaction_id:=public.post_provider_commission_journal(
    v_request.provider_id,'adjustment',v_request.id,'adjustment:'||v_request.id::text,
    'Approved provider commission balance adjustment: '||v_request.reason,
    v_entries,p_posting_admin_id
  );
  INSERT INTO public.provider_commission_adjustment_postings(
    request_id,journal_transaction_id,posted_by
  ) VALUES (v_request.id,v_transaction_id,p_posting_admin_id);
  RETURN v_transaction_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prepare_provider_commission_booking()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_policy RECORD;
  v_account public.provider_commission_accounts%ROWTYPE;
  v_gross BIGINT;
  v_commission BIGINT;
BEGIN
  IF NEW.request_id IS NULL THEN
    RETURN NEW;
  END IF;
  v_gross := COALESCE(NEW.accepted_price_minor, NEW.amount_minor);
  IF v_gross IS NULL OR v_gross < 0 OR NEW.provider_id IS NULL
    OR COALESCE(NEW.currency_code,'ZAR') <> 'ZAR' THEN
    RAISE EXCEPTION 'A valid agreed service amount and provider are required for commission.'
      USING ERRCODE = '23514';
  END IF;

  SELECT p.id, p.commission_basis_points, a.id AS approval_id
    INTO v_policy
  FROM public.provider_commission_policies p
  JOIN public.provider_commission_policy_approvals a
    ON a.policy_id = p.id AND a.approval_status = 'approved'
  WHERE p.is_active IS TRUE AND p.effective_from <= NOW()
    AND (p.effective_until IS NULL OR p.effective_until > NOW())
  ORDER BY p.effective_from DESC
  LIMIT 1
  FOR SHARE OF p, a;
  IF v_policy.id IS NULL THEN
    RAISE EXCEPTION 'No approved, active provider commission policy is available.'
      USING ERRCODE = '55000';
  END IF;

  INSERT INTO public.provider_commission_accounts(provider_id, currency_code)
  VALUES (NEW.provider_id, COALESCE(NEW.currency_code, 'ZAR'))
  ON CONFLICT (provider_id, currency_code) DO NOTHING;
  SELECT * INTO v_account
  FROM public.provider_commission_accounts
  WHERE provider_id = NEW.provider_id AND currency_code = COALESCE(NEW.currency_code, 'ZAR')
  FOR UPDATE;

  v_commission := round(v_gross::numeric * v_policy.commission_basis_points / 10000)::bigint;
  IF v_commission > v_account.available_minor THEN
    RAISE EXCEPTION 'Insufficient provider commission balance. Required top-up: % minor units.',
      v_commission - v_account.available_minor
      USING ERRCODE = 'P0001',
      DETAIL = jsonb_build_object(
        'required_minor', v_commission,
        'available_minor', v_account.available_minor,
        'shortfall_minor', v_commission - v_account.available_minor,
        'currency_code', COALESCE(NEW.currency_code, 'ZAR')
      )::text;
  END IF;

  NEW.commission_policy_id_snapshot := v_policy.id;
  NEW.commission_basis_points_snapshot := v_policy.commission_basis_points;
  NEW.commission_amount_minor_snapshot := v_commission;
  NEW.provider_net_minor_snapshot := v_gross - v_commission;
  NEW.accepted_terms_snapshot := COALESCE(NEW.accepted_terms_snapshot, '{}'::jsonb)
    || jsonb_build_object(
      'commission_policy_id', v_policy.id,
      'commission_basis_points', v_policy.commission_basis_points,
      'commission_amount_minor', v_commission,
      'provider_net_minor', v_gross - v_commission,
      'commission_currency', COALESCE(NEW.currency_code, 'ZAR')
    );
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.post_provider_commission_booking_hold()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_obligation_status TEXT;
BEGIN
  IF NEW.request_id IS NULL THEN RETURN NEW; END IF;
  v_obligation_status := CASE WHEN NEW.commission_amount_minor_snapshot = 0 THEN 'no_charge' ELSE 'held' END;
  INSERT INTO public.provider_commission_obligations(
    booking_id, provider_id, policy_id, policy_approval_id, gross_amount_minor,
    commission_basis_points, commission_amount_minor, provider_net_minor, obligation_status
  )
  SELECT NEW.id, NEW.provider_id, NEW.commission_policy_id_snapshot, approval.id,
         COALESCE(NEW.accepted_price_minor, NEW.amount_minor),
         NEW.commission_basis_points_snapshot, NEW.commission_amount_minor_snapshot,
         NEW.provider_net_minor_snapshot, v_obligation_status
  FROM public.provider_commission_policy_approvals approval
  WHERE approval.policy_id = NEW.commission_policy_id_snapshot
    AND approval.approval_status = 'approved';

  IF NEW.commission_amount_minor_snapshot > 0 THEN
    UPDATE public.provider_commission_accounts
    SET available_minor = available_minor - NEW.commission_amount_minor_snapshot,
        held_minor = held_minor + NEW.commission_amount_minor_snapshot,
        version = version + 1, updated_at = NOW()
    WHERE provider_id = NEW.provider_id AND currency_code = COALESCE(NEW.currency_code,'ZAR')
      AND available_minor >= NEW.commission_amount_minor_snapshot;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Provider commission balance changed before hold posting.'
        USING ERRCODE = '40001';
    END IF;
    PERFORM public.post_provider_commission_journal(
      NEW.provider_id, 'booking_hold', NEW.id,
      'booking-hold:' || NEW.id::text, 'Commission reserved for Simatu booking',
      jsonb_build_array(
        jsonb_build_object('account_code','provider_available','debit_minor',NEW.commission_amount_minor_snapshot,'credit_minor',0),
        jsonb_build_object('account_code','provider_held','debit_minor',0,'credit_minor',NEW.commission_amount_minor_snapshot)
      )
    );
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS provider_commission_booking_prepare ON public.provider_service_bookings;
CREATE TRIGGER provider_commission_booking_prepare
BEFORE INSERT ON public.provider_service_bookings
FOR EACH ROW EXECUTE FUNCTION public.prepare_provider_commission_booking();
DROP TRIGGER IF EXISTS provider_commission_booking_hold ON public.provider_service_bookings;
CREATE TRIGGER provider_commission_booking_hold
AFTER INSERT ON public.provider_service_bookings
FOR EACH ROW EXECUTE FUNCTION public.post_provider_commission_booking_hold();

CREATE OR REPLACE FUNCTION public.post_provider_commission_booking_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_obligation public.provider_commission_obligations%ROWTYPE;
  v_transaction_id UUID;
  v_original_transaction_id UUID;
  v_type TEXT;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  SELECT * INTO v_obligation
  FROM public.provider_commission_obligations
  WHERE booking_id = NEW.id
  FOR UPDATE;
  IF NOT FOUND THEN RETURN NEW; END IF;

  IF NEW.status = 'completed' AND v_obligation.obligation_status = 'held' THEN
    UPDATE public.provider_commission_accounts
    SET held_minor = held_minor - v_obligation.commission_amount_minor,
        captured_minor = captured_minor + v_obligation.commission_amount_minor,
        version = version + 1, updated_at = NOW()
    WHERE provider_id = NEW.provider_id AND currency_code = v_obligation.currency_code
      AND held_minor >= v_obligation.commission_amount_minor;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Provider commission held balance is inconsistent.'
        USING ERRCODE = '23514';
    END IF;
    v_type := 'booking_capture';
    v_transaction_id := public.post_provider_commission_journal(
      NEW.provider_id, v_type, NEW.id, 'booking-capture:' || NEW.id::text,
      'Commission captured after confirmed service completion',
      jsonb_build_array(
        jsonb_build_object('account_code','provider_held','debit_minor',v_obligation.commission_amount_minor,'credit_minor',0),
        jsonb_build_object('account_code','platform_commission_clearing','debit_minor',0,'credit_minor',v_obligation.commission_amount_minor)
      )
    );
    UPDATE public.provider_commission_obligations
    SET obligation_status = 'captured', captured_at = NOW()
    WHERE id = v_obligation.id;
    PERFORM public.allocate_provider_commission_capture(v_transaction_id);
  ELSIF NEW.status = 'cancelled' AND v_obligation.obligation_status = 'held' THEN
    UPDATE public.provider_commission_accounts
    SET held_minor = held_minor - v_obligation.commission_amount_minor,
        available_minor = available_minor + v_obligation.commission_amount_minor,
        version = version + 1, updated_at = NOW()
    WHERE provider_id = NEW.provider_id AND currency_code = v_obligation.currency_code
      AND held_minor >= v_obligation.commission_amount_minor;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Provider commission held balance is inconsistent.'
        USING ERRCODE = '23514';
    END IF;
    PERFORM public.post_provider_commission_journal(
      NEW.provider_id, 'booking_release', NEW.id, 'booking-release:' || NEW.id::text,
      'Commission hold released after booking cancellation',
      jsonb_build_array(
        jsonb_build_object('account_code','provider_held','debit_minor',v_obligation.commission_amount_minor,'credit_minor',0),
        jsonb_build_object('account_code','provider_available','debit_minor',0,'credit_minor',v_obligation.commission_amount_minor)
      )
    );
    UPDATE public.provider_commission_obligations
    SET obligation_status = 'released', released_at = NOW()
    WHERE id = v_obligation.id;
  ELSIF NEW.status = 'cancelled' AND v_obligation.obligation_status = 'captured' THEN
    UPDATE public.provider_commission_accounts
    SET captured_minor = captured_minor - v_obligation.commission_amount_minor,
        available_minor = available_minor + v_obligation.commission_amount_minor,
        version = version + 1, updated_at = NOW()
    WHERE provider_id = NEW.provider_id AND currency_code = v_obligation.currency_code
      AND captured_minor >= v_obligation.commission_amount_minor;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Provider commission captured balance is inconsistent.'
        USING ERRCODE = '23514';
    END IF;
    SELECT id INTO v_original_transaction_id
    FROM public.provider_commission_journal_transactions
    WHERE provider_id=NEW.provider_id AND source_type='booking_capture' AND source_id=NEW.id;
    IF v_original_transaction_id IS NULL THEN
      RAISE EXCEPTION 'Original commission capture journal transaction is missing.'
        USING ERRCODE='23514';
    END IF;
    PERFORM public.post_provider_commission_journal(
      NEW.provider_id, 'reversal', NEW.id, 'booking-reversal:' || NEW.id::text,
      'Commission reversed after provider-favourable dispute resolution',
      jsonb_build_array(
        jsonb_build_object('account_code','platform_commission_clearing','debit_minor',v_obligation.commission_amount_minor,'credit_minor',0),
        jsonb_build_object('account_code','provider_available','debit_minor',0,'credit_minor',v_obligation.commission_amount_minor)
      ), NULL, v_original_transaction_id
    );
    UPDATE public.provider_commission_obligations
    SET obligation_status = 'reversed', released_at = NOW()
    WHERE id = v_obligation.id;
  END IF;
  -- Disputes and no-shows retain the hold until an explicit resolution/policy.
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS provider_commission_booking_lifecycle ON public.provider_service_bookings;
CREATE TRIGGER provider_commission_booking_lifecycle
AFTER UPDATE OF status ON public.provider_service_bookings
FOR EACH ROW EXECUTE FUNCTION public.post_provider_commission_booking_lifecycle();


CREATE OR REPLACE FUNCTION public.post_verified_provider_commission_topup(
  p_topup_id UUID, p_posting_admin_id UUID
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_topup public.provider_commission_topups%ROWTYPE;
  v_enabled BOOLEAN;
  v_transaction_id UUID;
BEGIN
  SELECT live_topups_enabled AND legal_review_approved INTO v_enabled
  FROM public.provider_commission_controls WHERE id=1 FOR SHARE;
  IF COALESCE(v_enabled,FALSE) IS NOT TRUE THEN
    RAISE EXCEPTION 'Provider top-up posting is disabled pending legal/accounting approval and owner activation.'
      USING ERRCODE = '55000';
  END IF;
  SELECT * INTO v_topup FROM public.provider_commission_topups
  WHERE id=p_topup_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Provider top-up not found.' USING ERRCODE = 'P0002'; END IF;
  IF v_topup.topup_status='posted' THEN RETURN v_topup.journal_transaction_id; END IF;
  IF v_topup.topup_status <> 'verified' OR v_topup.verified_by IS NULL
     OR v_topup.verified_by::text = p_posting_admin_id::text
     OR v_topup.submitted_by::text = p_posting_admin_id::text THEN
    RAISE EXCEPTION 'A verified top-up and independent posting administrator are required.'
      USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.provider_commission_accounts(provider_id,currency_code)
  VALUES (v_topup.provider_id,v_topup.currency_code)
  ON CONFLICT (provider_id,currency_code) DO NOTHING;
  UPDATE public.provider_commission_accounts
  SET available_minor=available_minor+v_topup.amount_minor,
      version=version+1,updated_at=NOW()
  WHERE provider_id=v_topup.provider_id AND currency_code=v_topup.currency_code;
  v_transaction_id := public.post_provider_commission_journal(
    v_topup.provider_id,'topup',v_topup.id,'topup-post:'||v_topup.id::text,
    'Independently verified provider commission funding',
    jsonb_build_array(
      jsonb_build_object('account_code','external_funding_clearing','debit_minor',v_topup.amount_minor,'credit_minor',0),
      jsonb_build_object('account_code','provider_available','debit_minor',0,'credit_minor',v_topup.amount_minor)
    ),p_posting_admin_id
  );
  UPDATE public.provider_commission_topups
  SET topup_status='posted',journal_transaction_id=v_transaction_id,posted_at=NOW()
  WHERE id=v_topup.id;
  RETURN v_transaction_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reconcile_provider_commission_account(p_provider_id UUID)
RETURNS TABLE (
  provider_id UUID, currency_code CHAR(3),
  available_minor BIGINT, journal_available_minor NUMERIC,
  held_minor BIGINT, journal_held_minor NUMERIC,
  captured_minor BIGINT, journal_captured_minor NUMERIC,
  is_reconciled BOOLEAN
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
  WITH totals AS (
    SELECT t.provider_id, e.account_code,
      SUM(e.credit_minor - e.debit_minor)::numeric AS net_minor
    FROM public.provider_commission_journal_transactions t
    JOIN public.provider_commission_journal_entries e ON e.transaction_id = t.id
    WHERE t.provider_id = p_provider_id
    GROUP BY t.provider_id, e.account_code
  )
  SELECT a.provider_id, a.currency_code,
    a.available_minor, COALESCE(av.net_minor,0)::numeric,
    a.held_minor, COALESCE(he.net_minor,0)::numeric,
    a.captured_minor, COALESCE(ca.net_minor,0)::numeric,
    a.available_minor = COALESCE(av.net_minor,0)
    AND a.held_minor = COALESCE(he.net_minor,0)
    AND a.captured_minor = COALESCE(ca.net_minor,0)
  FROM public.provider_commission_accounts a
  LEFT JOIN totals av ON av.provider_id = a.provider_id AND av.account_code = 'provider_available'
  LEFT JOIN totals he ON he.provider_id = a.provider_id AND he.account_code = 'provider_held'
  LEFT JOIN totals ca ON ca.provider_id = a.provider_id AND ca.account_code = 'platform_commission_clearing'
  WHERE a.provider_id = p_provider_id;
$function$;

CREATE OR REPLACE FUNCTION public.issue_provider_commission_statement(
  p_provider_id UUID, p_year INTEGER, p_month INTEGER, p_issued_by UUID DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_start TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
  v_cutoff TIMESTAMPTZ;
  v_effective_end TIMESTAMPTZ;
  v_statement_id UUID;
  v_open_available NUMERIC;
  v_open_held NUMERIC;
  v_close_available NUMERIC;
  v_close_held NUMERIC;
  v_count INTEGER;
  v_gross BIGINT;
  v_captured BIGINT;
  v_held BIGINT;
  v_released BIGINT;
  v_topups BIGINT;
  v_version INTEGER;
  v_previous UUID;
  v_allocations JSONB;
BEGIN
  IF p_year < 2000 OR p_year > 2200 OR p_month NOT BETWEEN 1 AND 12 THEN
    RAISE EXCEPTION 'A valid statement year and month are required.' USING ERRCODE = '22023';
  END IF;
  v_start := (make_date(p_year,p_month,1)::timestamp AT TIME ZONE 'Africa/Johannesburg');
  v_end := ((make_date(p_year,p_month,1) + INTERVAL '1 month')::timestamp AT TIME ZONE 'Africa/Johannesburg');
  v_cutoff := clock_timestamp();
  v_effective_end := LEAST(v_end,v_cutoff);

  SELECT COALESCE(SUM(e.credit_minor-e.debit_minor) FILTER (WHERE e.account_code='provider_available'),0),
         COALESCE(SUM(e.credit_minor-e.debit_minor) FILTER (WHERE e.account_code='provider_held'),0)
    INTO v_open_available,v_open_held
  FROM public.provider_commission_journal_transactions t
  JOIN public.provider_commission_journal_entries e ON e.transaction_id=t.id
  WHERE t.provider_id=p_provider_id AND t.created_at < v_start;

  SELECT COALESCE(SUM(e.credit_minor-e.debit_minor) FILTER (WHERE e.account_code='provider_available'),0),
         COALESCE(SUM(e.credit_minor-e.debit_minor) FILTER (WHERE e.account_code='provider_held'),0)
    INTO v_close_available,v_close_held
  FROM public.provider_commission_journal_transactions t
  JOIN public.provider_commission_journal_entries e ON e.transaction_id=t.id
  WHERE t.provider_id=p_provider_id AND t.created_at < v_effective_end;

  SELECT COUNT(*), COALESCE(SUM(o.gross_amount_minor),0)
    INTO v_count,v_gross
  FROM public.provider_commission_obligations o
  JOIN public.provider_service_bookings b ON b.id=o.booking_id
  WHERE o.provider_id=p_provider_id AND b.created_at >= v_start AND b.created_at < v_effective_end;

  SELECT
    COALESCE(SUM(e.credit_minor) FILTER (WHERE t.source_type='booking_capture' AND e.account_code='platform_commission_clearing'),0),
    COALESCE(SUM(e.credit_minor) FILTER (WHERE t.source_type='booking_hold' AND e.account_code='provider_held'),0),
    COALESCE(SUM(e.credit_minor) FILTER (WHERE t.source_type='booking_release' AND e.account_code='provider_available'),0)
    INTO v_captured,v_held,v_released
  FROM public.provider_commission_journal_transactions t
  JOIN public.provider_commission_journal_entries e ON e.transaction_id=t.id
  WHERE t.provider_id=p_provider_id AND t.created_at >= v_start AND t.created_at < v_effective_end;

  SELECT COALESCE(SUM(amount_minor),0) INTO v_topups
  FROM public.provider_commission_topups
  WHERE provider_id=p_provider_id AND topup_status='posted'
    AND posted_at >= v_start AND posted_at < v_effective_end;

  SELECT COALESCE(MAX(version),0)+1, (array_agg(id ORDER BY version DESC))[1]
    INTO v_version,v_previous
  FROM public.provider_commission_statements
  WHERE provider_id=p_provider_id AND period_start=v_start AND period_end=v_end;

  SELECT COALESCE(jsonb_object_agg(cost_centre, amount_minor), '{}'::jsonb)
    INTO v_allocations
  FROM (
    SELECT a.cost_centre, SUM(a.amount_minor)::bigint AS amount_minor
    FROM public.provider_commission_allocations a
    JOIN public.provider_commission_journal_transactions t ON t.id=a.capture_transaction_id
    WHERE a.provider_id=p_provider_id AND t.created_at >= v_start AND t.created_at < v_effective_end
    GROUP BY a.cost_centre
  ) allocation_totals;

  INSERT INTO public.provider_commission_statements(
    provider_id,period_start,period_end,journal_cutoff_at,version,supersedes_statement_id,high_level_allocations,opening_available_minor,closing_available_minor,
    opening_held_minor,closing_held_minor,booking_count,gross_service_value_minor,
    commission_captured_minor,commission_held_minor,commission_released_minor,verified_topups_minor,issued_by
  ) VALUES (
    p_provider_id,v_start,v_end,v_cutoff,v_version,v_previous,v_allocations,v_open_available,v_close_available,v_open_held,v_close_held,
    v_count,v_gross,v_captured,v_held,v_released,v_topups,p_issued_by
  ) RETURNING id INTO v_statement_id;

  INSERT INTO public.provider_commission_statement_lines(statement_id,line_type,source_id,description,amount_minor,details)
  SELECT v_statement_id,'booking_commission',o.booking_id,'Commission obligation for booking',
    o.commission_amount_minor,
    jsonb_build_object('booking_number',b.booking_number,'gross_service_value_minor',o.gross_amount_minor,
      'commission_basis_points',o.commission_basis_points,'provider_net_minor',o.provider_net_minor,
      'status',o.obligation_status)
  FROM public.provider_commission_obligations o
  JOIN public.provider_service_bookings b ON b.id=o.booking_id
  WHERE o.provider_id=p_provider_id AND b.created_at >= v_start AND b.created_at < v_effective_end;

  INSERT INTO public.provider_commission_statement_lines(statement_id,line_type,source_id,description,amount_minor,details)
  SELECT v_statement_id,
    CASE t.source_type WHEN 'booking_hold' THEN 'hold' WHEN 'booking_release' THEN 'release'
      WHEN 'booking_capture' THEN 'capture' WHEN 'topup' THEN 'verified_topup' ELSE 'adjustment' END,
    t.source_id,t.description,
    CASE t.source_type
      WHEN 'booking_hold' THEN COALESCE(SUM(e.debit_minor) FILTER (WHERE e.account_code='provider_available'),0)::bigint
      WHEN 'booking_release' THEN COALESCE(SUM(e.credit_minor) FILTER (WHERE e.account_code='provider_available'),0)::bigint
      WHEN 'booking_capture' THEN COALESCE(SUM(e.credit_minor) FILTER (WHERE e.account_code='platform_commission_clearing'),0)::bigint
      WHEN 'topup' THEN COALESCE(SUM(e.credit_minor) FILTER (WHERE e.account_code='provider_available'),0)::bigint
      ELSE COALESCE(SUM(e.credit_minor) FILTER (WHERE e.account_code='provider_available'),
                    SUM(e.debit_minor) FILTER (WHERE e.account_code='provider_available'),0)::bigint
    END,
    jsonb_build_object('source_type',t.source_type)
  FROM public.provider_commission_journal_transactions t
  JOIN public.provider_commission_journal_entries e ON e.transaction_id=t.id
  WHERE t.provider_id=p_provider_id AND t.created_at >= v_start AND t.created_at < v_effective_end
  GROUP BY t.id;

  INSERT INTO public.provider_commission_statement_lines(statement_id,line_type,source_id,description,amount_minor,details)
  SELECT v_statement_id,'allocation',a.capture_transaction_id,
    CASE a.cost_centre
      WHEN 'infrastructure_operations' THEN 'Infrastructure and operations allocation'
      WHEN 'discovery_acquisition' THEN 'Discovery and acquisition allocation'
      WHEN 'community_investment' THEN 'Community investment allocation'
      WHEN 'promotions_benefits' THEN 'Promotions and benefits allocation'
      ELSE 'Retained operating contribution allocation'
    END,
    SUM(a.amount_minor)::bigint,jsonb_build_object('cost_centre',a.cost_centre)
  FROM public.provider_commission_allocations a
  JOIN public.provider_commission_journal_transactions t ON t.id=a.capture_transaction_id
  WHERE a.provider_id=p_provider_id AND t.created_at >= v_start AND t.created_at < v_effective_end
  GROUP BY a.capture_transaction_id,a.cost_centre;

  RETURN v_statement_id;
END;
$function$;


CREATE OR REPLACE FUNCTION public.allocate_provider_commission_capture(
  p_capture_transaction_id UUID
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_provider_id UUID;
  v_booking_id UUID;
  v_capture_amount BIGINT;
  v_capture_at TIMESTAMPTZ;
  v_config public.provider_commission_allocation_configs%ROWTYPE;
BEGIN
  SELECT provider_id,source_id,created_at INTO v_provider_id,v_booking_id,v_capture_at
  FROM public.provider_commission_journal_transactions
  WHERE id=p_capture_transaction_id AND source_type='booking_capture';
  IF v_provider_id IS NULL OR v_booking_id IS NULL THEN
    RAISE EXCEPTION 'A booking capture journal transaction is required.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.provider_commission_allocations WHERE capture_transaction_id=p_capture_transaction_id) THEN
    RETURN TRUE;
  END IF;
  SELECT * INTO v_config
  FROM public.provider_commission_allocation_configs
  WHERE config_status='active' AND effective_from <= v_capture_at
    AND (effective_until IS NULL OR effective_until > v_capture_at)
  ORDER BY effective_from DESC LIMIT 1;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  SELECT commission_amount_minor INTO v_capture_amount
  FROM public.provider_commission_obligations
  WHERE booking_id=v_booking_id AND obligation_status='captured';
  IF v_capture_amount IS NULL THEN
    RAISE EXCEPTION 'Captured commission obligation is unavailable.' USING ERRCODE = '23514';
  END IF;

  WITH percentages(cost_centre,bps,ordinal) AS (
    VALUES
      ('infrastructure_operations',v_config.infrastructure_operations_bps,1),
      ('discovery_acquisition',v_config.discovery_acquisition_bps,2),
      ('community_investment',v_config.community_investment_bps,3),
      ('promotions_benefits',v_config.promotions_benefits_bps,4),
      ('retained_operating',v_config.retained_operating_bps,5)
  ), raw AS (
    SELECT cost_centre,bps,ordinal,
      floor(v_capture_amount::numeric*bps/10000)::bigint AS floor_amount,
      (v_capture_amount::numeric*bps/10000)-floor(v_capture_amount::numeric*bps/10000) AS fractional
    FROM percentages
  ), ranked AS (
    SELECT *, row_number() OVER (ORDER BY fractional DESC,ordinal) AS remainder_rank,
      v_capture_amount-(SUM(floor_amount) OVER ()) AS remainder_minor
    FROM raw
  )
  INSERT INTO public.provider_commission_allocations(
    provider_id,capture_transaction_id,config_id,cost_centre,amount_minor
  )
  SELECT v_provider_id,p_capture_transaction_id,v_config.id,cost_centre,
    floor_amount + CASE WHEN remainder_rank <= remainder_minor THEN 1 ELSE 0 END
  FROM ranked;
  RETURN TRUE;
END;
$function$;

ALTER TABLE public.provider_commission_policy_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_journal_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_obligations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_topups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_allocation_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_internal_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_internal_cost_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_community_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_community_movement_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_adjustment_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_adjustment_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_adjustment_postings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_commission_statement_lines ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.provider_commission_policy_approvals, public.provider_commission_accounts,
  public.provider_commission_journal_transactions, public.provider_commission_journal_entries,
  public.provider_commission_obligations, public.provider_commission_topups,
  public.provider_commission_allocation_configs, public.provider_commission_allocations,
  public.provider_commission_internal_costs, public.provider_commission_internal_cost_approvals,
  public.provider_commission_community_movements, public.provider_commission_community_movement_approvals,
  public.provider_commission_adjustment_requests, public.provider_commission_adjustment_approvals,
  public.provider_commission_adjustment_postings, public.provider_commission_controls, public.provider_commission_statements,
  public.provider_commission_statement_lines
FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.post_provider_commission_journal(UUID,TEXT,UUID,TEXT,TEXT,JSONB,UUID,UUID)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.post_provider_commission_adjustment(UUID,UUID)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.allocate_provider_commission_capture(UUID)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.post_verified_provider_commission_topup(UUID,UUID)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.reconcile_provider_commission_account(UUID)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.issue_provider_commission_statement(UUID,INTEGER,INTEGER,UUID)
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE public.provider_commission_accounts IS
  'Rebuildable provider-funded balance projection; journal entries are authoritative. Client service payments are never posted here.';
COMMENT ON TABLE public.provider_commission_journal_transactions IS
  'Append-only double-entry provider commission journal source events; corrections use linked reversals or adjustments.';
COMMENT ON TABLE public.provider_commission_obligations IS
  'Immutable commission snapshot for each Simatu-origin service booking. Private bookings have no obligation.';
COMMENT ON TABLE public.provider_commission_topups IS
  'Provider funding evidence and independent verification records. Live posting remains disabled pending legal/accounting approval.';
COMMENT ON TABLE public.provider_commission_statements IS
  'Immutable provider monthly statement snapshot; contains no internal vendor or infrastructure supplier details.';

COMMIT;
