import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { GlobalCartProvider, MARKETPLACE_CART_KEY, useGlobalCart } from '../../src/shared/cart/CartContext';
import { invalidateMarketplaceProductCache } from '../../src/shared/marketplace/marketplaceProducts';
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

beforeEach(() => {
  invalidateMarketplaceProductCache();
  window.localStorage.removeItem(MARKETPLACE_CART_KEY);
  window.localStorage.removeItem('simatu:marketplace:wishlist');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('MarketplaceProductDetailPage navigation and related discovery', () => {
  it('keeps a compact product identity header with a circular back control above the scroll area', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product, categoryLabel: 'Pharmaceuticals', subcategoryLabel: 'Skin Care & Dermatology' },
        }]}>
          <Routes><Route path="/product/:productId" element={<MarketplaceProductDetailPage />} /></Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    const backButton = screen.getByRole('button', { name: 'Back to marketplace' });
    const header = backButton.closest('header');
    expect(header).not.toBeNull();
    expect(header).toHaveTextContent('Details');
    expect(header).toContainElement(screen.getByRole('button', { name: 'Add to wishlist' }));
    expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Demo product' }).closest('.marketplace-product-detail__hero-copy')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Demo product' }).closest('.marketplace-product-detail__gallery-content')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Demo product' }).closest('.marketplace-product-detail__gallery-main')).toBeNull();
    expect(screen.queryByText('Pharmaceuticals / Skin Care & Dermatology')).not.toBeInTheDocument();
    expect(screen.queryByText('Pharmaceuticals')).not.toBeInTheDocument();
    expect(screen.queryByText('Skin Care & Dermatology')).not.toBeInTheDocument();
    expect(screen.queryByText('Product details')).not.toBeInTheDocument();
    expect(header?.nextElementSibling).toHaveClass('marketplace-product-detail__scroll');
  });

  it('persists wishlist state from the product detail header', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{ pathname: '/product/product-1', state: { product } }]}>
          <Routes><Route path="/product/:productId" element={<MarketplaceProductDetailPage />} /></Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    const wishlistButton = await screen.findByRole('button', { name: 'Add to wishlist' });
    fireEvent.click(wishlistButton);
    expect(screen.getByRole('button', { name: 'Remove from wishlist' })).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(window.localStorage.getItem('simatu:marketplace:wishlist') || '[]')).toEqual([
      expect.objectContaining({ id: product.id, name: 'Demo product', category_name: 'Pharmaceuticals' }),
    ]);
  });

  it('returns product detail to the exact originating subcategory route', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: {
            product,
            backgroundLocation: { pathname: '/discover/pharmaceuticals/products/skin-care', search: '?sort=popular', hash: '#all-products' },
          },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage overlay />} />
            <Route path="/discover/:categoryId/products/:subcategoryId" element={<CurrentPathProbe />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back to marketplace' }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/discover/pharmaceuticals/products/skin-care');
  });


  it('shows related discovery products only when detail was opened from search', async () => {
    const related = {
      ...product,
      id: 'product-2',
      name: 'Related skincare product',
      price: 89,
      category_slug: 'pharmaceuticals',
      subcategory_slug: 'skin-care-dermatology',
    };
    const searched = {
      ...product,
      category_slug: 'pharmaceuticals',
      subcategory_slug: 'skin-care-dermatology',
    };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      return new Response(JSON.stringify({
        products: url.includes('?id=') ? [searched] : [searched, related],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product: searched, entryOrigin: 'search', searchQuery: 'skin' },
        }]}>
          <Routes><Route path="/product/:productId" element={<MarketplaceProductDetailPage />} /></Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(await screen.findByRole('region', { name: 'Discover more products' })).toBeInTheDocument();
    const relatedCard = screen.getByRole('button', { name: /Related skincare product/ });
    expect(relatedCard).toHaveClass('marketplace-product-detail__related-card');
    expect(relatedCard.parentElement).toHaveClass('marketplace-product-detail__related-grid');
  });

  it('does not show related discovery products when detail was opened from a subcategory', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product, entryOrigin: 'subcategory', categoryLabel: 'Pharmaceuticals', subcategoryLabel: 'Skin Care' },
        }]}>
          <Routes><Route path="/product/:productId" element={<MarketplaceProductDetailPage />} /></Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );
    expect(screen.queryByRole('region', { name: 'Discover more products' })).not.toBeInTheDocument();
  });

});

function CartStateProbe() {
  const { cartItems } = useGlobalCart();
  return <output data-testid="cart-state">{JSON.stringify(cartItems)}</output>;
}

function CurrentPathProbe() {
  const location = useLocation();
  return <output data-testid="current-path">{location.pathname}</output>;
}

describe('MarketplaceProductDetailPage', () => {
  it('calculates thumbnail inner corners from the outer radius and active border thickness', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));

    const { container } = render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{ pathname: '/product/product-1', state: { product } }]}>
          <Routes><Route path="/product/:productId" element={<MarketplaceProductDetailPage />} /></Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    const styles = Array.from(container.querySelectorAll('style')).map((style) => style.textContent || '').join('\n');
    expect(styles).toContain('border-radius: max(0px, calc(var(--gallery-card-radius) - var(--thumbnail-border-width)))');
    expect(styles).toContain('--thumbnail-border-width: 1px');
    expect(styles).toContain('--thumbnail-border-width: 2px');
  });

  it('switches the primary product image when a gallery thumbnail is selected', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    const galleryProduct = {
      ...product,
      images: [
        { url: 'https://example.test/product-front.jpg', alt: 'Front view' },
        { url: 'https://example.test/product-back.jpg', alt: 'Back view' },
        { url: 'https://example.test/product-detail.jpg', alt: 'Detail view' },
      ],
    };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{ pathname: '/product/product-1', state: { product: galleryProduct } }]}>
          <Routes><Route path="/product/:productId" element={<MarketplaceProductDetailPage />} /></Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(screen.getByRole('img', { name: 'Demo product' })).toHaveAttribute('src', galleryProduct.image_url);
    const backView = screen.getByRole('button', { name: 'Show product image 3' });
    fireEvent.click(backView);
    expect(screen.getByRole('img', { name: 'Back view' })).toHaveAttribute('src', 'https://example.test/product-back.jpg');
    expect(backView).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Show product image 1' })).toHaveAttribute('aria-pressed', 'false');
  });


  it('renders a complete customer-facing pharmaceutical skincare detail page', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    const oxyProduct = {
      ...product,
      id: 'oxy-daily',
      name: 'OXY DAILY MOIST SPF15 100ML',
      description: 'OXY Daily Moisturiser SPF 15 is a daily facial moisturiser in a 100 ml pack.',
      price: 79,
      variants: [{
        id: 'oxy-100ml',
        name: '100 ml',
        price: 79,
        attributes: [{ attribute_key: 'package_size', label: 'Package size', data_type: 'measurement', value: '100 ml' }],
      }],
      attributes: [
        { attribute_key: 'brand', label: 'Brand', data_type: 'text', value: 'OXY' },
        { attribute_key: 'dosage_form', label: 'Dosage form', data_type: 'select', value: 'lotion' },
        { attribute_key: 'skin_formulation', label: 'Skin formulation', data_type: 'select', value: 'sunscreen' },
        { attribute_key: 'sun_protection_factor', label: 'Sun protection factor (SPF)', data_type: 'number', value: 15 },
      ],
    };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/oxy-daily',
          state: { product: oxyProduct },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(screen.getByRole('heading', { name: 'OXY DAILY MOIST SPF15' })).toBeInTheDocument();
    expect(screen.getByText(oxyProduct.description)).toBeInTheDocument();
    expect(screen.getByText('Brand')).toBeInTheDocument();
    expect(screen.getByText('OXY')).toBeInTheDocument();
    expect(screen.getByText('Dosage form')).toBeInTheDocument();
    expect(screen.getByText('lotion')).toBeInTheDocument();
    expect(screen.getByText('Sun protection factor (SPF)')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('100 ml')).toBeInTheDocument();
    expect(screen.getByText('R 79,00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Increase 100 ml quantity' })).toBeInTheDocument();
    const purchasePanel = screen.getByRole('button', { name: 'Add to cart' }).closest('.marketplace-product-detail__purchase-panel');
    expect(purchasePanel).toHaveClass('marketplace-product-detail__purchase-panel');
    expect(purchasePanel?.querySelector('section[aria-label="Product options"]')).not.toBeNull();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });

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

    expect(screen.getByText('400 ml')).toBeInTheDocument();
    expect(screen.getByText('R 89,50')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByText('R 89,50', { selector: '.marketplace-product-detail__price' })).not.toBeInTheDocument();
  });


  it('removes a package count from the product title when the option already defines it', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    const firstAidProduct = {
      ...product,
      name: 'First-aid plasters 20 pieces',
      variants: [{ id: 'pack-20', name: '20 pieces', price: 19.99 }],
    };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{ pathname: '/product/product-1', state: { product: firstAidProduct } }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(screen.getByRole('heading', { name: 'First-aid plasters' })).toBeInTheDocument();
    expect(screen.getByText('20 pieces')).toBeInTheDocument();
  });

  it('does not repeat pack quantity in specifications when the option already states the count', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    const firstAidProduct = {
      ...product,
      name: 'First-aid plasters',
      variants: [{
        id: 'pack-20',
        name: '20 pieces',
        price: 19.99,
        attributes: [{ attribute_key: 'items_per_pack', label: 'Items per pack', value: 20 }],
      }],
      attributes: [
        { attribute_key: 'brand', label: 'Brand', value: 'Clicks' },
        { attribute_key: 'items_per_pack', label: 'Items per pack', value: 20 },
        { attribute_key: 'product_dimensions', label: 'Product dimensions', value: '7.6 cm x 1.9 cm' },
      ],
    };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{ pathname: '/product/product-1', state: { product: firstAidProduct } }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(screen.getByText('20 pieces')).toBeInTheDocument();
    expect(screen.getByText('Brand')).toBeInTheDocument();
    expect(screen.getByText('Clicks')).toBeInTheDocument();
    expect(screen.queryByText('Items per pack')).not.toBeInTheDocument();
    expect(screen.getByText('Product dimensions')).toBeInTheDocument();
  });

  it('keeps the product price beside the name and uses the original quantity control when there are no variants', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    const simpleProduct = { ...product, variants: [] };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{ pathname: '/product/product-1', state: { product: simpleProduct } }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(screen.getByText('R 129,50', { selector: '.marketplace-product-detail__price' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Increase quantity' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Options' })).not.toBeInTheDocument();
  });

  it('places specifications before options and sends Shop now to the cart', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{ pathname: '/product/product-1', state: { product } }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
            <Route path="/cart" element={<CurrentPathProbe />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    const specifications = screen.getByRole('heading', { name: 'Specifications' });
    const options = screen.getByRole('heading', { name: 'Options' });
    expect(specifications.compareDocumentPosition(options) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const shopNow = screen.getByRole('button', { name: 'Shop now' });
    const addToCart = screen.getByRole('button', { name: 'Add to cart' });
    expect(shopNow.compareDocumentPosition(addToCart) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Increase Standard quantity' }));
    fireEvent.click(shopNow);
    expect(await screen.findByTestId('current-path')).toHaveTextContent('/cart');
  });

  it('highlights unselected option quantity controls after either purchase action', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    const quantityControl = screen.getByLabelText('Standard quantity');
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(quantityControl).toHaveAttribute('aria-invalid', 'true');
    expect(quantityControl).toHaveStyle({ border: '1px solid #dc2626' });

    fireEvent.click(screen.getByRole('button', { name: 'Increase Standard quantity' }));
    expect(quantityControl).toHaveAttribute('aria-invalid', 'false');
    expect(quantityControl).not.toHaveStyle({ border: '1px solid #dc2626' });

    fireEvent.click(screen.getByRole('button', { name: 'Decrease Standard quantity' }));
    fireEvent.click(screen.getByRole('button', { name: 'Shop now' }));
    expect(quantityControl).toHaveAttribute('aria-invalid', 'true');
    expect(quantityControl).toHaveStyle({ borderColor: 'rgb(220, 38, 38)' });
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

    fireEvent.click(screen.getByRole('button', { name: 'Increase 400 ml quantity' }));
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


  it('adds multiple independently selected package options to the cart with their own quantities', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    const multiOptionProduct = {
      ...product,
      variants: [
        { id: 'variant-500', name: '500 ml', price: 500, attributes: [{ attribute_key: 'package_size', label: 'Package size', value: '500 ml' }] },
        { id: 'variant-400', name: '400 ml', price: 350, attributes: [{ attribute_key: 'package_size', label: 'Package size', value: '400 ml' }] },
        { id: 'variant-200', name: '200 ml', price: 120, attributes: [{ attribute_key: 'package_size', label: 'Package size', value: '200 ml' }] },
      ],
    };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product: multiOptionProduct },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
        <CartStateProbe />
      </GlobalCartProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Demo product' })).toBeInTheDocument();
    expect(screen.getByText('500 ml')).toBeInTheDocument();
    expect(screen.getByText('400 ml')).toBeInTheDocument();
    expect(screen.getByText('200 ml')).toBeInTheDocument();
    expect(screen.queryByText('R 129,50')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Increase 500 ml quantity' }));
    fireEvent.click(screen.getByRole('button', { name: 'Increase 500 ml quantity' }));
    fireEvent.click(screen.getByRole('button', { name: 'Increase 200 ml quantity' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));

    await waitFor(() => {
      const items = JSON.parse(screen.getByTestId('cart-state').textContent || '[]');
      expect(items).toHaveLength(2);
      expect(items).toEqual(expect.arrayContaining([
        expect.objectContaining({ variantId: 'variant-500', price: 'R 500.00', quantity: 2 }),
        expect.objectContaining({ variantId: 'variant-200', price: 'R 120.00', quantity: 1 }),
      ]));
    });
  });

  it('hides internal regulatory states and duplicate identity fields from customers', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    const internalProduct = {
      ...product,
      description: '',
      attributes: [
        { attribute_key: 'brand', label: 'Brand', data_type: 'text', value: 'OXY' },
        { attribute_key: 'medicine_schedule', label: 'Medicine schedule', data_type: 'select', value: 'not_assessed' },
        { attribute_key: 'product_identity', label: 'Product identity', data_type: 'text', value: 'OXY 10 % NIACINAMIDE SERUM' },
        { attribute_key: 'regulatory_classification', label: 'Regulatory classification', data_type: 'select', value: 'not_assessed' },
        { attribute_key: 'sale_eligibility', label: 'Sale eligibility', data_type: 'select', value: 'not_reviewed' },
      ],
    };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product: internalProduct },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(screen.getByText('Brand')).toBeInTheDocument();
    expect(screen.getByText('OXY')).toBeInTheDocument();
    expect(screen.queryByText('Medicine schedule')).not.toBeInTheDocument();
    expect(screen.queryByText('Product identity')).not.toBeInTheDocument();
    expect(screen.queryByText('Regulatory classification')).not.toBeInTheDocument();
    expect(screen.queryByText('Sale eligibility')).not.toBeInTheDocument();
    expect(screen.queryByText('Product information will be added soon.')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Specifications' })).toBeInTheDocument();
  });

  it('renders the explicit public_description field when description is absent', () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    const publicOnlyProduct = {
      ...product,
      description: null,
      public_description: 'A customer-ready description from the public product field.',
    };
    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product: publicOnlyProduct },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );
    expect(screen.getByText(publicOnlyProduct.public_description)).toBeInTheDocument();
  });

  it('does not silently present a partial discovery card when detail loading fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Product details are temporarily unavailable.'));
    const partialProduct = {
      ...product,
      description: '',
      public_description: '',
      attributes: [{ label: 'Brand', attribute_key: 'brand', value: 'OXY' }],
    };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product: partialProduct },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Product details are temporarily unavailable.');
    expect(screen.queryByRole('button', { name: 'Add to cart' })).not.toBeInTheDocument();
  });

  it('replaces a partial discovery card with the authoritative public description and specifications', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      products: [{
        ...product,
        public_description: 'A complete customer description from the product record.',
        attributes: [
          { attribute_key: 'brand', label: 'Brand', value: 'OXY' },
          { attribute_key: 'dosage_form', label: 'Dosage form', value: 'lotion' },
          { attribute_key: 'sun_protection_factor', label: 'Sun protection factor (SPF)', value: 15 },
        ],
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    const partialProduct = {
      ...product,
      description: '',
      public_description: '',
      attributes: [{ attribute_key: 'brand', label: 'Brand', value: 'OXY' }],
    };

    render(
      <GlobalCartProvider>
        <MemoryRouter initialEntries={[{
          pathname: '/product/product-1',
          state: { product: partialProduct },
        }]}>
          <Routes>
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </GlobalCartProvider>,
    );

    expect(await screen.findByText('A complete customer description from the product record.')).toBeInTheDocument();
    expect(screen.getByText('Dosage form')).toBeInTheDocument();
    expect(screen.getByText('lotion')).toBeInTheDocument();
    expect(screen.getByText('Sun protection factor (SPF)')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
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
