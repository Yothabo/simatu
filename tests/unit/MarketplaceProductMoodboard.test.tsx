import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import MarketplaceProductMoodboard from '../../src/systems/homepage/discover/MarketplaceProductMoodboard';

describe('MarketplaceProductMoodboard section visibility', () => {
  it('renders one concise empty state without empty merchandising sections', () => {
    render(
      <MemoryRouter>
        <MarketplaceProductMoodboard
          products={[]}
          categoryLabel="Pharmaceuticals"
          subcategoryLabel="Skin Care & Dermatology"
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('No products here yet.')).toBeInTheDocument();
    expect(screen.getAllByRole('note')).toHaveLength(1);
    expect(screen.queryByText('Pharmaceuticals · Skin Care & Dermatology')).not.toBeInTheDocument();
    for (const title of ['Recommended', 'Trending', 'Popular', 'New arrivals', 'Featured', 'All products']) {
      expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
    }
  });

  it('uses one shared loading state instead of rendering section placeholders', () => {
    render(
      <MemoryRouter>
        <MarketplaceProductMoodboard
          products={[]}
          loading
          categoryLabel="Pharmaceuticals"
          subcategoryLabel="Skin Care & Dermatology"
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Finding products…');
    expect(screen.queryByText('No products here yet.')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Recommended' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'All products' })).not.toBeInTheDocument();
  });

  it('hides empty sections while keeping populated New arrivals and All products visible', () => {
    render(
      <MemoryRouter>
        <MarketplaceProductMoodboard
          products={[
            {
              id: 'new-product',
              name: 'Demo moisturiser',
              created_at: new Date().toISOString(),
              price: 89,
              image_url: 'https://example.test/moisturiser.jpg',
            },
          ]}
          categoryLabel="Pharmaceuticals"
          subcategoryLabel="Skin Care & Dermatology"
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'New arrivals' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'All products' })).toBeInTheDocument();
    for (const title of ['Recommended', 'Trending', 'Popular', 'Featured']) {
      expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
    }
    expect(screen.queryByText('No products here yet.')).not.toBeInTheDocument();
  });
});

describe('MarketplaceProductMoodboard product navigation', () => {
  function BackgroundLocationProbe() {
    const location = useLocation();
    const state = location.state as { backgroundLocation?: { pathname?: string } } | null;
    return <output data-testid="background-location">{state?.backgroundLocation?.pathname || 'none'}</output>;
  }

  function ProductOverlayReturn() {
    const navigate = useNavigate();
    return (
      <>
        <BackgroundLocationProbe />
        <button type="button" onClick={() => navigate(-1)}>Return to subcategory</button>
      </>
    );
  }

  function BackgroundRouteHarness() {
    const location = useLocation();
    const state = location.state as { backgroundLocation?: typeof location } | null;
    const backgroundLocation = state?.backgroundLocation;
    return (
      <>
        <Routes location={backgroundLocation || location}>
          <Route
            path="/discover/:categoryId/products/:subcategoryId"
            element={(
              <>
                <MarketplaceProductMoodboard
                  products={[{ id: 'product-1', name: 'Demo product', price: 129.5 }]}
                  categoryLabel="Pharmaceuticals"
                  subcategoryLabel="Skin Care & Dermatology"
                />
              </>
            )}
          />
        </Routes>
        {backgroundLocation && (
          <Routes>
            <Route path="/product/:productId" element={<ProductOverlayReturn />} />
          </Routes>
        )}
      </>
    );
  }

  it('returns to the same subcategory route and preserves its scroll position', () => {
    render(
      <MemoryRouter initialEntries={['/discover/pharmaceuticals/products/skin-care']}>
        <BackgroundRouteHarness />
      </MemoryRouter>,
    );

    const subcategory = screen.getByRole('region', { name: 'Skin Care & Dermatology products' });
    subcategory.scrollTop = 360;
    fireEvent.click(screen.getByRole('button', { name: 'View Demo product' }));

    expect(screen.getByTestId('background-location')).toHaveTextContent('/discover/pharmaceuticals/products/skin-care');
    expect(subcategory.scrollTop).toBe(360);
    fireEvent.click(screen.getByRole('button', { name: 'Return to subcategory' }));

    expect(screen.getByRole('region', { name: 'Skin Care & Dermatology products' })).toBe(subcategory);
    expect(subcategory.scrollTop).toBe(360);
  });
});
