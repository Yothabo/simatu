import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import VerifiedAttributeControl from '../../src/features/admin/components/product-form/components/fields/VerifiedAttributeControl';

vi.mock('../../src/features/admin/components/product-form/utils/verifyMarketplaceAttribute', () => ({
  verifyMarketplaceAttribute: vi.fn(),
}));

describe('VerifiedAttributeControl', () => {
  it('keeps verified boolean values typed as booleans', () => {
    const onValueChange = vi.fn();
    render(
      <VerifiedAttributeControl
        productId="product-1"
        attributeKey="prescription_required"
        dataType="boolean"
        value={true}
        onValueChange={onValueChange}
      />,
    );

    fireEvent.change(screen.getByLabelText('Attribute value requiring verification'), {
      target: { value: 'false' },
    });

    expect(onValueChange).toHaveBeenCalledWith(false);
  });

  it('supports free-form verified multi-select values as an array', () => {
    const onValueChange = vi.fn();
    render(
      <VerifiedAttributeControl
        productId="product-1"
        attributeKey="active_ingredients"
        dataType="multi_select"
        value={['ingredient-a']}
        onValueChange={onValueChange}
      />,
    );

    fireEvent.change(screen.getByLabelText('Attribute values requiring verification'), {
      target: { value: 'ingredient-a, ingredient-b\\ningredient-c' },
    });

    expect(onValueChange).toHaveBeenCalledWith([
      'ingredient-a',
      'ingredient-b',
      'ingredient-c',
    ]);
  });
});
