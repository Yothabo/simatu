import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('shared dock panel lifecycle motion', () => {
  const sharedCss = read('src/systems/homepage/discover/dock/DockExpandedPanels.css');
  const expandedPanels = read('src/systems/homepage/discover/dock/DockExpandedPanels.tsx');
  const controller = read('src/systems/homepage/discover/dock/hooks/useDockController.ts');
  const smartChatCss = read('src/systems/homepage/discover/dock/panels/smart-chat/SmartChatPanel.css');
  const providerChatsCss = read('src/systems/homepage/discover/dock/panels/provider-chats/ProviderChatsPanel.css');

  it('loads one shared stylesheet for panel entry and exit lifecycle', () => {
    expect(expandedPanels).toContain("import './DockExpandedPanels.css'");
    expect(sharedCss).toContain('--dock-panel-open-duration:320ms');
    expect(sharedCss).toContain('--dock-panel-close-duration:220ms');
    expect(sharedCss).toContain('--dock-panel-open-ease:cubic-bezier(.16,1,.3,1)');
    expect(sharedCss).toContain('--dock-panel-close-ease:cubic-bezier(.4,0,1,1)');
    expect(sharedCss).toContain('.simatu-attachment-expansion.is-open>.simatu-attachment-expansion-inner>section{animation:simatu-dock-panel-enter');
    expect(sharedCss).toContain('.simatu-attachment-expansion{height:0;min-height:0;overflow:hidden;opacity:0');
    expect(sharedCss).toContain('.simatu-attachment-expansion.is-open{opacity:1;pointer-events:auto}');
    expect(sharedCss).toContain('@media(prefers-reduced-motion:reduce)');
  });

  it('takes dynamic height animation timing from the shared CSS tokens', () => {
    expect(controller).toContain("getPropertyValue(dockPanel ? '--dock-panel-open-duration' : '--dock-panel-close-duration')");
    expect(controller).toContain("getPropertyValue(dockPanel ? '--dock-panel-open-ease' : '--dock-panel-close-ease')");
    expect(controller).not.toContain('{ duration: dockPanel ? 320 : 220');
  });

  it('does not let an individual panel override shared panel lifecycle motion', () => {
    expect(smartChatCss).not.toContain('.simatu-assistant-panel.is-thread-view{animation:');
    expect(smartChatCss).not.toContain('.simatu-assistant-panel.is-list-view.is-returning{animation:');
    expect(smartChatCss).toContain('.simatu-assistant-panel.is-thread-view .simatu-assistant-body{animation:');
    expect(providerChatsCss).toContain('.simatu-conversations-view{');
    expect(providerChatsCss).toContain('.simatu-conversations-panel.is-thread-open .simatu-conversations-view.is-list');
  });
});
