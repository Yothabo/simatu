import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { GlobalCartProvider, useGlobalCart } from '../../src/shared/cart/CartContext';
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

function CartStateProbe() {
  const { cartItems } = useGlobalCart();
  return <output data-testid="cart-state">{JSON.stringify(cartItems)}</output>;
}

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

    expect(screen.getByRole('option', { name: /400 ml/ })).toBeInTheDocument();
    expect(screen.queryByText('Option · R 89.50')).not.toBeInTheDocument();
  });


  it('adds the selected stable variant and its governed attributes to the cart', async () => {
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
        <CartStateProbe />
      </GlobalCartProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));

    await waitFor(() => {
      const items = JSON.parse(screen.getByTestId('cart-state').textContent || '[]');
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        id: 'product-1',
        variantId: 'variant-400',
        variantName: '400 ml',
        variantOptions: { package_size: '400 ml' },
        name: 'Demo product · 400 ml',
      });
    });
  });


  it('fetches the requested product directly and renders its public description', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      products: [{
        ...product,
        description: 'Public product description from the API.',
        variants: [{ id: 'variant-api', price: '129.50', name: 'Standard' }],
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={['/product/product-1']}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(await screen.findByText('Public product description from the API.')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith('/api/marketplace-products?id=product-1', {
      headers: { Accept: 'application/json' },
    });
    expect(screen.getByText('R 129,50')).toBeInTheDocument();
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
