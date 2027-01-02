import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import MyProfilePage from '../../src/workspaces/client/pages/MyProfilePage';

describe('My Profile page', () => {
  it('uses the shared page shell with Profile, Preferences and Saved in the account carousel', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('main')).toHaveClass('simatu-discovery-page-shell');
    const carousel = screen.getByRole('group', { name: 'Account' });
    expect(within(carousel).getAllByRole('button')).toHaveLength(3);
    expect(within(carousel).getByRole('button', { name: 'Profile' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(carousel).queryByRole('button', { name: 'Overview' })).not.toBeInTheDocument();
  });

  it('keeps the profile focused on identity and essential account details', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Naledi Khumalo' })).toBeInTheDocument();
    expect(screen.getByText('naledi.khumalo@example.com')).toBeInTheDocument();
    expect(screen.getByText('+27 82 555 0148')).toBeInTheDocument();
    expect(screen.queryByText(/manage your saved services/i)).not.toBeInTheDocument();
  });

  it('consolidates saved providers and services inside the profile hub', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Saved' }));
    expect(screen.getByRole('heading', { name: 'Saved for later' })).toBeInTheDocument();
    expect(screen.getByText(/Mandla Plumbing/)).toBeInTheDocument();
    expect(screen.getByText(/Amara Hair Studio/)).toBeInTheDocument();
  });

  it('opens Simatu preferences from the former settings route', () => {
    render(<MemoryRouter initialEntries={['/settings']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Make Simatu work around you' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Finding the right service' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Provider matching' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Quotes, bookings & updates' })).toBeInTheDocument();
  });

  it('renders preference options as accessible switches that can be toggled', () => {
    render(<MemoryRouter initialEntries={['/settings']}><MyProfilePage /></MemoryRouter>);
    const experienceSwitch = screen.getByRole('switch', { name: 'Relevant experience' });
    expect(experienceSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(experienceSwitch);
    expect(experienceSwitch).toHaveAttribute('aria-checked', 'false');
    const budgetOptions = screen.getByRole('group', { name: 'How should I compare providers?' });
    const valueOption = within(budgetOptions).getByRole('button', { name: 'Best value' });
    expect(valueOption).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(valueOption);
    expect(valueOption).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/preference changes are not saved/i)).toBeInTheDocument();
  });

  it('renders saved services and providers as visual Moodboard tiles', () => {
    render(<MemoryRouter initialEntries={['/saved']}><MyProfilePage /></MemoryRouter>);
    const grid = screen.getByRole('region', { name: 'Saved services and providers' }).querySelector('.simatu-my-profile__saved-grid');
    expect(grid).toBeInTheDocument();
    expect(within(grid as HTMLElement).getAllByRole('article')).toHaveLength(3);
    expect(within(grid as HTMLElement).getByRole('img', { name: 'Hair styling and treatment' })).toBeInTheDocument();
    expect(within(grid as HTMLElement).getByRole('img', { name: 'Plumbing service' })).toBeInTheDocument();
  });

  it('allows a saved Moodboard tile to be removed and shows an empty state', () => {
    render(<MemoryRouter initialEntries={['/saved']}><MyProfilePage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Natural hair styling from saved' }));
    expect(screen.queryByText('Natural hair styling')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Plumbing repairs from saved' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Home cleaning from saved' }));
    expect(screen.getByRole('heading', { name: 'Your saved space is clear' })).toBeInTheDocument();
  });

  it('opens the saved section when reached through the former saved route', () => {
    render(<MemoryRouter initialEntries={['/saved']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Saved for later' })).toBeInTheDocument();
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
