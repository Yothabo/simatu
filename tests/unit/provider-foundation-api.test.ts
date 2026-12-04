import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  query: vi.fn(),
  connect: vi.fn(),
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      return { query: mocks.query, connect: mocks.connect };
    }
  },
}));

vi.mock('../../netlify/functions/_shared/auth.mjs', () => ({
  requireAdmin: mocks.requireAdmin,
}));

import providerProfile from '../../netlify/functions/provider-profile.mjs';
import providerCategoryParticipation from '../../netlify/functions/provider-category-participation.mjs';
import adminProviderCategoryReviews from '../../netlify/functions/admin-provider-category-reviews.mjs';
import adminProviderProfileReviews from '../../netlify/functions/admin-provider-profile-reviews.mjs';

const storeId = '123e4567-e89b-42d3-a456-426614174000';
const categoryId = '223e4567-e89b-42d3-a456-426614174000';

function makeRequest(path: string, method = 'GET', body?: unknown) {
  return new Request(`https://example.test/.netlify/functions/${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({
    id: '323e4567-e89b-42d3-a456-426614174000',
    role: 'store_admin',
    store_id: storeId,
    store_slug: 'yotaabo',
    is_active: true,
  });
});

describe('provider profile API', () => {
  it('scopes profile reads to the authenticated provider store', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: storeId, name: 'Yotaabo', slug: 'yotaabo', is_active: true }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ store_id: storeId, display_name: 'Yotaabo', profile_status: 'draft' }] });

    const request = new Request(
      `https://example.test/.netlify/functions/provider-profile?storeId=${categoryId}`,
      { method: 'GET' },
    );
    const response = await providerProfile(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.profile.store_id).toBe(storeId);
    expect(mocks.query.mock.calls[0][1]).toEqual([storeId]);
    expect(mocks.query.mock.calls[1][1]).toEqual([storeId]);
  });

  it('does not allow providers to change their moderation status', async () => {
    mocks.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: storeId, name: 'Yotaabo', slug: 'yotaabo', is_active: true }],
    });

    const response = await providerProfile(makeRequest('provider-profile', 'PATCH', {
      profile_status: 'published',
    }));

    expect(response.status).toBe(400);
    expect(mocks.query).toHaveBeenCalledOnce();
  });

  it('allows a provider to submit a complete draft for review', async () => {
    mocks.query
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: storeId, name: 'Yotaabo', slug: 'yotaabo', is_active: true }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ display_name: 'Yotaabo', description: 'Provider profile', profile_status: 'draft' }] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ store_id: storeId, display_name: 'Yotaabo', profile_status: 'pending_review' }] });

    const response = await providerProfile(makeRequest('provider-profile', 'POST', { action: 'submit' }));
    const payload = await response.json();

    expect(response.status).toBe(202);
    expect(payload.profile.profile_status).toBe('pending_review');
    expect(mocks.query.mock.calls[2][0]).toContain("profile_status = 'pending_review'");
  });
});

describe('provider category participation authorization', () => {
  it('does not allow a provider admin to submit participation for another store', async () => {
    const response = await providerCategoryParticipation(
      new Request(`https://example.test/.netlify/functions/provider-category-participation?storeId=${categoryId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ categoryId }),
      }),
    );

    expect(response.status).toBe(403);
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('does not allow store admins to moderate category participation', async () => {
    const response = await adminProviderCategoryReviews(
      makeRequest('admin-provider-category-reviews', 'PATCH', {
        storeId,
        categoryId,
        decision: 'approved',
      }),
    );

    expect(response.status).toBe(403);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('does not allow store admins to moderate provider profiles', async () => {
    const response = await adminProviderProfileReviews(
      makeRequest('admin-provider-profile-reviews', 'PATCH', {
        storeId,
        decision: 'published',
      }),
    );

    expect(response.status).toBe(403);
    expect(mocks.query).not.toHaveBeenCalled();
  });
});

describe('platform provider moderation', () => {
  it('allows only super admins to publish provider profiles', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: '323e4567-e89b-42d3-a456-426614174000',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });
    mocks.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ store_id: storeId, display_name: 'Yotaabo', profile_status: 'published' }],
    });

    const response = await adminProviderProfileReviews(
      makeRequest('admin-provider-profile-reviews', 'PATCH', { storeId, decision: 'published' }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.profile.profile_status).toBe('published');
    expect(mocks.query.mock.calls[0][1]).toEqual([storeId, 'published']);
  });

  it('allows only super admins to approve provider category participation', async () => {
    mocks.requireAdmin.mockResolvedValue({
      id: '323e4567-e89b-42d3-a456-426614174000',
      role: 'super_admin',
      store_id: null,
      is_active: true,
    });
    mocks.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ store_id: storeId, marketplace_category_id: categoryId, participation_status: 'approved' }],
    });

    const response = await adminProviderCategoryReviews(
      makeRequest('admin-provider-category-reviews', 'PATCH', {
        storeId,
        categoryId,
        decision: 'approved',
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.participation.participation_status).toBe('approved');
    expect(mocks.query.mock.calls[0][1]).toEqual([
      storeId,
      categoryId,
      'approved',
      '323e4567-e89b-42d3-a456-426614174000',
      null,
    ]);
  });
});
