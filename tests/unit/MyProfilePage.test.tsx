import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import MyProfilePage from '../../src/workspaces/client/pages/MyProfilePage';
import { DISCOVERY_MARKETS } from '../../src/systems/homepage/discover/discovery-taxonomy';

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
    expect(screen.getAllByText('Naledi Khumalo')).toHaveLength(1);
    expect(screen.queryByText('NK')).not.toBeInTheDocument();
    expect(document.querySelector('.simatu-my-profile__avatar')).not.toBeInTheDocument();
    expect(screen.getByText('naledi.khumalo@example.com')).toBeInTheDocument();
    expect(screen.getByText('+27 82 555 0148')).toBeInTheDocument();
    expect(screen.queryByText('Preferred area')).not.toBeInTheDocument();
    expect(screen.queryByText('Randburg, Johannesburg')).not.toBeInTheDocument();
    expect(screen.queryByText(/manage your saved services/i)).not.toBeInTheDocument();
  });

  it('renders saved discoveries as Moodboard-style cards rather than a Moodboard board', () => {
    const savedCategory = DISCOVERY_MARKETS[0];
    localStorage.setItem('simatu-saved-discoveries', JSON.stringify([savedCategory]));
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Saved' }));
    const moodboard = screen.getByRole('region', { name: 'Saved categories' });
    expect(within(moodboard).getByRole('button', { name: savedCategory.title })).toHaveClass('kinetic-moodboard__tile');
    expect(moodboard).toHaveClass('kinetic-moodboard__saved-cards');
    expect(document.querySelector('.simatu-client-dock')).not.toBeInTheDocument();
    expect(within(moodboard).queryByText(savedCategory.title)).not.toBeInTheDocument();
    localStorage.removeItem('simatu-saved-discoveries');
  });

  it('opens Simatu preferences from the former settings route', () => {
    render(<MemoryRouter initialEntries={['/settings']}><MyProfilePage /></MemoryRouter>);
    expect(screen.queryByRole('heading', { name: 'Make Simatu work around you' })).not.toBeInTheDocument();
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
    const distanceOptions = screen.getByRole('group', { name: 'Provider search distance' });
    for (const distance of ['5', '10', '20', '30', '50', '100']) {
      expect(within(distanceOptions).getByRole('button', { name: `Up to ${distance} km` })).toBeInTheDocument();
    }
    expect(within(distanceOptions).getByRole('button', { name: 'Up to 20 km' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('switch', { name: 'At my location' })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: "At the provider's location" })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Walk-in services' })).not.toBeInTheDocument();
    expect(screen.queryByText(/preference changes are not saved/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Choose the balance Simatu should favour/)).not.toBeInTheDocument();
  });

  it('opens a saved category through the same Moodboard category navigation', () => {
    const savedCategory = DISCOVERY_MARKETS[0];
    localStorage.setItem('simatu-saved-discoveries', JSON.stringify([savedCategory]));
    render(<MemoryRouter initialEntries={['/saved']}><MyProfilePage /></MemoryRouter>);
    const moodboard = screen.getByRole('region', { name: 'Saved categories' });
    fireEvent.click(within(moodboard).getByRole('button', { name: savedCategory.title }));
    expect(screen.getByRole('heading', { name: savedCategory.category })).toBeInTheDocument();
    expect(document.querySelector('.simatu-client-dock')).toBeInTheDocument();
    localStorage.removeItem('simatu-saved-discoveries');
  });

  it('opens the saved section when reached through the former saved route', () => {
    render(<MemoryRouter initialEntries={['/saved']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('region', { name: 'Saved categories' })).toBeInTheDocument();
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
