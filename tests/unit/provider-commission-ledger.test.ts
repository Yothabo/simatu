import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const migration = readFileSync(
  resolve(root, 'database/migrations/20261230_003_provider_commission_ledger_and_statements.sql'),
  'utf8',
);

describe('SIM-052 provider commission ledger migration contract', () => {
  it('keeps policy rates and allocation percentages unset until independently approved', () => {
    expect(migration).toContain('provider_commission_policy_approvals');
    expect(migration).toContain('submitted_by <> approved_by');
    expect(migration).toContain('config_status IN (\'draft\', \'approved\', \'active\', \'retired\')');
    expect(migration).toContain('= 10000');
    expect(migration).not.toMatch(/INSERT\s+INTO\s+public\.provider_commission_policies/i);
    expect(migration).not.toMatch(/INSERT\s+INTO\s+public\.provider_commission_allocation_configs/i);
  });

  it('creates a single immutable booking obligation and atomically holds provider-funded balance', () => {
    expect(migration).toContain('booking_id UUID NOT NULL UNIQUE');
    expect(migration).toContain('prepare_provider_commission_booking');
    expect(migration).toContain('post_provider_commission_booking_hold');
    expect(migration).toContain('Insufficient provider commission balance');
    expect(migration).toContain('booking-hold:');
    expect(migration).toContain('available_minor = available_minor - NEW.commission_amount_minor_snapshot');
  });

  it('uses balanced append-only double-entry journals with idempotent source events', () => {
    expect(migration).toContain('UNIQUE (provider_id, idempotency_key)');
    expect(migration).toContain('assert_provider_commission_journal_balanced');
    expect(migration).toContain('DEFERRABLE INITIALLY DEFERRED');
    expect(migration).toContain('Posted provider commission financial records are immutable');
    expect(migration).toContain('reconcile_provider_commission_account');
    expect(migration).toContain('provider_commission_adjustment_requests');
    expect(migration).toContain('post_provider_commission_adjustment');
  });

  it('captures only on completion, releases cancellation, and reverses provider-favourable disputes', () => {
    expect(migration).toContain("NEW.status = 'completed' AND v_obligation.obligation_status = 'held'");
    expect(migration).toContain("NEW.status = 'cancelled' AND v_obligation.obligation_status = 'held'");
    expect(migration).toContain("NEW.status = 'cancelled' AND v_obligation.obligation_status = 'captured'");
    expect(migration).toContain('booking-reversal:');
    expect(migration).toContain('Disputes and no-shows retain the hold');
  });

  it('keeps live provider funding disabled until separate legal and owner gates are changed', () => {
    expect(migration).toContain('live_topups_enabled BOOLEAN NOT NULL DEFAULT FALSE');
    expect(migration).toContain('legal_review_approved BOOLEAN NOT NULL DEFAULT FALSE');
    expect(migration).toContain('Provider top-up posting is disabled pending legal/accounting approval');
    expect(migration).not.toMatch(/live_topups_enabled\s+BOOLEAN\s+NOT NULL\s+DEFAULT\s+TRUE/i);
  });

  it('creates immutable Johannesburg monthly statement snapshots with high-level allocations only', () => {
    expect(migration).toContain("AT TIME ZONE 'Africa/Johannesburg'");
    expect(migration).toContain('supersedes_statement_id');
    expect(migration).toContain('journal_cutoff_at TIMESTAMPTZ NOT NULL');
    expect(migration).toContain('v_effective_end := LEAST(v_end,v_cutoff)');
    expect(migration).toContain('high_level_allocations');
    expect(migration).toContain('provider_commission_statement_lines');
    expect(migration).toContain('provider_commission_internal_cost_approvals');
    expect(migration).toContain('provider_commission_community_movement_approvals');
    expect(migration).not.toMatch(/vendor_name.*provider_commission_statement/i);
  });

  it('keeps customer payments outside the provider commission subledger', () => {
    expect(migration).toContain('Client service payments are never posted here');
    expect(migration).toContain('external_funding_clearing');
    expect(migration).toContain('platform_commission_clearing');
  });
});
