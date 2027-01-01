import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('dock surface styling', () => {
  const shellCss = readFileSync(resolve(process.cwd(), 'src/systems/homepage/discover/dock/DockShell.css'), 'utf8');
  const composerCss = readFileSync(resolve(process.cwd(), 'src/systems/homepage/discover/dock/composer/ChatComposer.css'), 'utf8');

  it('keeps the dock shell on the solid homepage charcoal surface', () => {
    expect(shellCss).toContain('background:var(--hp-color-background)');
    expect(shellCss).toContain('backdrop-filter:none');
    expect(shellCss).toContain('background-image:none');
  });

  it('uses the same solid charcoal surface for the composer instead of glass', () => {
    expect(composerCss).toContain('background:var(--hp-color-background)');
    expect(composerCss).toContain('backdrop-filter:none');
    expect(composerCss).not.toContain('blur(20px)');
    expect(composerCss).not.toContain('color-mix(in srgb,var(--hp-color-surface) 78%,transparent)');
  });
});
