import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ConversationPanel from '../../src/systems/homepage/discover/ConversationPanel';

const renderChats = () => render(
  <ConversationPanel onDraftChange={vi.fn()} onThreadChange={vi.fn()} />,
);

describe('client chats UI', () => {
  it('shows a simple chat list with names, latest messages and times', () => {
    renderChats();
    expect(screen.getByRole('heading', { name: 'Chats' })).toBeInTheDocument();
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
    fireEvent.click(screen.getByRole('button', { name: 'Back to chats' }));

    fireEvent.click(screen.getByRole('button', { name: /Tumi Visuals/ }));
    expect(document.querySelector('.simatu-conversation-message-meta .is-delivered')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to chats' }));

    fireEvent.click(screen.getByRole('button', { name: /Green Space Care/ }));
    expect(document.querySelector('.simatu-conversation-message-meta .is-read')).toBeInTheDocument();
  });

  it('opens the selected conversation with the provider name and messages', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    expect(screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversations-panel')).toHaveClass('is-thread-open');
    expect(document.querySelector('.simatu-conversations-panel')).toHaveStyle({ height: 'clamp(360px, 62vh, 520px)' });
    expect(screen.getByText('Hi, I wanted to confirm the arrival time for our appointment.')).toBeInTheDocument();
    expect(screen.getByText('Perfect, see you then.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to chats' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Chats' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Notifications' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close chats' })).not.toBeInTheDocument();
  });

  it('returns to the chat list', () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /The Hair Lounge/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to chats' }));
    expect(screen.getByRole('navigation', { name: 'Chats' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversations-panel')).not.toHaveClass('is-thread-open');
    expect(screen.getByRole('button', { name: /The Hair Lounge/ })).toBeInTheDocument();
  });

  it('adds a message sent through the shared Ask composer event', async () => {
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    window.dispatchEvent(new CustomEvent('simatu:chat-send', { detail: 'I will be there at nine.' }));
    await waitFor(() => expect(screen.getByText('I will be there at nine.')).toBeInTheDocument());
  });

  it('opens notifications from the chat header', () => {
    const listener = vi.fn();
    window.addEventListener('simatu:open-notifications', listener);
    renderChats();
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener('simatu:open-notifications', listener);
  });

});
