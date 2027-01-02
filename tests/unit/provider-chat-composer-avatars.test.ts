import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('Provider Chats composer and avatars', () => {
  it('keeps the shared dock composer visible and identified in an open provider thread', () => {
    const composer = read('src/systems/homepage/discover/dock/composer/ChatComposer.tsx');
    expect(composer).toContain("conversationHistoryOpen && chatThreadOpen ? 'is-provider-chat-composer' : ''");
    expect(composer).toContain('ariaHidden={panelReserved || (conversationHistoryOpen && !chatThreadOpen)}');
    expect(composer).toContain("conversationHistoryOpen && chatThreadOpen");
    const shell = read('src/systems/homepage/discover/dock/DockShell.css');
    expect(shell).toContain('.simatu-client-dock.is-expanded>.simatu-request-area');
  });

  it('uses the same provider avatar in the conversation list and active thread header', () => {
    const list = read('src/systems/homepage/discover/dock/panels/provider-chats/ProviderChatList.tsx');
    const thread = read('src/systems/homepage/discover/dock/panels/provider-chats/ProviderChatThread.tsx');
    expect(list).toContain('<ProviderAvatar provider={conversation.provider} avatar={conversation.avatar} />');
    expect(thread).not.toContain('<ProviderAvatar');
    expect(thread).toContain('aria-label="Chat options"');
    expect(thread).toContain('<ProviderChatMenu');
    expect(thread).toContain('title={conversation.provider}');
  });

  it('uses the shared anchored floating dialog for chat actions', () => {
    const menu = read('src/systems/homepage/discover/dock/panels/provider-chats/ProviderChatMenu.tsx');
    expect(menu).toContain('<FloatingDialog');
    expect(menu).toContain('Visit profile');
    expect(menu).toContain('View bookings');
    expect(menu).toContain('Report provider');
    expect(menu).toContain('Delete conversation');
    expect(menu).toContain('<FloatingDialog');
  });

  it('supports provider photo URLs with a two-letter initials fallback', () => {
    const avatar = read('src/systems/homepage/discover/dock/panels/provider-chats/ProviderAvatar.tsx');
    const css = read('src/systems/homepage/discover/dock/panels/provider-chats/ProviderAvatar.css');
    expect(avatar).toContain('.slice(0, 2)');
    expect(avatar).toContain('avatar && <img src={avatar}');
    expect(avatar).toContain("event.currentTarget.style.display = 'none'");
    expect(css).toContain('.simatu-provider-avatar');
    expect(css).toContain('object-fit:cover');
  });
});
