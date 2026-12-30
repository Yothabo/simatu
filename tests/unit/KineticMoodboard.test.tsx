import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import KineticMoodboard from '../../src/systems/homepage/discover/KineticMoodboard';

class TestIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

class TestResizeObserver {
  private callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) { this.callback = callback; }
  observe(target: Element) {
    this.callback([{ target, contentRect: { width: 390, height: 844 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

describe('service-first KineticMoodboard', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
    vi.stubGlobal('ResizeObserver', TestResizeObserver);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => new Response(
      JSON.stringify(String(input).includes('/api/provider-discovery') ? { services: [] } : { tiles: [] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps category and subcategory navigation without loading goods or exposing cart actions', async () => {
    const beautyTile = {
      id: 'beauty-grooming',
      image: '/beauty.jpg',
      alt: 'Beauty and care',
      category: 'Beauty & Grooming',
      title: 'Beauty services',
    };

    render(
      <MemoryRouter>
        <KineticMoodboard items={[beautyTile]} colorReveal interactive />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Beauty & Grooming: Beauty services' }));

    expect(screen.getByRole('heading', { name: 'Beauty & Grooming' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nails And Nail Art' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Skincare Treatments' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/No published providers match this service category yet/i)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
    expect(screen.queryByText(/products|checkout|shopping cart/i)).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalledWith('/api/marketplace-products', expect.anything());
  });

  it('keeps the full local category and subcategory catalogue when server metadata is partial', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/marketplace-discovery-tiles')) {
        return new Response(JSON.stringify({
          tiles: [{
            category_slug: 'beauty-grooming',
            category_name: 'Beauty & Grooming',
            subtitle: 'Beauty services',
            visible_subcategory_slugs: ['nails-and-nail-art'],
          }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ services: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);

    const categoryTile = await screen.findByRole('button', { name: 'Beauty & Grooming: Beauty services' });
    expect(categoryTile).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Home & Property: Repairs, maintenance, property care and home improvement services.' })).toBeInTheDocument();

    fireEvent.click(categoryTile);
    expect(await screen.findByRole('button', { name: 'Nails And Nail Art' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hair Styling And Treatment' })).toBeInTheDocument();
  });

  it('renders the local 64-tile Moodboard when the taxonomy API is unavailable', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes('/api/marketplace-discovery-tiles')) {
        throw new TypeError('Database unavailable');
      }
      return new Response(JSON.stringify({ services: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);

    expect(screen.getByRole('button', { name: 'Beauty & Grooming: Personal grooming, beauty treatments and wellness services.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Home & Property: Repairs, maintenance, property care and home improvement services.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Technology & Digital: Technology, software, web, IT and digital expertise.' })).toBeInTheDocument();
    expect(screen.queryByText('Service discovery is temporarily unavailable. Please try again shortly.')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Lifestyle & Personal Assistance: Personal assistance, household support and concierge services.' })).toBeInTheDocument();
  });

  it('offers category-only predictive search', () => {
    render(
      <MemoryRouter>
        <KineticMoodboard items={[]} colorReveal interactive />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search services and categories' }), {
      target: { value: 'Makeup' },
    });

    expect(screen.getByRole('button', { name: /Makeup.*Browse category/i })).toBeInTheDocument();
    expect(screen.queryByText('PRODUCTS')).not.toBeInTheDocument();
  });
});
