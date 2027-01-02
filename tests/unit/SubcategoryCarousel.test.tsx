import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SubcategoryCarousel from '../../src/design-system/components/SubcategoryCarousel/SubcategoryCarousel';

const items = [
  { id: 'one', title: 'First topic' },
  { id: 'two', title: 'Second topic' },
  { id: 'three', title: 'Third topic' },
];

describe('SubcategoryCarousel', () => {
  it('selects an item when it is tapped', () => {
    const onSelect = vi.fn();
    render(<SubcategoryCarousel items={items} selectedId="one" onSelect={onSelect} />);

    fireEvent.click(screen.getByRole('button', { name: 'Second topic' }));

    expect(onSelect).toHaveBeenCalledWith('two');
  });

  it('does not hijack a horizontal swipe on the carousel track', () => {
    const onSelect = vi.fn();
    render(<SubcategoryCarousel items={items} selectedId="one" onSelect={onSelect} />);
    const track = screen.getByRole('group', { name: 'Subcategories' });

    fireEvent.touchStart(track, { touches: [{ clientX: 220, clientY: 80 }] });
    fireEvent.touchEnd(track, { changedTouches: [{ clientX: 120, clientY: 82 }] });

    expect(onSelect).not.toHaveBeenCalled();
  });

  it('exposes the selected item accessibly', () => {
    render(<SubcategoryCarousel items={items} selectedId="two" />);

    expect(screen.getByRole('button', { name: 'Second topic' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'First topic' })).toHaveAttribute('aria-pressed', 'false');
  });
});
