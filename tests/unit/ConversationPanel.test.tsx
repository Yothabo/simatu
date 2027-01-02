import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ConversationPanel from '../../src/systems/homepage/discover/ConversationPanel';

const LocationProbe = () => {
  const { pathname } = useLocation();
  return <output data-testid="current-path">{pathname}</output>;
};

const renderChats = () => render(
  <MemoryRouter initialEntries={['/']}>
    <ConversationPanel onDraftChange={vi.fn()} onThreadChange={vi.fn()} />
    <LocationProbe />
  </MemoryRouter>,
);

describe('client chats UI', () => {
  it('shows a simple chat list with names, latest messages and times', () => {
    renderChats();
    expect(screen.getByRole('heading', { name: 'Provider Chats' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lerato Cleaning Services/ })).toBeInTheDocument();
    expect(screen.getAllByText('Perfect, see you then.').length).toBeGreaterThan(0);
    expect(screen.getByText('10:42')).toBeInTheDocument();
    expect(screen.getByLabelText('2 unread messages')).toBeInTheDocument();
    expect(screen.queryByText(/choose a booking/i)).not.toBeInTheDocument();
  });

  it('shows sent, delivered and read delivery states consistently in list and thread', () => {
    renderChats();
    const sentChat = screen.getByRole('button', { name: /Nandi Beauty Studio/ });
    const deliveredChat = screen.getByRole('button', { name: /Tumi Visuals/ });
    const readChat = screen.getByRole('button', { name: /Green Space Care/ });

    expect(sentChat.querySelector('.simatu-conversation-status .is-sent')).toBeInTheDocument();
    expect(deliveredChat.querySelector('.simatu-conversation-status .is-delivered')).toBeInTheDocument();
    expect(readChat.querySelector('.simatu-conversation-status .is-read')).toBeInTheDocument();

    fireEvent.click(sentChat);
    expect(document.querySelector('.simatu-conversation-message-meta .is-sent')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to conversations' }));

    fireEvent.click(screen.getByRole('button', { name: /Tumi Visuals/ }));
    expect(document.querySelector('.simatu-conversation-message-meta .is-delivered')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to conversations' }));

    fireEvent.click(screen.getByRole('button', { name: /Green Space Care/ }));
    expect(document.querySelector('.simatu-conversation-message-meta .is-read')).toBeInTheDocument();
  });

  it('opens the selected conversation with the provider name and messages', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    expect(screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversations-panel')).toHaveClass('is-thread-open');
    expect(screen.getByText('Hi, I wanted to confirm the arrival time for our appointment.')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' })).getByText('Perfect, see you then.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to conversations' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Provider Chats' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Notifications' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close chats' })).not.toBeInTheDocument();
  });

  it('returns to the chat list', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /The Hair Lounge/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to conversations' }));
    expect(screen.getByRole('navigation', { name: 'Provider Chats' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversations-panel')).not.toHaveClass('is-thread-open');
    expect(screen.getByRole('button', { name: /The Hair Lounge/ })).toBeInTheDocument();
  });

  it('adds a message sent through the shared Ask composer event', async () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    window.dispatchEvent(new CustomEvent('simatu:chat-send', { detail: 'I will be there at nine.' }));
    await waitFor(() => expect(within(screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' })).getByText('I will be there at nine.')).toBeInTheDocument());
  });

  it('allows a recently sent message to be edited through the message action tooltip', async () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    window.dispatchEvent(new CustomEvent('simatu:chat-send', { detail: 'Original message' }));
    const conversation = screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' });
    const ownMessage = await within(conversation).findByText('Original message');
    const ownMessageGroup = ownMessage.closest('[role="group"]');
    const editStartListener = vi.fn();
    window.addEventListener('simatu:chat-edit-start', editStartListener);
    fireEvent.click(ownMessageGroup!);
    fireEvent.click(screen.getByRole('button', { name: 'Edit message' }));
    expect(editStartListener).toHaveBeenCalledTimes(1);
    const editDetail = editStartListener.mock.calls[0][0] as CustomEvent<{ messageId: string; text: string }>;
    expect(editDetail.detail.text).toBe('Original message');
    window.removeEventListener('simatu:chat-edit-start', editStartListener);

    window.dispatchEvent(new CustomEvent('simatu:chat-edit-save', { detail: { messageId: editDetail.detail.messageId, text: 'Updated message' } }));
    await waitFor(() => expect(within(conversation).getByText('Updated message')).toBeInTheDocument());
    expect(screen.getByText('edited')).toBeInTheDocument();
  });

  it('deletes a sent message without asking who to delete it for', async () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    window.dispatchEvent(new CustomEvent('simatu:chat-send', { detail: 'Remove this message' }));
    const conversation = screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' });
    const message = await within(conversation).findByText('Remove this message');
    fireEvent.click(message.closest('[role="group"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Delete message' }));
    expect(await within(conversation).findByText('You deleted this message')).toBeInTheDocument();
    expect(within(conversation).queryByText('Remove this message')).not.toBeInTheDocument();
    expect(screen.queryByText(/delete for me|delete for everyone/i)).not.toBeInTheDocument();
  });

  it('uses the Provider Chats identity icon rather than a notifications action', () => {
    const { container } = renderChats();
    const header = container.querySelector('.simatu-dock-panel-header');
    expect(header?.querySelector('svg')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Notifications' })).not.toBeInTheDocument();
  });

  it('opens the provider relationship actions in the shared floating dialog', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    expect(screen.getByRole('dialog', { name: 'Provider chat actions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Visit profile' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View bookings' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Report provider' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete conversation' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save provider' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rate provider' })).not.toBeInTheDocument();
  });

  it('navigates to the selected provider profile and bookings pages', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    fireEvent.click(screen.getByRole('button', { name: 'Visit profile' }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/providers/cleaning');
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    fireEvent.click(screen.getByRole('button', { name: 'View bookings' }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/activity/bookings');
  });

  it('opens a report dialog and clearly indicates that reporting is not connected', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    fireEvent.click(screen.getByRole('button', { name: 'Report provider' }));
    expect(screen.getByRole('dialog', { name: 'Report provider' })).toBeInTheDocument();
    expect(screen.getByLabelText('Reason')).toBeInTheDocument();
    expect(screen.getByLabelText('Additional details (optional)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit report' })).toBeDisabled();
    expect(screen.getByText(/Nothing will be sent or stored/)).toBeInTheDocument();
  });

  it('requires confirmation before deleting a conversation', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete conversation' }));
    expect(screen.getByRole('dialog', { name: 'Confirm delete conversation' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Confirm delete conversation' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' })).toBeInTheDocument();
  });

  it('deletes the conversation only after confirmation', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete conversation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete conversation' }));
    expect(screen.queryByRole('region', { name: 'Lerato Cleaning Services conversation' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Lerato Cleaning Services/ })).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Provider Chats' })).toBeInTheDocument();
  });

  it('closes the chat options dialog when returning to the conversation list', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    expect(screen.getByRole('dialog', { name: 'Provider chat actions' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to conversations' }));
    expect(screen.queryByRole('dialog', { name: 'Provider chat actions' })).not.toBeInTheDocument();
  });

});
