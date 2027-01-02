import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import SafetyServicesPage from '../../src/workspaces/client/pages/SafetyServicesPage';

describe('Safety Services page', () => {
  it('uses the shared page shell and provides a populated safety-topic carousel', () => {
    render(<MemoryRouter initialEntries={['/safety-services']}><SafetyServicesPage /></MemoryRouter>);

    expect(screen.getByRole('main')).toHaveClass('simatu-discovery-page-shell');
    expect(screen.getByRole('heading', { name: 'Safety Services' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Make informed choices. Stay in control.' })).toBeInTheDocument();
    expect(screen.queryByText('YOUR SAFETY MATTERS')).not.toBeInTheDocument();
    expect(document.querySelector('.simatu-safety-page svg')).not.toBeInTheDocument();
    const carousel = screen.getByRole('group', { name: 'Safety topics' });
    expect(within(carousel).getAllByRole('button')).toHaveLength(5);
    expect(within(carousel).getByRole('button', { name: 'Choosing a provider' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches the safety guidance when a carousel topic is selected', () => {
    render(<MemoryRouter initialEntries={['/safety-services']}><SafetyServicesPage /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: 'Payments' }));
    expect(screen.getByRole('heading', { name: 'Pay with a clear record' })).toBeInTheDocument();
    expect(screen.getByText('Independently check the recipient and payment details. Be cautious if bank details change unexpectedly.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Payments' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Choosing a provider' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps immediate-danger guidance visible regardless of the selected topic', () => {
    render(<MemoryRouter initialEntries={['/safety-services']}><SafetyServicesPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Meeting in person' }));
    expect(screen.getByRole('heading', { name: 'In immediate danger?' })).toBeInTheDocument();
    expect(screen.getByText(/Simatu is not an emergency-response service/)).toBeInTheDocument();
  });
});
