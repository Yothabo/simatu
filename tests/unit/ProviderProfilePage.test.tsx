import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ProviderProfilePage from '../../src/workspaces/client/pages/ProviderProfilePage';

describe('provider profile page', () => {
  it('renders the selected provider identity and honest profile availability states', () => {
    render(
      <MemoryRouter initialEntries={['/providers/cleaning']}>
        <Routes><Route path="/providers/:providerId" element={<ProviderProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Lerato Cleaning Services' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'About' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Services' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Availability' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Reviews' })).toBeInTheDocument();
    expect(screen.getByText(/No ratings are displayed until then/)).toBeInTheDocument();
  });

  it('shows an unavailable state for an unknown provider', () => {
    render(
      <MemoryRouter initialEntries={['/providers/unknown']}>
        <Routes><Route path="/providers/:providerId" element={<ProviderProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Profile unavailable' })).toBeInTheDocument();
  });
});
