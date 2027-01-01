import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('attachment floating panel styling', () => {
  const dialogCss = readFileSync(
    resolve(process.cwd(), 'src/systems/homepage/discover/dock/shared/FloatingDialog.css'),
    'utf8',
  );
  const attachmentCss = readFileSync(
    resolve(process.cwd(), 'src/systems/homepage/discover/dock/shared/DockAttachmentMenu.css'),
    'utf8',
  );
  const composer = readFileSync(
    resolve(process.cwd(), 'src/systems/homepage/discover/dock/composer/ChatComposer.tsx'),
    'utf8',
  );

  it('inherits the shared floating surface treatment rather than defining its own panel shell', () => {
    expect(dialogCss).toContain('border-radius:20px');
    expect(dialogCss).toContain('background:var(--hp-color-surface)');
    expect(dialogCss).toContain('box-shadow:0 16px 42px rgba(0,0,0,.32)');
    expect(attachmentCss).not.toContain('background:var(--hp-color-surface)');
    expect(attachmentCss).not.toContain('border-radius:20px');
  });

  it('keeps attachment actions as a vertical menu anchored by the composer trigger', () => {
    expect(attachmentCss).toContain('min-height:44px');
    expect(composer).toContain('anchorRef={attachmentButtonRef}');
    expect(composer).toContain('ref={attachmentButtonRef}');
  });
});
