import React, { useEffect } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../src/app/App';

const lifecycle = vi.hoisted(() => ({ discoveryMounts: 0 }));

vi.mock('../../src/workspaces/client', () => ({
  DiscoveryPage: () => {
    useEffect(() => {
      lifecycle.discoveryMounts += 1;
    }, []);
    return <div data-testid="persistent-discovery">Moodboard</div>;
  },
  ActivityHistoryPage: () => {
    const navigate = useNavigate();
    return <div>Activity <button type="button" onClick={() => navigate('/providers/cleaning')}>Open provider</button></div>;
  },
  ClientAccountPages: () => <div>Account</div>,
  SafetyServicesPage: () => <div>Safety</div>,
  ProviderProfilePage: () => <div>Provider profile</div>,
}));

vi.mock('../../src/workspaces/admin', () => ({ AdminPage: () => <div>Admin</div> }));
vi.mock('../../src/pages/NotFound', () => ({ default: () => <div>Not found</div> }));
vi.mock('../../src/pages/UpdatePassword', () => ({ default: () => <div>Update password</div> }));

describe('persistent client navigation', () => {
  beforeEach(() => {
    lifecycle.discoveryMounts = 0;
  });

  it('keeps the Moodboard mounted while client pages open above it', async () => {
    render(<MemoryRouter initialEntries={['/activity']}><AppRoutes /></MemoryRouter>);

    expect(await screen.findByText('Activity')).toBeInTheDocument();
    expect(screen.getByTestId('persistent-discovery')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open provider' }));

    expect(await screen.findByText('Provider profile')).toBeInTheDocument();
    expect(screen.getByTestId('persistent-discovery')).toBeInTheDocument();
    expect(lifecycle.discoveryMounts).toBe(1);
  });
});
