import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('shared dock panel header', () => {
  const primitive = read('src/systems/homepage/discover/dock/shared/DockPanelPrimitives.tsx');
  const css = read('src/systems/homepage/discover/dock/shared/DockPanelPrimitives.css');

  it('uses one shared header component across all panel views', () => {
    expect(primitive).toContain('export const DockPanelHeader');
    for (const path of [
      'src/systems/homepage/discover/dock/panels/calendar/CalendarPanel.tsx',
      'src/systems/homepage/discover/dock/panels/smart-chat/SmartChatPanel.tsx',
      'src/systems/homepage/discover/dock/panels/provider-chats/ProviderChatList.tsx',
      'src/systems/homepage/discover/dock/panels/provider-chats/ProviderChatThread.tsx',
      'src/systems/homepage/discover/dock/panels/saved-services/SavedServicesPanel.tsx',
    ]) {
      expect(read(path)).toContain('DockPanelHeader');
    }
  });

  it('keeps header geometry and typography centralized without a divider line', () => {
    expect(css).toContain('.simatu-dock-panel-header{display:flex;align-items:center;');
    expect(css).toContain('min-height:var(--dock-panel-header-height)');
    expect(css).toContain('padding:var(--dock-panel-header-padding)');
    expect(css).toContain('.simatu-dock-panel-header h2{');
    expect(css).toContain('border-bottom:0');
    expect(css).not.toContain('border-bottom:var(--dock-border-divider)');
  });

  it('uses the shared header action dimensions for Provider Chats notifications', () => {
    const list = read('src/systems/homepage/discover/dock/panels/provider-chats/ProviderChatList.tsx');
    const panelCss = read('src/systems/homepage/discover/dock/panels/provider-chats/ProviderChatList.css');
    expect(list).toContain('title="Provider Chats"');
    expect(list).toContain('icon={<FaComments aria-hidden="true" />}');
    expect(list).toContain('FaComments');
    expect(list).not.toContain('FaBell');
    expect(list).not.toContain('simatu:open-notifications');
    expect(css).toContain('.simatu-dock-panel-header-action{');
    expect(panelCss).not.toContain('.simatu-conversations-notifications{');
  });
});
