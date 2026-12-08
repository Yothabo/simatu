import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: mocks.query };
    }
  },
}));

import marketplaceBusinesses from '../../netlify/functions/marketplace-businesses.mjs';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.query.mockResolvedValue({ rowCount: 0, rows: [] });
});

describe('public marketplace business discovery', () => {
  it('requires published general categories and approved provider participation', async () => {
    const response = await marketplaceBusinesses(
      new Request('https://example.test/.netlify/functions/marketplace-businesses?category=beauty'),
    );

    expect(response.status).toBe(200);
    const sql = mocks.query.mock.calls[0][0] as string;
    expect(sql).toContain("mc.publication_status = 'published'");
    expect(sql).toContain("mc.audience_policy = 'general'");
    expect(sql).toContain("smc.participation_status = 'approved'");
  });

  it('rejects invalid category slugs before querying the database', async () => {
    const response = await marketplaceBusinesses(
      new Request('https://example.test/.netlify/functions/marketplace-businesses?category=../private'),
    );

    expect(response.status).toBe(400);
    expect(mocks.query).not.toHaveBeenCalled();
  });
});
