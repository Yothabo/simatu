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
    const carousel = screen.getByRole('group', { name: 'Account' });
    expect(within(carousel).getAllByRole('button')).toHaveLength(4);
    expect(within(carousel).getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('consolidates saved providers and services inside the profile hub', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Saved' }));
    expect(screen.getByRole('heading', { name: 'Saved for later' })).toBeInTheDocument();
    expect(screen.getByText(/Mandla Plumbing/)).toBeInTheDocument();
    expect(screen.getByText(/Amara Hair Studio/)).toBeInTheDocument();
  });

  it('opens the preferences section when reached through the former settings route', () => {
    render(<MemoryRouter initialEntries={['/settings']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Your preferences' })).toBeInTheDocument();
  });

  it('opens the saved section when reached through the former saved route', () => {
    render(<MemoryRouter initialEntries={['/saved']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Saved for later' })).toBeInTheDocument();
  });

  it('shows the client name as the page title rather than a generic My Profile label', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Naledi Khumalo' })).toBeInTheDocument();
    expect(screen.queryByText('My Profile')).not.toBeInTheDocument();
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
