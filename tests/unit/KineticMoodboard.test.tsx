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
