import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import MyProfilePage from '../../src/workspaces/client/pages/MyProfilePage';
import KineticMoodboard from '../../src/systems/homepage/discover/moodboard/KineticMoodboard';
import DiscoveryPage from '../../src/workspaces/client/pages/DiscoveryPage';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from '../../src/systems/homepage/discover/discovery-taxonomy';

describe('My Profile page', () => {
  it('uses directional swiping to move between Profile, Preferences and Saved', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getByRole('main')).toHaveClass('simatu-discovery-page-shell');
    const carousel = screen.getByRole('group', { name: 'Account' });
    expect(within(carousel).getAllByRole('button')).toHaveLength(3);
    expect(within(carousel).getByRole('button', { name: 'Profile' })).toHaveAttribute('aria-pressed', 'true');
    const content = document.querySelector('.simatu-discovery-page-shell__content') as HTMLElement;
    fireEvent.touchStart(content, { touches: [{ identifier: 1, clientX: 220, clientY: 120 }] });
    fireEvent.touchEnd(content, { changedTouches: [{ identifier: 1, clientX: 100, clientY: 124 }] });
    expect(screen.getByRole('heading', { name: 'Finding the right service' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-my-profile')).toHaveClass('simatu-my-profile--forward');

    fireEvent.touchStart(content, { touches: [{ identifier: 1, clientX: 100, clientY: 120 }] });
    fireEvent.touchEnd(content, { changedTouches: [{ identifier: 1, clientX: 220, clientY: 124 }] });
    expect(screen.getByText('naledi.khumalo@example.com')).toBeInTheDocument();
    expect(document.querySelector('.simatu-my-profile')).toHaveClass('simatu-my-profile--backward');
  });

  it('keeps the profile focused on identity and essential account details', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    expect(screen.getAllByText('Naledi Khumalo')).toHaveLength(1);
    expect(document.querySelector('.simatu-my-profile__avatar-add')).toBeInTheDocument();
    expect(screen.getByText('Profile photo')).toBeInTheDocument();
    const photoCard = document.querySelector('.simatu-my-profile__profile-photo-card');
    expect(photoCard?.querySelector('.simatu-my-profile__avatar')).toBeInTheDocument();
    expect(within(photoCard as HTMLElement).getByRole('button', { name: 'Edit profile photo' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-discovery-page-shell__hero [aria-label="Edit profile photo"]')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Choose profile photo')).toHaveAttribute('accept', 'image/*');
    expect(screen.getByText('naledi.khumalo@example.com')).toBeInTheDocument();
    expect(screen.getByText('+27 82 555 0148')).toBeInTheDocument();
    expect(screen.queryByText('Preferred area')).not.toBeInTheDocument();
    expect(screen.queryByText('Randburg, Johannesburg')).not.toBeInTheDocument();
    expect(screen.queryByText(/manage your saved services/i)).not.toBeInTheDocument();
  });

  it('places pen actions beside email and mobile titles and edits both values', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Edit email' }));
    const emailEditor = screen.getByRole('textbox', { name: 'Email' });
    expect(emailEditor).toHaveAttribute('data-placeholder', 'naledi.khumalo@example.com');
    expect(emailEditor).toHaveAttribute('contenteditable', 'true');
    expect(emailEditor.tagName).not.toBe('INPUT');
    expect(screen.queryByRole('button', { name: 'Cancel editing email' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit email' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save email' })).not.toBeInTheDocument();
    emailEditor.textContent = 'naledi.new@example.com';
    fireEvent.input(emailEditor);
    expect(screen.getByRole('button', { name: 'Save email' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save email' }));
    expect(screen.getByText('naledi.new@example.com')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit mobile' }));
    const mobileEditor = screen.getByRole('textbox', { name: 'Mobile' });
    expect(mobileEditor).toHaveAttribute('data-placeholder', '+27 82 555 0148');
    expect(mobileEditor).toHaveAttribute('contenteditable', 'true');
    expect(mobileEditor.tagName).not.toBe('INPUT');
    expect(screen.queryByRole('button', { name: 'Cancel editing mobile' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit mobile' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save mobile' })).not.toBeInTheDocument();
    mobileEditor.textContent = '+27 83 123 4567';
    fireEvent.input(mobileEditor);
    expect(screen.getByRole('button', { name: 'Save mobile' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save mobile' }));
    expect(screen.getByText('+27 83 123 4567')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit email' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit mobile' })).toBeInTheDocument();
  });


  it('keeps the prior contact value as a placeholder and discards edits on outside click', () => {
    render(<MemoryRouter initialEntries={['/profile']}><MyProfilePage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Edit email' }));
    const editor = screen.getByRole('textbox', { name: 'Email' });
    expect(editor).toHaveAttribute('data-placeholder', 'naledi.khumalo@example.com');
    expect(editor).toHaveAttribute('data-empty', 'true');

    editor.textContent = 'temporary@example.com';
    fireEvent.input(editor);
    expect(editor).toHaveAttribute('data-empty', 'false');
    expect(screen.getByRole('button', { name: 'Save email' })).toBeInTheDocument();

    fireEvent.pointerDown(document.body);
    expect(screen.getByText('naledi.khumalo@example.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit email' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Email' })).not.toBeInTheDocument();
  });

  it('starts with no saved categories instead of fabricated Saved content', () => {
    localStorage.removeItem('simatu-saved-discoveries');
    render(<MemoryRouter initialEntries={['/saved']}><MyProfilePage /></MemoryRouter>);
    const moodboard = screen.getByRole('region', { name: 'Saved categories' });
    expect(moodboard).toHaveClass('kinetic-moodboard__saved-cards');
    expect(within(moodboard).queryByRole('button')).not.toBeInTheDocument();
    expect(document.querySelector('.simatu-client-dock')).not.toBeInTheDocument();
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

  it('returns to Saved when a category opened from Saved is closed', () => {
    localStorage.removeItem('simatu-saved-discoveries');
    const savedCategory = DISCOVERY_MARKETS[0];
    const moodboard = render(<MemoryRouter><KineticMoodboard items={[savedCategory]} interactive colorReveal /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: savedCategory.title }));
    fireEvent.click(screen.getByRole('button', { name: 'Save category' }));
    expect(JSON.parse(localStorage.getItem('simatu-saved-discoveries') || '[]')).toEqual([savedCategory.id]);
    moodboard.unmount();

    render(
      <MemoryRouter initialEntries={['/saved']}>
        <DiscoveryPage />
        <Routes><Route path="/saved" element={<MyProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    const savedBoard = screen.getByRole('region', { name: 'Saved categories' });
    fireEvent.click(within(savedBoard).getByRole('button', { name: savedCategory.title }));
    expect(screen.getByRole('heading', { name: savedCategory.category })).toBeInTheDocument();
    const subcategories = screen.getByRole('group', { name: `${savedCategory.category} subcategories` });
    const expectedSubcategory = DISCOVERY_SUBCATEGORIES[savedCategory.id][0];
    expect(within(subcategories).getByRole('button', { name: expectedSubcategory.title })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Back to categories' }));
    expect(screen.getByRole('region', { name: 'Saved categories' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: savedCategory.category })).not.toBeInTheDocument();
    localStorage.removeItem('simatu-saved-discoveries');
  });

  it('resynchronises the account carousel when the same page instance receives a new route', () => {
    function RouteControls() {
      const navigate = useNavigate();
      return <button type="button" onClick={() => navigate('/saved')}>Open Saved route</button>;
    }

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <RouteControls />
        <Routes><Route path="*" element={<MyProfilePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('+27 82 555 0148')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Saved route' }));
    expect(screen.getByRole('region', { name: 'Saved categories' })).toBeInTheDocument();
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
