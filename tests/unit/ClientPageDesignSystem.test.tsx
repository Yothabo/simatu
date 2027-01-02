import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ActivityHistoryPage from '../../src/workspaces/client/pages/ActivityHistoryPage';
import ClientAccountPages from '../../src/workspaces/client/pages/ClientAccountPages';
import SafetyServicesPage from '../../src/workspaces/client/pages/SafetyServicesPage';

describe('client page design-system adoption', () => {
  it.each([
    ['/activity', ActivityHistoryPage, 'Recent activity'],
    ['/profile', ClientAccountPages, 'My Profile'],
    ['/safety-services', SafetyServicesPage, 'Safety Services'],
  ])('%s uses the shared category page shell', (path, Page, title) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path={path} element={<Page />} /></Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('main')).toHaveClass('simatu-discovery-page-shell');
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Page actions' })).toBeInTheDocument();
  });
});
