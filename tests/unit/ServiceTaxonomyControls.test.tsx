import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ServiceTaxonomyControls from '../../src/features/admin/components/ServiceTaxonomyControls';

const category = {
  slug: 'beauty-grooming',
  name: 'Beauty & Grooming',
  description: 'Beauty and grooming services.',
  sort_order: 10,
  discovery_visible: true,
  provider_onboarding_enabled: true,
  service_publishing_enabled: true,
  booking_request_enabled: true,
  waitlist_enabled: false,
  negotiation_enabled: false,
};
const subcategory = {
  slug: 'hair-styling-and-treatment',
  category_slug: 'beauty-grooming',
  name: 'Hair Styling And Treatment',
  sort_order: 10,
  discovery_visible: true,
  provider_onboarding_enabled: true,
  service_publishing_enabled: true,
  booking_request_enabled: true,
  waitlist_enabled: false,
  negotiation_enabled: false,
};

let fetchSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
    if (init?.method === 'PATCH') {
      return new Response(JSON.stringify({ taxonomy: { ...category, discovery_visible: false } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ categories: [category], subcategories: [subcategory] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
});

afterEach(() => {
  fetchSpy.mockRestore();
});

describe('service taxonomy capability controls', () => {
  it('loads category and subcategory switches from the protected taxonomy API', async () => {
    render(<ServiceTaxonomyControls accessToken="admin-token" />);

    expect(await screen.findByText('Beauty & Grooming')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/admin-marketplace-taxonomy?serviceTaxonomy=1',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }) }),
    );
    expect(screen.getAllByLabelText('Discovery visibility')[0]).toBeChecked();
    expect(screen.getAllByLabelText('Waitlist')[0]).not.toBeChecked();
  });

  it('persists a category capability change through the super-admin endpoint', async () => {
    render(<ServiceTaxonomyControls accessToken="admin-token" />);

    const discoverySwitch = (await screen.findAllByLabelText('Discovery visibility'))[0];
    fireEvent.click(discoverySwitch);

    await waitFor(() => {
      const patchCall = fetchSpy.mock.calls.find((call) => call[1]?.method === 'PATCH');
      expect(patchCall).toBeDefined();
      expect(JSON.parse(String(patchCall?.[1]?.body))).toEqual({
        type: 'service_category',
        slug: 'beauty-grooming',
        discovery_visible: false,
      });
    });
  });

  it('exposes subcategory switches within the parent category', async () => {
    render(<ServiceTaxonomyControls accessToken="admin-token" />);

    const categorySummary = await screen.findByText('Beauty & Grooming');
    fireEvent.click(categorySummary);
    expect(await screen.findByText('Hair Styling And Treatment')).toBeInTheDocument();
  });
});
