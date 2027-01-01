import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('floating More menu layout', () => {
  const css = readFileSync(
    resolve(process.cwd(), 'src/systems/homepage/discover/dock/panels/more/MoreMenu.css'),
    'utf8',
  );

  it('uses a compact width instead of spanning the dock', () => {
    expect(css).toContain('width:min(360px,calc(100vw - 32px))');
    expect(css).not.toContain('width:min(620px,calc(100vw - 24px))');
  });

  it('removes divider lines between menu sections', () => {
    expect(css).toContain('.simatu-more-section+.simatu-more-section{border-top:0;padding-top:4px}');
    expect(css).not.toContain('border-top:1px solid var(--hp-color-border)');
  });
});
