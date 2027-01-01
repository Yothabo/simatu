import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDiscoveryPlaceholder } from '../../src/systems/homepage/discover/dock/composer/discovery-placeholder';

describe('getDiscoveryPlaceholder', () => {
  it('uses the specific beauty service prompt when one is defined', () => {
    expect(getDiscoveryPlaceholder('Beauty & Grooming', 'Hair Styling & Treatment'))
      .toBe("Tell me what you'd like done with your hair...");
  });

  it('uses a service-specific fallback for other subcategories', () => {
    expect(getDiscoveryPlaceholder('Home Services', 'Plumbing'))
      .toBe('Tell me what you need for plumbing...');
  });

  it('uses the selected category when no subcategory is selected', () => {
    expect(getDiscoveryPlaceholder('Home Services', ''))
      .toBe('Tell me what you need for home services...');
  });

  it('uses the neutral prompt when no discovery context is selected', () => {
    expect(getDiscoveryPlaceholder('', '')).toBe('Tell me what you need...');
  });
});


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
