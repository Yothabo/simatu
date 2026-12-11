import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { GlobalCartProvider } from '../../src/shared/cart/CartContext';
import MarketplaceProductDetailPage from '../../src/systems/homepage/pages/MarketplaceProductDetailPage';

const product = {
  id: 'product-1',
  name: 'Demo product',
  description: 'Already available from the category catalogue.',
  price: 129.5,
  image_url: 'https://example.test/product.jpg',
  is_active: true,
  marketplace_visible: true,
  category_name: 'Pharmaceuticals',
  subcategory_name: 'Skin Care & Dermatology',
  variants: [{ id: 'variant-1', sku: 'DEMO-1', name: 'Standard', price: 129.5 }],
  attributes: [{ label: 'Volume', data_type: 'text', value: '100 ml' }],
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('MarketplaceProductDetailPage', () => {
  it('labels purchasable variants from approved attributes rather than raw option objects', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    const variantProduct = {
      ...product,
      variants: [{
        id: 'variant-400',
        price: 89.5,
        attributes: [{ attribute_key: 'package_size', label: 'Package size', value: '400 ml', unit: null }],
      }],
    };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product: variantProduct },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(screen.getByRole('option', { name: '400 ml · R 89.50' })).toBeInTheDocument();
    expect(screen.queryByText('Option · R 89.50')).not.toBeInTheDocument();
  });

  it('renders the catalogue product immediately while background revalidation is pending', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product, backgroundLocation: { pathname: '/discover/pharmaceuticals/products/skin-care' } },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage overlay />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Demo product' })).toBeInTheDocument();
    expect(screen.getByText('Already available from the category catalogue.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Product details' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.queryByText('Loading product…')).not.toBeInTheDocument();
  });
});
