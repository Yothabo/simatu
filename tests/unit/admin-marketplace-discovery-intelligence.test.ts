import { describe, expect, it, vi } from 'vitest';

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: vi.fn() };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: vi.fn(),
}));

import { isValidDiscoveryWeights } from '../../netlify/functions/admin-marketplace-discovery-intelligence.mjs';

describe('marketplace discovery weight validation', () => {
  const validWeights = {
    purchase: 0.28,
    conversion: 0.2,
    engagement: 0.12,
    recency: 0.12,
    underexposure: 0.16,
    diversity: 0.12,
  };

  it('accepts the complete normalized weight map', () => {
    expect(isValidDiscoveryWeights(validWeights)).toBe(true);
  });

  it('rejects missing and unexpected weight keys', () => {
    const { diversity: _diversity, ...missing } = validWeights;
    expect(isValidDiscoveryWeights(missing)).toBe(false);
    expect(isValidDiscoveryWeights({ ...validWeights, attackerWeight: 0 })).toBe(false);
  });

  it('rejects maps whose configured weights do not sum to one', () => {
    expect(isValidDiscoveryWeights({ ...validWeights, purchase: 0 })).toBe(false);
  });

  it('rejects non-object and array values', () => {
    expect(isValidDiscoveryWeights(null)).toBe(false);
    expect(isValidDiscoveryWeights([])).toBe(false);
  });
});
