import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import MarketplaceProductCard from '../../src/systems/homepage/discover/MarketplaceProductCard';

describe('MarketplaceProductCard', () => {
  it('renders the shared discovery image, product name and rounded ZAR price', () => {
    render(
      <MarketplaceProductCard
        product={{
          id: 'product-1',
          name: 'Daily Moisturiser',
          price: 129.5,
          image_url: 'https://example.test/moisturiser.jpg',
        }}
        onClick={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'View Daily Moisturiser' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Daily Moisturiser' })).toHaveAttribute('loading', 'lazy');
    expect(screen.getByRole('heading', { name: 'Daily Moisturiser' })).toBeTruthy();
    expect(screen.getByText(new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
      maximumFractionDigits: 0,
    }).format(129.5))).toBeTruthy();
  });

  it('uses the same card action for discovery and related-item navigation', () => {
    const onClick = vi.fn();
    render(
      <MarketplaceProductCard
        product={{ id: 'product-2', name: 'Gentle Cleanser', price: 80 }}
        onClick={onClick}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'View Gentle Cleanser' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
