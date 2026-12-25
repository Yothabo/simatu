import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithOtp: vi.fn(),
  verifyOtp: vi.fn(),
  signOut: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('../../src/systems/customer-identity', () => ({
  customerSupabase: {
    auth: {
      getSession: mocks.getSession,
      onAuthStateChange: mocks.onAuthStateChange,
      signInWithOtp: mocks.signInWithOtp,
      verifyOtp: mocks.verifyOtp,
      signOut: mocks.signOut,
    },
  },
}));

import CustomerProfilePage from '../../src/systems/marketplace/profile/CustomerProfilePage';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function renderPage() {
  mocks.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: mocks.unsubscribe } } });
  return render(<MemoryRouter><CustomerProfilePage /></MemoryRouter>);
}

describe('customer profile AI controls', () => {
  it('keeps account settings unavailable to guests and explains the account boundary', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    renderPage();

    expect(await screen.findByText('Sign in or create your account')).toBeTruthy();
    expect(screen.queryByText('AI behaviour')).toBeNull();
    expect(screen.queryByLabelText('Allow persistent shopping memory')).toBeNull();
  });

  it('shows customisation and independent consent controls only for an authenticated customer', async () => {
    const session = { access_token: 'customer-access-token', user: { id: 'customer-user' } };
    mocks.getSession.mockResolvedValue({ data: { session }, error: null });
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      customer: { customer_id: 'customer-id', display_name: null, preferred_name: null },
      ai_preferences: { response_style: 'balanced', proactive_assistance: false, quiet_mode: false },
      ai_consent: {
        personalisation: { enabled: false, decision: null, updated_at: null },
        persistent_memory: { enabled: false, decision: null, updated_at: null },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    renderPage();

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('AI behaviour')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Response style' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Allow persistent shopping memory/ })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/customer-account', expect.objectContaining({
      headers: { Authorization: 'Bearer customer-access-token' },
    }));
  });
});
