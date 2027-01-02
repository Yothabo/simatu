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
    const subcategoryCarousel = screen.getByRole('group', { name: 'Provider services' });
    expect(subcategoryCarousel).toHaveClass('simatu-subcategory-carousel');
    expect(subcategoryCarousel).not.toHaveClass('provider-profile-subcategory-track');
    expect(within(subcategoryCarousel).getAllByRole('button')).toHaveLength(4);
    expect(within(subcategoryCarousel).getByRole('button', { name: 'Home cleaning' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('navigation', { name: 'Provider details' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Home cleaning' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'About the provider' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Training and credentials' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Recent work' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Client feedback' })).toBeInTheDocument();
    expect(screen.getByText('4.9 / 5 · 42 reviews')).toBeInTheDocument();
    expect(screen.getByText(/Not yet verified in this sample/)).toBeInTheDocument();
    expect(screen.getByText(/All details on this sample profile are fictional/)).toBeInTheDocument();
  });

  it('switches the service preview when a carousel item is selected', () => {
    render(
      <MemoryRouter initialEntries={['/providers/cleaning']}>
        <Routes><Route path="/providers/:providerId" element={<ProviderProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Deep cleaning' }));
    expect(screen.getByRole('heading', { name: 'Deep cleaning' })).toBeInTheDocument();
    expect(screen.getByText('A detailed clean for spaces that need extra attention.')).toBeInTheDocument();
    expect(screen.getByText('From R750')).toBeInTheDocument();
    expect(screen.getByText('4–7 hours')).toBeInTheDocument();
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
