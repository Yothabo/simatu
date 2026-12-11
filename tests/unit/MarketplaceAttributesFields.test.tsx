import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import MarketplaceAttributesFields from '../../src/features/admin/components/product-form/components/fields/MarketplaceAttributesFields';
import type { AdminProduct, MarketplaceAttributeDefinition } from '../../src/features/admin/components/product-form/types';

vi.mock('../../src/features/admin/components/product-form/components/fields/VerifiedAttributeControl', () => ({
  default: () => null,
}));

const definitions: MarketplaceAttributeDefinition[] = [
  {
    id: 'public-manufacturer',
    attribute_key: 'manufacturer',
    label: 'Manufacturer',
    data_type: 'text',
    unit: null,
    validation: { audience: 'public' },
    is_required: false,
    is_filterable: true,
    show_on_card: false,
    show_in_detail: true,
    is_variant_defining: false,
    sort_order: 10,
  },
  {
    id: 'admin-supplier-cost',
    attribute_key: 'supplier_unit_cost',
    label: 'Supplier unit cost',
    data_type: 'number',
    unit: 'ZAR',
    validation: { audience: 'admin', minimum: 0 },
    is_required: false,
    is_filterable: false,
    show_on_card: false,
    show_in_detail: false,
    is_variant_defining: false,
    sort_order: 500,
  },
];

const form = {
  name: 'Example medicine',
  price: 50,
  category: '',
  category_id: null,
  subcategory: '',
  subcategory_id: null,
  description: null,
  public_description: null,
  image_url: null,
  is_active: true,
  marketplace_visible: false,
  sort_order: 0,
  sizes: [],
  order_count: 0,
  marketplace_category_slug: 'pharmaceuticals',
  marketplace_subcategory_id: '123e4567-e89b-42d3-a456-426614174000',
  attributes: [],
} satisfies AdminProduct;

describe('MarketplaceAttributesFields', () => {
  it('separates customer-facing attributes from internal administration fields', () => {
    render(
      <MarketplaceAttributesFields
        form={form}
        definitions={definitions}
        loading={false}
        error={null}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Customer-facing information' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Internal administration & compliance' })).toBeTruthy();
    expect(screen.getByLabelText('Manufacturer')).toBeTruthy();
    expect(screen.getByLabelText('Supplier unit cost')).toBeTruthy();
  });

  it('does not render the internal section when the category has no admin-only attributes', () => {
    render(
      <MarketplaceAttributesFields
        form={form}
        definitions={[definitions[0]]}
        loading={false}
        error={null}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Customer-facing information' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Internal administration & compliance' })).toBeNull();
  });
});
