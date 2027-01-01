import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('central dock icon tokens and active states', () => {
  const tokens = read('src/systems/homepage/discover/dock/shared/dock.tokens.css');

  it('defines muted inactive icons, white active icons and a subtle active background centrally', () => {
    expect(tokens).toContain('--dock-icon-muted: var(--hp-color-text-muted)');
    expect(tokens).toContain('--dock-icon-active: var(--hp-color-text)');
    expect(tokens).toContain('--dock-icon-active-background: color-mix(in srgb, var(--hp-color-text) 9%, transparent)');
    expect(tokens).toContain('--dock-icon-size: 20px');
    expect(tokens).not.toContain('--dock-icon-active: #fff');
  });

  it('uses the shared state and size tokens across dock controls', () => {
    const files = [
      'src/systems/homepage/discover/dock/DockNavigation.css',
      'src/systems/homepage/discover/dock/composer/ChatComposer.css',
      'src/systems/homepage/discover/dock/shared/DockPanelPrimitives.css',
      'src/systems/homepage/discover/dock/shared/DockAttachmentMenu.css',
      'src/systems/homepage/discover/dock/panels/more/MoreMenu.css',
      'src/systems/homepage/discover/dock/panels/calendar/CalendarPanel.css',
    ];
    for (const path of files) {
      const css = read(path);
      expect(css).toContain('var(--dock-icon-muted)');
      expect(css).toContain('var(--dock-icon-size)');
    }
  });

  it('limits persistent active styling to stateful dock tabs', () => {
    const navigation = read('src/systems/homepage/discover/dock/DockNavigation.css');
    const composer = read('src/systems/homepage/discover/dock/composer/ChatComposer.css');
    const header = read('src/systems/homepage/discover/dock/shared/DockPanelPrimitives.css');
    const more = read('src/systems/homepage/discover/dock/panels/more/MoreMenu.css');
    const attachment = read('src/systems/homepage/discover/dock/shared/DockAttachmentMenu.css');
    expect(navigation).toContain('.simatu-nav-button[aria-expanded=\'true\'],.simatu-nav-button[aria-current=\'page\']{background:var(--dock-icon-active-background);color:var(--dock-icon-active)}');
    expect(navigation).not.toContain('.simatu-nav-button:active{background:var(--dock-icon-active-background)');
    expect(navigation).toContain('.simatu-nav-button:hover{background:transparent;color:var(--dock-icon-muted)');
    expect(composer).toContain('background:var(--dock-icon-active-background);color:var(--dock-icon-active)');
    expect(header).toContain('background:var(--dock-icon-active-background);color:var(--dock-icon-active)');
    expect(more).toContain('background:var(--dock-icon-active-background);color:var(--hp-color-text)');
    expect(attachment).toContain('background:var(--dock-icon-active-background);color:var(--dock-icon-active)');
    const composerCss = read('src/systems/homepage/discover/dock/composer/ChatComposer.css');
    expect(composerCss).toContain('.simatu-dock-action.simatu-attachment-toggle[aria-expanded=\'true\']{background:transparent!important;color:var(--dock-icon-muted)!important');
    expect(composerCss).toContain('.simatu-attachment-toggle svg{width:var(--dock-icon-size);height:var(--dock-icon-size);color:var(--dock-icon-muted)');
  });

  it('does not hard-code white for dock action icons', () => {
    const composer = read('src/systems/homepage/discover/dock/composer/ChatComposer.css');
    expect(composer).not.toContain('color:#fff');
    expect(composer).not.toContain('color: #fff');
  });
});
