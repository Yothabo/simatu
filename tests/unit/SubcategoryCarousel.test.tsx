import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SubcategoryCarousel from '../../src/design-system/components/SubcategoryCarousel/SubcategoryCarousel';

const items = [
  { id: 'one', title: 'First topic' },
  { id: 'two', title: 'Second topic' },
  { id: 'three', title: 'Third topic' },
];

function ControlledCarousel({ onSelect = vi.fn(), initialId = 'one' }: { onSelect?: (id: string) => void; initialId?: string }) {
  const [selectedId, setSelectedId] = useState(initialId);
  return (
    <SubcategoryCarousel
      items={items}
      selectedId={selectedId}
      onSelect={(id) => {
        setSelectedId(id);
        onSelect(id);
      }}
    />
  );
}

describe('SubcategoryCarousel side-swipe navigation', () => {
  it('selects the next item when swiped left', () => {
    const onSelect = vi.fn();
    render(<ControlledCarousel onSelect={onSelect} />);
    const track = screen.getByRole('group', { name: 'Subcategories' });

    fireEvent.touchStart(track, { touches: [{ clientX: 220 }] });
    fireEvent.touchEnd(track, { changedTouches: [{ clientX: 130 }] });

    expect(onSelect).toHaveBeenCalledWith('two');
    expect(screen.getByRole('button', { name: 'Second topic' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('selects the previous item when swiped right', () => {
    const onSelect = vi.fn();
    render(<ControlledCarousel onSelect={onSelect} initialId="two" />);
    const track = screen.getByRole('group', { name: 'Subcategories' });

    fireEvent.touchStart(track, { touches: [{ clientX: 100 }] });
    fireEvent.touchEnd(track, { changedTouches: [{ clientX: 190 }] });

    expect(onSelect).toHaveBeenCalledWith('one');
    expect(screen.getByRole('button', { name: 'First topic' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('does not change selection for a short horizontal movement', () => {
    const onSelect = vi.fn();
    render(<ControlledCarousel onSelect={onSelect} />);
    const track = screen.getByRole('group', { name: 'Subcategories' });

    fireEvent.touchStart(track, { touches: [{ clientX: 180 }] });
    fireEvent.touchEnd(track, { changedTouches: [{ clientX: 150 }] });

    expect(onSelect).not.toHaveBeenCalled();
  });

  it('does not move beyond the first or last item', () => {
    const onSelect = vi.fn();
    render(<ControlledCarousel onSelect={onSelect} />);
    const track = screen.getByRole('group', { name: 'Subcategories' });

    fireEvent.touchStart(track, { touches: [{ clientX: 100 }] });
    fireEvent.touchEnd(track, { changedTouches: [{ clientX: 210 }] });

    expect(onSelect).not.toHaveBeenCalled();
  });
});
