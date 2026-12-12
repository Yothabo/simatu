import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import AdminProductDetailsModal from '../../src/features/admin/components/AdminProductDetailsModal';
import type { AdminRow } from '../../src/features/admin/types/admin.types';

const product = {
  id: 'product-1',
  created_at: '2026-12-12T00:00:00.000Z',
  name: 'OXY DAILY MOIST SPF15 100ML',
  price: 79,
  category: 'Pharmaceuticals',
  subcategory: 'Skin Care & Dermatology',
  description: 'Supplier reference and internal review note.',
  public_description: 'Daily facial moisturiser supplied in a 100 ml pack.',
  image_url: null,
  is_active: true,
  marketplace_visible: true,
  sort_order: 1,
  sizes: [],
  order_count: 0,
  attributes: [
    { attribute_key: 'brand', label: 'Brand', data_type: 'text', value: 'OXY' },
    { attribute_key: 'sun_protection_factor', label: 'Sun protection factor (SPF)', data_type: 'number', value: 15 },
    { attribute_key: 'active_ingredients', label: 'Active ingredients', data_type: 'multi_select', value: ['Salicylic Acid', 'Tea Tree Oil'], validation: { verifiedOnly: true }, verification_decision: null },
  ],
  variants: [{
    id: 'variant-1',
    sku: 'OXY-100ML',
    name: '100 ml',
    price: 79,
    attributes: [{ attribute_key: 'package_size', label: 'Package size', data_type: 'measurement', value: '100 ml' }],
  }],
} as unknown as AdminRow;

describe('AdminProductDetailsModal', () => {
  it('separates customer copy from internal notes and displays product and variant attributes', async () => {
    render(
      <AdminProductDetailsModal
        product={product}
        onClose={vi.fn()}
        onEdit={vi.fn()}
        onHide={vi.fn()}
        onShow={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(await screen.findByText('Daily facial moisturiser supplied in a 100 ml pack.')).toBeInTheDocument();
    expect(screen.getByText('Supplier reference and internal review note.')).toBeInTheDocument();
    expect(screen.getByText('Product attributes · Admin view')).toBeInTheDocument();
    expect(screen.getByText('OXY')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('Awaiting verification')).toBeInTheDocument();
    expect(screen.getByText('Variant specifications')).toBeInTheDocument();
    expect(screen.getAllByText('100 ml').length).toBeGreaterThan(0);
  });
});
