import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ActivityHistoryPage from '../../src/workspaces/client/pages/ActivityHistoryPage';
import ClientAccountPages from '../../src/workspaces/client/pages/ClientAccountPages';
import SafetyServicesPage from '../../src/workspaces/client/pages/SafetyServicesPage';
import NotFound from '../../src/pages/NotFound';
import ProviderProfilePage from '../../src/workspaces/client/pages/ProviderProfilePage';

const pages: Array<{ path: string; route?: string; Page: React.ComponentType; title: string }> = [
  { path: '/activity', Page: ActivityHistoryPage, title: 'Recent activity' },
  { path: '/profile', Page: ClientAccountPages, title: 'Naledi Khumalo' },
  { path: '/safety-services', Page: SafetyServicesPage, title: 'Safety Services' },
  { path: '/providers/cleaning', route: '/providers/:providerId', Page: ProviderProfilePage, title: 'Lerato Cleaning Services' },
  { path: '/missing', Page: NotFound, title: 'Page not found' },
];

describe('client page design-system adoption', () => {
  it.each(pages)('$path uses the shared category page shell', ({ path, Page, title }) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path={pages.find((item) => item.path === path)?.route || path} element={<Page />} /></Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('main')).toHaveClass('simatu-discovery-page-shell');
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Page actions' })).toBeInTheDocument();
  });
});
