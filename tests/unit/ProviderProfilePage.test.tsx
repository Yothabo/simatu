import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ProviderProfilePage from '../../src/workspaces/client/pages/ProviderProfilePage';

describe('provider profile page', () => {
  it('matches the category hero composition and provides selectable service subcategories', () => {
    render(
      <MemoryRouter initialEntries={['/providers/cleaning']}>
        <Routes><Route path="/providers/:providerId" element={<ProviderProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Lerato Cleaning Services' })).toBeInTheDocument();
    const heroImage = screen.getByRole('img', { name: 'Cleaning & Hygiene' });
    expect(heroImage).toHaveAttribute('src', 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85');
    expect(heroImage).toHaveClass('simatu-discovery-page-shell__image');
    expect(screen.getByRole('main')).toHaveClass('simatu-discovery-page-shell');
    const subcategoryCarousel = screen.getByRole('group', { name: 'Services' });
    expect(subcategoryCarousel).toHaveClass('simatu-subcategory-carousel');
    expect(subcategoryCarousel).not.toHaveClass('provider-profile-subcategory-track');
    expect(within(subcategoryCarousel).getAllByRole('button')).toHaveLength(3);
    expect(within(subcategoryCarousel).getByRole('button', { name: 'Home cleaning' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('navigation', { name: 'Provider details' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Home cleaning' })).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Recent work' })).toBeInTheDocument();
    expect(screen.getByText(/Fictional sample provider for UI review/)).toBeInTheDocument();
  });

  it('switches the service preview when a carousel item is selected', () => {
    render(
      <MemoryRouter initialEntries={['/providers/cleaning']}>
        <Routes><Route path="/providers/:providerId" element={<ProviderProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Deep cleaning' }));
    expect(screen.getAllByRole('heading', { name: 'Deep cleaning' })).toHaveLength(2);
    expect(screen.getByText('A more detailed clean for spaces that need extra attention.')).toBeInTheDocument();
    expect(screen.getByText('From R750')).toBeInTheDocument();
  });

  it('keeps the category-style floating controls without a provider eyebrow', () => {
    render(
      <MemoryRouter initialEntries={['/providers/cleaning']}>
        <Routes><Route path="/providers/:providerId" element={<ProviderProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Back to previous page' })).toBeInTheDocument();
    expect(screen.queryByText('Service provider')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View bookings' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Share provider profile' })).toBeInTheDocument();
  });

  it('shows an unavailable state for an unknown provider', () => {
    render(
      <MemoryRouter initialEntries={['/providers/unknown']}>
        <Routes><Route path="/providers/:providerId" element={<ProviderProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Provider unavailable' })).toBeInTheDocument();
  });
});
