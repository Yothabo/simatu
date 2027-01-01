import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('dock composer surface and attachment control', () => {
  const css = readFileSync(
    resolve(process.cwd(), 'src/systems/homepage/discover/dock/composer/ChatComposer.css'),
    'utf8',
  );
  const component = readFileSync(
    resolve(process.cwd(), 'src/systems/homepage/discover/dock/composer/ChatComposer.tsx'),
    'utf8',
  );

  it('keeps the input shell transparent with no border so the dock surface shows through', () => {
    expect(css).toContain('border:0;border-radius:0;background:transparent;background-color:transparent');
    expect(css).not.toContain('border:1px solid color-mix(in srgb,var(--hp-color-text) 15%,transparent)');
  });

  it('uses a plus icon for the attachment action', () => {
    expect(component).toContain('FaPlus');
    expect(component).toContain('<FaPlus aria-hidden="true" />');
    expect(component).not.toContain('FaPaperclip');
  });
});
