import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { GlobalCartProvider, useGlobalCart, MARKETPLACE_CART_KEY } from '../../src/shared/cart/CartContext';

function CartHarness() {
  const { cartItems, addToCart } = useGlobalCart();
  return (
    <div>
      <button type="button" onClick={() => addToCart({
        id: 'product-1',
        name: 'Oxy 500 mg · 20 tablets',
        price: 'R 49.99',
        placeholderColor: 'bg-neutral-100',
        category: 'Pharmaceuticals',
        variantId: 'variant-20',
        variantName: '20 tablets',
        variantOptions: { package_size: '20 tablets' },
        quantity: 2,
      })}>
        Add variant
      </button>
      <output data-testid="cart-state">{JSON.stringify(cartItems)}</output>
    </div>
  );
}

afterEach(() => {
  window.localStorage.removeItem(MARKETPLACE_CART_KEY);
});

describe('marketplace cart variant persistence', () => {
  it('persists the stable variant ID and option snapshot across provider remounts', async () => {
    const firstRender = render(
      <GlobalCartProvider>
        <CartHarness />
      </GlobalCartProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add variant' }));

    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(MARKETPLACE_CART_KEY) || '[]');
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({
        id: 'product-1',
        variantId: 'variant-20',
        variantName: '20 tablets',
        variantOptions: { package_size: '20 tablets' },
        quantity: 2,
      });
    });

    firstRender.unmount();
    render(
      <GlobalCartProvider>
        <CartHarness />
      </GlobalCartProvider>,
    );

    const restored = JSON.parse(screen.getByTestId('cart-state').textContent || '[]');
    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({
      id: 'product-1',
      variantId: 'variant-20',
      variantName: '20 tablets',
      variantOptions: { package_size: '20 tablets' },
      quantity: 2,
    });
  });
});
