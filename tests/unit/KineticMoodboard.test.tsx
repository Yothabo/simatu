import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import KineticMoodboard from '../../src/systems/homepage/discover/KineticMoodboard';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES, MOODBOARD_TILE_MANIFEST } from '../../src/systems/homepage/discover/discovery-taxonomy';

class TestResizeObserver {
  private callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) { this.callback = callback; }
  observe(target: Element) {
    this.callback([{ target, contentRect: { width: 390, height: 844 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

describe('local-first KineticMoodboard', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', TestResizeObserver);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Database unavailable'); }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders the complete local 64-tile manifest before optional API metadata', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    expect(MOODBOARD_TILE_MANIFEST).toHaveLength(64);
    expect(DISCOVERY_MARKETS).toHaveLength(18);
    expect(screen.getByRole('button', { name: 'Beauty & Grooming: Personal grooming, beauty treatments and wellness services.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Home & Property: Repairs, maintenance, property care and home improvement services.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Technology & Digital: Technology, software, web, IT and digital expertise.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lifestyle & Personal Assistance: Personal assistance, household support and concierge services.' })).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('opens local category and subcategory navigation without loading provider data', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Beauty & Grooming: Personal grooming, beauty treatments and wellness services.' }));
    expect(screen.getByRole('heading', { name: 'Beauty & Grooming' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nails And Nail Art' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Skincare Treatments' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nails And Nail Art' }));
    expect(screen.getByRole('heading', { name: 'Nails And Nail Art' })).toBeInTheDocument();
    expect(screen.getByText('Nails And Nail Art services from independent providers.')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('preserves every local subcategory when database access is unavailable', () => {
    const subcategoryCount = Object.values(DISCOVERY_SUBCATEGORIES).reduce((sum, entries) => sum + entries.length, 0);
    expect(subcategoryCount).toBe(173);
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Beauty & Grooming: Personal grooming, beauty treatments and wellness services.' }));
    expect(screen.getByRole('button', { name: 'Hair Styling And Treatment' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Barbering' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Makeup' })).toBeInTheDocument();
    expect(screen.queryByText('Service discovery is temporarily unavailable. Please try again shortly.')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('offers category and subcategory predictive search only', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search categories and subcategories' }), {
      target: { value: 'Makeup' },
    });
    expect(screen.getByRole('button', { name: /Makeup.*Browse category/i })).toBeInTheDocument();
    expect(screen.queryByText('PRODUCTS')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Profile' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Join Network' })).not.toBeInTheDocument();
  });
});
