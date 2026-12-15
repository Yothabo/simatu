import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import KineticMoodboard from '../../src/systems/homepage/discover/KineticMoodboard';
import { invalidateMarketplaceProductCache } from '../../src/shared/marketplace/marketplaceProducts';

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

describe('KineticMoodboard catalogue states', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
    vi.stubGlobal('ResizeObserver', TestResizeObserver);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ products: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    invalidateMarketplaceProductCache();
  });

  const pharmaceuticalsTile = {
    id: 'pharmaceuticals',
    image: '/pharmaceuticals.jpg',
    alt: 'Pharmaceuticals',
    category: 'Pharmaceuticals',
    title: 'Discover Pharmaceuticals',
  };

  it('shows one shared loading state instead of rendering empty section placeholders', async () => {
    invalidateMarketplaceProductCache();
    let resolveCatalogue!: (response: Response) => void;
    const catalogueResponse = new Promise<Response>((resolve) => {
      resolveCatalogue = resolve;
    });
    vi.mocked(fetch).mockReturnValue(catalogueResponse);

    render(
      <MemoryRouter>
        <KineticMoodboard items={[pharmaceuticalsTile]} interactive />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pharmaceuticals: Discover Pharmaceuticals' }));

    expect(screen.getByRole('status')).toHaveTextContent('Loading this collection…');
    expect(screen.getAllByText('Loading this collection…')).toHaveLength(1);
    for (const title of ['Trending products', 'Recommended', 'Popular', 'New arrivals', 'Featured', 'All products']) {
      expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
    }

    resolveCatalogue(new Response(JSON.stringify({ products: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));

    expect(await screen.findByText('No products here yet.')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('renders only the sections that contain eligible products', async () => {
    invalidateMarketplaceProductCache();
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      products: [{
        id: 'older-product',
        name: 'Everyday moisturiser',
        price: 89,
        category_name: 'Pharmaceuticals',
        category_slug: 'pharmaceuticals',
        subcategory_name: 'Skin Care & Dermatology',
        subcategory_slug: 'skin-care-dermatology',
        created_at: '2020-01-01T00:00:00.000Z',
      }],
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));

    render(
      <MemoryRouter>
        <KineticMoodboard items={[pharmaceuticalsTile]} interactive />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pharmaceuticals: Discover Pharmaceuticals' }));

    expect(await screen.findByRole('heading', { name: 'All products' })).toBeInTheDocument();
    for (const title of ['Trending products', 'Recommended', 'Popular', 'New arrivals', 'Featured']) {
      expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
    }
    expect(screen.queryByText(/will appear here when published products are available/i)).not.toBeInTheDocument();
  });

  it('does not render any merchandising section when its section has no products', async () => {
    invalidateMarketplaceProductCache();
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ products: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));

    render(
      <MemoryRouter>
        <KineticMoodboard items={[pharmaceuticalsTile]} interactive />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pharmaceuticals: Discover Pharmaceuticals' }));

    expect(await screen.findByText('No products here yet.')).toBeInTheDocument();
    expect(screen.queryByText(/will appear here when published products are available/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/No published products are available/i)).not.toBeInTheDocument();
    expect(screen.queryAllByRole('region', { name: /Trending products|Recommended|Popular|New arrivals|Featured|All products/ })).toHaveLength(0);
  });
});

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
