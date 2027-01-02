import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import MyProfilePage from '../../src/workspaces/client/pages/MyProfilePage';

describe('My Profile page', () => {
  it('uses the shared category page shell and provides profile sections in the carousel', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('main')).toHaveClass('simatu-discovery-page-shell');
    const carousel = screen.getByRole('group', { name: 'Profile sections' });
    expect(within(carousel).getAllByRole('button')).toHaveLength(5);
    expect(within(carousel).getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('changes the profile information when a carousel section is selected', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Addresses' }));
    expect(screen.getByRole('heading', { name: 'Addresses' })).toBeInTheDocument();
    expect(screen.getByText('Not added')).toBeInTheDocument();
  });

  it('shows a distinct client identity and sample account information', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Naledi Khumalo' })).toBeInTheDocument();
    expect(screen.getByText('Client account · Johannesburg')).toBeInTheDocument();
    expect(screen.getByText(/Sample client information for UI review only/)).toBeInTheDocument();
  });

  it('keeps the hero fixed and makes only the page content vertically scrollable', () => {
    const css = readFileSync(
      resolve(process.cwd(), 'src/design-system/components/DiscoveryPageShell/DiscoveryPageShell.css'),
      'utf8',
    );
    expect(css).toMatch(/\.simatu-discovery-page-shell\{[^}]*overflow:hidden/);
    expect(css).toMatch(/\.simatu-discovery-page-shell__content\{[^}]*overflow-y:auto/);
    expect(css).toMatch(/\.simatu-discovery-page-shell__hero\{[^}]*flex:0 0 auto/);
  });
});
