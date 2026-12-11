import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MarketplaceProductMoodboard from '../../src/systems/homepage/discover/MarketplaceProductMoodboard';

describe('MarketplaceProductMoodboard section visibility', () => {
  it('renders one shared empty state instead of six empty section messages', () => {
    render(
      <MemoryRouter>
        <MarketplaceProductMoodboard
          products={[]}
          categoryLabel="Pharmaceuticals"
          subcategoryLabel="Skin Care & Dermatology"
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('No products are available in this subcategory yet.')).toBeInTheDocument();
    expect(screen.getAllByText('No products are available in this subcategory yet.')).toHaveLength(1);
    for (const title of ['Recommended', 'Trending', 'Popular', 'New arrivals', 'Featured', 'All products']) {
      expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
    }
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
    expect(screen.queryByText('No products are available in this subcategory yet.')).not.toBeInTheDocument();
  });
});
