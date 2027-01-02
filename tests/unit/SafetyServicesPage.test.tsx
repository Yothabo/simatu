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
    expect(screen.queryByRole('heading', { name: 'Make informed choices. Stay in control.' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'If you are in immediate danger' })).not.toBeInTheDocument();
    expect(screen.queryByText('YOUR SAFETY MATTERS')).not.toBeInTheDocument();
    expect(document.querySelector('.simatu-safety-page svg')).not.toBeInTheDocument();
    const carousel = screen.getByRole('group', { name: 'Safety topics' });
    expect(within(carousel).getAllByRole('button')).toHaveLength(9);
    expect(within(carousel).getByRole('button', { name: 'Choosing a provider' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches the safety guidance when a carousel topic is selected', () => {
    render(<MemoryRouter initialEntries={['/safety-services']}><SafetyServicesPage /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: 'Payments' }));
    expect(screen.getByRole('heading', { name: 'Pay with a clear record' })).toBeInTheDocument();
    expect(screen.getByText(/Check the recipient and payment details independently\. Be especially cautious if bank details change unexpectedly/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Payments' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Choosing a provider' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('switches topics when the page content is swiped horizontally', () => {
    render(<MemoryRouter initialEntries={['/safety-services']}><SafetyServicesPage /></MemoryRouter>);
    const content = document.querySelector('.simatu-discovery-page-shell__content');
    expect(content).not.toBeNull();

    fireEvent.touchStart(content as Element, { touches: [{ clientX: 260, clientY: 120 }] });
    fireEvent.touchEnd(content as Element, { changedTouches: [{ clientX: 150, clientY: 126 }] });

    expect(screen.getByRole('heading', { name: 'Ask the questions that matter' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Before booking' })).toHaveAttribute('aria-pressed', 'true');
  });


  it('switches to the previous topic when page content is swiped right', () => {
    render(<MemoryRouter initialEntries={['/safety-services']}><SafetyServicesPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Payments' }));
    const content = document.querySelector('.simatu-discovery-page-shell__content');
    expect(content).not.toBeNull();

    fireEvent.touchStart(content as Element, { touches: [{ clientX: 120, clientY: 100 }] });
    fireEvent.touchEnd(content as Element, { changedTouches: [{ clientX: 230, clientY: 104 }] });

    expect(screen.getByRole('heading', { name: 'Set expectations before work begins' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agreeing the service' })).toHaveAttribute('aria-pressed', 'true');
  });
\n  it('provides expanded guidance for privacy, property access and after-service close-out', () => {
    render(<MemoryRouter initialEntries={['/safety-services']}><SafetyServicesPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Privacy and information' }));
    expect(screen.getByRole('heading', { name: 'Share only what the service needs' })).toBeInTheDocument();
    expect(screen.getByText(/Do not share passwords, PINs, one-time codes/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Services at your property' }));
    expect(screen.getByRole('heading', { name: 'Prepare your space and protect your home' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'After the service' }));
    expect(screen.getByRole('heading', { name: 'Close out the work properly' })).toBeInTheDocument();
  });

  it('keeps emergency advice within the relevant safety topic instead of a separate warning banner', () => {
    render(<MemoryRouter initialEntries={['/safety-services']}><SafetyServicesPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'When something feels wrong' }));
    expect(screen.getByRole('heading', { name: 'You can stop and reassess' })).toBeInTheDocument();
    expect(screen.getByText(/For threats, violence, suspected crime or immediate danger/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'If you are in immediate danger' })).not.toBeInTheDocument();
  });
});
