import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('shared anchored floating dialog', () => {
  const dialog = read('src/systems/homepage/discover/dock/shared/FloatingDialog.tsx');
  const dialogCss = read('src/systems/homepage/discover/dock/shared/FloatingDialog.css');
  const moreMenu = read('src/systems/homepage/discover/dock/panels/more/MoreMenu.tsx');
  const composer = read('src/systems/homepage/discover/dock/composer/ChatComposer.tsx');
  const navigation = read('src/systems/homepage/discover/dock/DockNavigation.tsx');

  it('positions the shared dialog from its opening control and tracks viewport changes', () => {
    expect(dialog).toContain('anchorRef.current.getBoundingClientRect()');
    expect(dialog).toContain('window.addEventListener(\'resize\', updatePosition)');
    expect(dialog).toContain('window.addEventListener(\'scroll\', updatePosition, true)');
    expect(dialog).toContain('anchorRect.left + anchorRect.width / 2');
    expect(dialogCss).toContain('position:fixed');
  });

  it('uses the same shared dialog for More and attachment actions', () => {
    expect(moreMenu).toContain('<FloatingDialog');
    expect(moreMenu).toContain('anchorRef={anchorRef}');
    expect(composer).toContain('<FloatingDialog');
    expect(composer).toContain('anchorRef={attachmentButtonRef}');
  });

  it('connects each dialog to its own trigger button', () => {
    expect(navigation).toContain('ref={moreButtonRef}');
    expect(composer).toContain('ref={attachmentButtonRef}');
    expect(dialog).toContain('onClose={onClose}');
  });

  it('keeps the shared surface styling in one component stylesheet', () => {
    expect(dialogCss).toContain('border-radius:20px');
    expect(dialogCss).toContain('background:var(--hp-color-surface)');
    expect(dialogCss).toContain('box-shadow:0 16px 42px rgba(0,0,0,.32)');
  });
});
