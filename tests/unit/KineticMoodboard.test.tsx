import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import KineticMoodboard, { MOODBOARD_SUBCATEGORY_TILE_MANIFEST } from '../../src/systems/homepage/discover/KineticMoodboard';
import { DISCOVERY_MARKETS, DISCOVERY_SUBCATEGORIES } from '../../src/systems/homepage/discover/discovery-taxonomy';

class TestResizeObserver {
  private callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) { this.callback = callback; }
  observe(target: Element) {
    this.callback([{ target, contentRect: { width: 390, height: 844 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

describe('local-first KineticMoodboard', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', TestResizeObserver);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Database unavailable'); }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders a 64-tile subcategory-first Moodboard without category tiles', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    expect(MOODBOARD_SUBCATEGORY_TILE_MANIFEST).toHaveLength(64);
    expect(new Set(MOODBOARD_SUBCATEGORY_TILE_MANIFEST.map((item) => item.title.trim().toLocaleLowerCase())).size).toBe(64);
    expect(DISCOVERY_MARKETS).toHaveLength(18);
    const firstMarket = DISCOVERY_MARKETS[0];
    const firstSubcategory = DISCOVERY_SUBCATEGORIES[firstMarket.id][0];
    expect(screen.getByRole('button', { name: firstMarket.category + ': ' + firstSubcategory.title })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: firstMarket.category + ': ' + firstMarket.title })).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('opens the parent category context when a subcategory tile is selected', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    const firstMarket = DISCOVERY_MARKETS[0];
    const firstSubcategory = DISCOVERY_SUBCATEGORIES[firstMarket.id][0];
    fireEvent.click(screen.getByRole('button', { name: firstMarket.category + ': ' + firstSubcategory.title }));
    expect(screen.getByRole('heading', { name: firstMarket.category })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: firstSubcategory.title })).not.toBeInTheDocument();
    expect(screen.queryByText(firstSubcategory.description)).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('preserves every local subcategory when database access is unavailable', () => {
    const subcategoryCount = Object.values(DISCOVERY_SUBCATEGORIES).reduce((sum, entries) => sum + entries.length, 0);
    expect(subcategoryCount).toBe(183);
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    const beauty = DISCOVERY_MARKETS.find((market) => market.id === 'beauty-grooming')!;
    const firstBeautySubcategory = DISCOVERY_SUBCATEGORIES[beauty.id][0];
    fireEvent.click(screen.getByRole('button', { name: beauty.category + ': ' + firstBeautySubcategory.title }));
    expect(screen.getByRole('button', { name: 'Hair Styling And Treatment' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Barbering' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Makeup' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What would you like done?' })).toBeInTheDocument();
    expect(screen.getByText('Wash & Blow-dry')).toBeInTheDocument();
    expect(screen.getByText('Haircuts & Trims')).toBeInTheDocument();
    expect(screen.getByText('Silk Press')).toBeInTheDocument();
    expect(screen.getByText('Hair Treatments')).toBeInTheDocument();
    expect(screen.getByText('Wig Installation')).toBeInTheDocument();
    expect(screen.getByText('Loc Maintenance')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Wash & Blow-dry' })).not.toBeInTheDocument();
    const composer = screen.getByRole('textbox', { name: 'Let me help you' });
    expect(composer).toHaveAttribute('placeholder', "Tell me what you'd like done with your hair...");
    fireEvent.click(screen.getByRole('button', { name: 'Barbering' }));
    expect(composer).toHaveAttribute('placeholder', 'Tell me what haircut or grooming service you need...');
    expect(screen.queryByText('Service discovery is temporarily unavailable. Please try again shortly.')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('opens the booking conversations panel from the client dock', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Conversations' }));
    expect(screen.getByRole('heading', { name: 'Chats' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversations-heading-icon')).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversations-heading')).toHaveStyle({ borderBottom: '1px solid var(--hp-color-border)' });
    expect(screen.getByRole('navigation', { name: 'Chats' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Ask Simatu' })).not.toBeInTheDocument();
    expect(document.querySelector('.simatu-request-area')).toHaveClass('is-dock-panel', 'is-panel-reserved');
    expect(screen.getByRole('button', { name: /Lerato Cleaning Services/ })).toBeInTheDocument();
  });

  it('opens a separate Ask Simatu conversation on first send without entering provider Conversations', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    const composer = screen.getByRole('textbox', { name: 'Ask Simatu' });
    fireEvent.change(composer, { target: { value: 'I need a hairstylist for a wedding.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));

    expect(screen.getByRole('heading', { name: 'Ask Simatu' })).toBeInTheDocument();
    expect(screen.getByRole('log', { name: 'Your conversation with Simatu' })).toHaveTextContent('I need a hairstylist for a wedding.');
    expect(screen.getByRole('status')).toHaveTextContent('Simatu Intelligence is not connected yet');
    expect(screen.queryByRole('heading', { name: 'Chats' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Conversations' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens Ask Simatu from its own navigation tab and keeps it separate from provider chats', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Ask Simatu' }));
    expect(screen.getByRole('heading', { name: 'Ask Simatu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ask Simatu' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('heading', { name: 'Chats' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Notifications' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Me' })).toBeInTheDocument();
  });

  it('shows back, provider name and chat options without an avatar in an open chat', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Conversations' }));
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    expect(screen.getByRole('button', { name: 'Back to chats' })).toBeInTheDocument();
    expect(screen.getByText('Lerato Cleaning Services')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chat options' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-conversation-thread-heading .simatu-conversation-avatar')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Chats' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Message' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-request-area')).toHaveClass('is-dock-panel');
    expect(document.querySelector('.simatu-request-area')).not.toHaveClass('is-panel-reserved');
    expect(screen.queryByRole('button', { name: 'Close chats' })).not.toBeInTheDocument();
  });

  it('opens the attachment tray inside an open chat without closing the conversation', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Conversations' }));
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    const attachmentSlot = document.querySelector('.simatu-chat-attachment-slot');
    expect(attachmentSlot).toBeInTheDocument();
    expect(attachmentSlot).toHaveStyle({ height: '80px', minHeight: '80px' });
    fireEvent.click(screen.getByRole('button', { name: 'Add attachment' }));
    expect(screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' })).toBeInTheDocument();
    expect(document.querySelector('.simatu-chat-attachment-slot')).toBe(attachmentSlot);
    expect(screen.getByRole('menu', { name: 'Add an attachment' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Choose a photo/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Take a photo/ })).toBeInTheDocument();
  });

  it('previews a selected photo, uses the existing message field as its caption and sends both together', () => {
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:simatu-chat-photo'),
      revokeObjectURL: vi.fn(),
    });
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Conversations' }));
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add attachment' }));
    const photo = new File(['image-bytes'], 'appointment.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Choose photos'), { target: { files: [photo] } });

    expect(screen.getByRole('img', { name: 'appointment.jpg' })).toBeInTheDocument();
    const caption = screen.getByRole('textbox', { name: 'Message' });
    fireEvent.change(caption, { target: { value: 'Here is the location photo.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

    const conversation = screen.getByRole('region', { name: 'Lerato Cleaning Services conversation' });
    expect(conversation.querySelector('.simatu-conversation-message-media img')).toHaveAttribute('alt', 'appointment.jpg');
    expect(within(conversation).getByText('Here is the location photo.')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'appointment.jpg' })).toBeInTheDocument();
  });

  it('allows sending a photo without adding a caption', () => {
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:simatu-chat-photo-only'),
      revokeObjectURL: vi.fn(),
    });
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Conversations' }));
    fireEvent.click(screen.getByRole('button', { name: /Lerato Cleaning Services/ }));
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: { files: [new File(['image-bytes'], 'photo.jpg', { type: 'image/jpeg' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(document.querySelector('.simatu-conversation-message-media img')).toHaveAttribute('alt', 'photo.jpg');
  });

  it('keeps the expanded dock panel and composer reserve the same size across bottom panels', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Saved discoveries' }));
    const panelFrame = document.querySelector('.simatu-attachment-expansion-inner');
    expect(panelFrame).toBeInTheDocument();
    expect(document.querySelector('.simatu-request-area')).toHaveClass('is-panel-reserved');
    expect(document.querySelector('.simatu-request-area')).toHaveClass('is-dock-panel');
    expect(document.querySelector('.simatu-client-dock style')?.textContent).toContain('.simatu-attachment-expansion-inner{height:min(520px,max(240px,calc(var(--simatu-visible-height,100dvh)*.62)))');
    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(document.querySelector('.simatu-attachment-expansion-inner')).toBe(panelFrame);
    expect(document.querySelector('.simatu-request-area')).toHaveClass('is-panel-reserved', 'is-dock-panel');
  });

  it('uses the shared header, body, footer and tabs regions across dock panels', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(document.querySelector('.simatu-dock-panel-header')).toBeInTheDocument();
    expect(document.querySelector('.simatu-dock-panel-body')).toBeInTheDocument();
    expect(document.querySelector('.simatu-dock-panel-footer')).toBeInTheDocument();
    expect(document.querySelector('.simatu-dock-panel-tabs')).toBeInTheDocument();
    const dockStyles = document.querySelector('.simatu-client-dock style')?.textContent || '';
    expect(dockStyles).toContain('.simatu-client-dock.is-expanded>.simatu-client-nav{margin:0}');
    expect(dockStyles).toContain('.simatu-request-area.is-dock-panel{min-height:0;flex:0 0 auto;margin-top:auto}');
  });

  it('keeps the client dock fixed to the visible viewport', () => {
    render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    const dock = document.querySelector('.simatu-client-dock');
    expect(dock).toBeInTheDocument();
    expect(dock).toHaveStyle({ position: 'fixed' });
    expect(dock).toHaveStyle({ maxHeight: 'calc(var(--simatu-visible-height,100dvh) - 16px)' });
  });

  it('does not render the legacy floating search bar on the Moodboard or category view', () => {
    const { container } = render(<MemoryRouter><KineticMoodboard colorReveal interactive /></MemoryRouter>);
    expect(container.querySelector('.kinetic-moodboard__search-header')).not.toBeInTheDocument();
    expect(container.querySelector('.kinetic-moodboard__menu-button')).not.toBeInTheDocument();
    expect(container.querySelector('.kinetic-moodboard__search-results')).not.toBeInTheDocument();

    const firstMarket = DISCOVERY_MARKETS[0];
    const firstSubcategory = DISCOVERY_SUBCATEGORIES[firstMarket.id][0];
    fireEvent.click(screen.getByRole('button', { name: firstMarket.category + ': ' + firstSubcategory.title }));
    expect(screen.getByRole('heading', { name: firstMarket.category })).toBeInTheDocument();
    expect(container.querySelector('.kinetic-moodboard__search-header')).not.toBeInTheDocument();
    expect(container.querySelector('.kinetic-moodboard__menu-button')).not.toBeInTheDocument();
  });
});
