import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('central dock icon tokens', () => {
  const tokens = read('src/systems/homepage/discover/dock/shared/dock.tokens.css');

  it('defines one theme-aware white icon color and shared larger icon size', () => {
    expect(tokens).toContain('--dock-icon-color: var(--hp-color-text)');
    expect(tokens).toContain('--dock-icon-muted: var(--dock-icon-color)');
    expect(tokens).toContain('--dock-icon-active: var(--dock-icon-color)');
    expect(tokens).toContain('--dock-icon-muted-opacity: 1');
    expect(tokens).toContain('--dock-icon-size: 20px');
    expect(tokens).not.toContain('--dock-icon-active: #fff');
  });

  it('applies the shared icon token to navigation, composer, header, attachment and More controls', () => {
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
      expect(css).toContain('var(--dock-icon-color)');
      expect(css).toContain('var(--dock-icon-size)');
    }
  });

  it('does not hard-code white for dock action icons', () => {
    const composer = read('src/systems/homepage/discover/dock/composer/ChatComposer.css');
    expect(composer).not.toContain('color:#fff');
    expect(composer).not.toContain('color: #fff');
  });
});
