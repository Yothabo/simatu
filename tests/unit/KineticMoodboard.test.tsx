import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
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

function ProductOverlay() {
  const navigate = useNavigate();
  const location = useLocation();
  const entryOrigin = (location.state as { entryOrigin?: string } | null)?.entryOrigin || 'direct';
  return (
    <>
      <output data-testid="product-entry-origin">{entryOrigin}</output>
      <button type="button" onClick={() => navigate(-1)}>Return to search</button>
    </>
  );
}

function NavigationHarness() {
  const location = useLocation();
  const backgroundLocation = (location.state as { backgroundLocation?: typeof location } | null)?.backgroundLocation;
  return (
    <>
      <Routes location={backgroundLocation || location}>
        <Route path="/" element={<KineticMoodboard items={[]} colorReveal interactive />} />
      </Routes>
      {backgroundLocation && (
        <Routes>
          <Route path="/product/:productId" element={<ProductOverlay />} />
        </Routes>
      )}
    </>
  );
}

describe('KineticMoodboard predictive-search navigation', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
    vi.stubGlobal('ResizeObserver', TestResizeObserver);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      products: [{
        id: 'product-1',
        name: 'Demo product',
        price: 129.5,
        category_name: 'Pharmaceuticals',
        category_slug: 'pharmaceuticals',
        subcategory_name: 'Skin Care & Dermatology',
        subcategory_slug: 'skin-care',
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('restores the same query and predictive product results after returning from product details', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <NavigationHarness />
      </MemoryRouter>,
    );

    const search = screen.getByRole('searchbox', { name: 'Search the brand network' });
    fireEvent.change(search, { target: { value: 'demo' } });

    const result = await screen.findByRole('button', { name: 'Open Demo product' });
    fireEvent.click(result);
    expect(screen.getByRole('button', { name: 'Return to search' })).toBeInTheDocument();
    expect(screen.getByTestId('product-entry-origin')).toHaveTextContent('search');

    fireEvent.click(screen.getByRole('button', { name: 'Return to search' }));

    await waitFor(() => expect(screen.getByRole('searchbox', { name: 'Search the brand network' })).toHaveValue('demo'));
    expect(screen.getByRole('button', { name: 'Open Demo product' })).toBeInTheDocument();
  });
});
