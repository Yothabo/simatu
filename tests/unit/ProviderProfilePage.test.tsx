import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ProviderProfilePage from '../../src/workspaces/client/pages/ProviderProfilePage';

describe('provider profile page', () => {
  it('uses the category-detail composition with provider identity and detail chips', () => {
    render(
      <MemoryRouter initialEntries={['/providers/cleaning']}>
        <Routes><Route path="/providers/:providerId" element={<ProviderProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Lerato Cleaning Services' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Cleaning & Hygiene' })).toHaveAttribute('src', 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85');
    expect(screen.getByRole('navigation', { name: 'Provider details' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Services' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gallery' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Availability' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reviews' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'About' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Services' }));
    expect(screen.getByRole('button', { name: 'Services' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'Services' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'About' })).not.toBeInTheDocument();
  });

  it('provides the same floating back and action controls as the category hero', () => {
    render(
      <MemoryRouter initialEntries={['/providers/cleaning']}>
        <Routes><Route path="/providers/:providerId" element={<ProviderProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Back to Moodboard' })).toBeInTheDocument();
    expect(screen.getByText('Service provider')).toHaveClass('provider-profile-toolbar__eyebrow');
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
