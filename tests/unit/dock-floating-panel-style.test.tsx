import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('attachment floating panel styling', () => {
  const menuCss = readFileSync(
    resolve(process.cwd(), 'src/systems/homepage/discover/dock/shared/DockAttachmentMenu.css'),
    'utf8',
  );
  const composerCss = readFileSync(
    resolve(process.cwd(), 'src/systems/homepage/discover/dock/composer/ChatComposer.css'),
    'utf8',
  );

  it('uses the standard compact floating surface treatment', () => {
    expect(menuCss).toContain('width:min(360px,calc(100vw - 32px))');
    expect(menuCss).toContain('border-radius:20px');
    expect(menuCss).toContain('background:var(--hp-color-surface)');
    expect(menuCss).toContain('box-shadow:0 16px 42px rgba(0,0,0,.32)');
  });

  it('presents attachment actions as a vertical, centred menu above the composer', () => {
    expect(menuCss).toContain('flex-direction:column');
    expect(menuCss).toContain('min-height:44px');
    expect(composerCss).toContain('align-items:center;min-height:0;pointer-events:none');
  });
});
