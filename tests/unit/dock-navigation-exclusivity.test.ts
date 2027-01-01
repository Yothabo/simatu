import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('exclusive dock navigation surfaces', () => {
  const dock = read('src/systems/homepage/discover/dock/Dock.tsx');
  const navigation = read('src/systems/homepage/discover/dock/DockNavigation.tsx');

  it('closes every persistent or floating surface before running Explore', () => {
    const explore = dock.slice(dock.indexOf('const handleExplore'), dock.indexOf('const handleHome'));
    expect(explore).toContain('setMoreMenuOpen(false)');
    expect(explore).toContain('setChatAttachmentOpen(false)');
    expect(explore).toContain('setDockPanelSmoothly(null)');
    expect(explore).toContain('exploreRandomly()');
    expect(explore.indexOf('setDockPanelSmoothly(null)')).toBeLessThan(explore.indexOf('exploreRandomly()'));
    expect(dock).toContain('onMoodboard={category ? handleHome : handleExplore}');
  });

  it('allows only one persistent dock panel and dismisses More and attachment when switching', () => {
    const toggle = dock.slice(dock.indexOf('const handlePanelToggle'), dock.indexOf('const handleMoreToggle'));
    expect(toggle).toContain('setMoreMenuOpen(false)');
    expect(toggle).toContain('setChatAttachmentOpen(false)');
    expect(toggle).toContain('setDockPanelSmoothly(dockPanel === panel ? null : panel)');
    expect(dock).toContain("onCalendar={() => handlePanelToggle('recent')}");
    expect(dock).toContain("onSmartChat={() => handlePanelToggle('assistant')}");
    expect(dock).toContain("onProviderChats={() => handlePanelToggle('conversations')}");
  });

  it('closes the expanded panel before opening More and closes attachment', () => {
    const more = dock.slice(dock.indexOf('const handleMoreToggle'), dock.indexOf('return ('));
    expect(more).toContain('setChatAttachmentOpen(false)');
    expect(more).toContain('if (!moreMenuOpen) setDockPanelSmoothly(null)');
    expect(more).toContain('setMoreMenuOpen((open) => !open)');
    expect(dock).toContain('onMore={handleMoreToggle}');
  });

  it('marks only persistent open panels and the current Moodboard destination as active', () => {
    expect(navigation).toContain('aria-expanded={dockPanel === \'recent\'}');
    expect(navigation).toContain('aria-expanded={assistantConversationOpen}');
    expect(navigation).toContain('aria-expanded={dockPanel === \'conversations\'}');
    expect(navigation).toContain('aria-expanded={moreMenuOpen}');
    expect(navigation).toContain('!dockPanel && !assistantConversationOpen && !moreMenuOpen');
    expect(navigation).not.toContain('aria-current={category ?');
  });
});
