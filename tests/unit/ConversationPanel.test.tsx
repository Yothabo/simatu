import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ConversationPanel from '../../src/systems/homepage/discover/ConversationPanel';

describe('client booking conversations UI', () => {
  it('shows the booking-linked inbox and waits for a booking selection', () => {
    render(<ConversationPanel />);
    expect(screen.getByRole('heading', { name: 'Conversations' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Booking conversations' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversations-layout')).not.toHaveClass('has-selection');
    expect(screen.getByRole('region', { name: 'No conversation selected' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Home cleaning conversation' })).not.toBeInTheDocument();
    expect(screen.getByText('This conversation is linked to this booking only. Messages and attachments are temporary and are not added to your permanent booking record. The chat closes when the booking ends.')).toBeInTheDocument();
    expect(screen.getByLabelText('2 unread messages')).toBeInTheDocument();
  });

  it('does not open a chat until a confirmed booking conversation is selected', () => {
    render(<ConversationPanel />);
    expect(screen.getByRole('region', { name: 'No conversation selected' })).toBeInTheDocument();
    expect(screen.getByText('Chat is available only for a confirmed provider booking.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    expect(screen.getByRole('region', { name: 'Home cleaning conversation' })).toBeInTheDocument();
    expect(screen.getByText('SM-BOOK-1042')).toBeInTheDocument();
    expect(screen.getByText('14 January 2027 · 09:00')).toBeInTheDocument();
    expect(screen.getByText('Hi, I wanted to confirm the arrival time for our appointment.')).toBeInTheDocument();
  });

  it('switches between booking conversations and clears the selected unread indicator', () => {
    render(<ConversationPanel />);
    fireEvent.click(screen.getByRole('button', { name: /The Hair Lounge/ }));
    expect(screen.getByRole('region', { name: 'Braiding appointment conversation' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversations-layout')).toHaveClass('has-selection');
    expect(screen.getByText('Your appointment is confirmed. Please bring your preferred style reference.')).toBeInTheDocument();
    expect(screen.queryByLabelText('0 unread messages')).not.toBeInTheDocument();
  });

  it('returns from a message thread to the conversation list', () => {
    render(<ConversationPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    const backButton = document.querySelector('.simatu-conversation-back');
    expect(backButton).not.toBeNull();
    fireEvent.click(backButton as HTMLButtonElement);
    expect(screen.getByRole('region', { name: 'Home cleaning conversation' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversations-layout')).not.toHaveClass('has-selection');
    expect(screen.getByRole('navigation', { name: 'Booking conversations' })).toBeInTheDocument();
  });

  it('supports a local-only message composition preview without claiming delivery', () => {
    render(<ConversationPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Write a message' }), { target: { value: 'I will be there at nine.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send preview message' }));
    expect(screen.getAllByText('I will be there at nine.')).toHaveLength(2);
    expect(screen.getByText('Interface preview only. Messages and attachments are not delivered or saved.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Write a message' })).toHaveValue('');
  });

  it('allows a local attachment preview in the temporary chat composer', () => {
    const { container } = render(<ConversationPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    const file = new File(['preview'], 'appointment-reference.pdf', { type: 'application/pdf' });
    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).not.toBeNull();
    fireEvent.change(fileInput as HTMLInputElement, { target: { files: [file] } });
    expect(screen.getByText('appointment-reference.pdf')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send preview message' }));
    expect(screen.getByText('appointment-reference.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove attachment' })).not.toBeInTheDocument();
    expect(screen.getByText('Interface preview only. Messages and attachments are not delivered or saved.')).toBeInTheDocument();
  });

  it('closes through the dock panel callback', () => {
    const onClose = vi.fn();
    render(<ConversationPanel onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close conversations' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
