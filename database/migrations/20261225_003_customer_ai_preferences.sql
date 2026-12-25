BEGIN;

ALTER TABLE public.customer_profiles
  ADD COLUMN ai_response_style TEXT NOT NULL DEFAULT 'balanced'
    CHECK (ai_response_style IN ('concise', 'balanced', 'detailed')),
  ADD COLUMN ai_proactive_assistance BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN ai_quiet_mode BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.customer_profiles.ai_response_style IS
  'Explicit customer-authored response style preference; not inferred shopping memory.';
COMMENT ON COLUMN public.customer_profiles.ai_proactive_assistance IS
  'Explicit customer preference for proactive AI assistance; defaults off.';
COMMENT ON COLUMN public.customer_profiles.ai_quiet_mode IS
  'Explicit customer preference to suppress proactive AI assistance; independent of memory consent.';

COMMIT;
