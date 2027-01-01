import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adminThemes, buildAdminThemeStyle } from '../../src/design-system/themes/admin';

const foundation = readFileSync(resolve(process.cwd(), 'src/design-system/foundations/index.css'), 'utf8');
const semantic = readFileSync(resolve(process.cwd(), 'src/design-system/foundations/semantic.css'), 'utf8');
const legacyShowcaseFoundation = readFileSync(resolve(process.cwd(), 'src/design-system/styles/design-system/foundation.css'), 'utf8');

describe('central Simatu design foundations', () => {
  it('loads the homepage visual foundations through one canonical entrypoint', () => {
    for (const file of ['colors.css', 'spacing.css', 'sizing.css', 'typography.css', 'effects.css', 'motion.css', 'breakpoints.css', 'semantic.css']) {
      expect(foundation).toContain(`./${file}`);
    }
  });

  it('exposes workspace-neutral semantic tokens for shared UI', () => {
    expect(semantic).toContain('--simatu-color-canvas');
    expect(semantic).toContain('--simatu-font-family');
    expect(semantic).toContain('--simatu-space-4');
    expect(semantic).toContain('--simatu-ui-accent: var(--simatu-color-primary)');
    expect(semantic).toContain('--simatu-ui-surface: var(--simatu-color-surface)');
  });

  it('keeps legacy design-system showcase tokens mapped to central semantic tokens', () => {
    expect(legacyShowcaseFoundation).toContain('--sage: var(--simatu-color-primary)');
    expect(legacyShowcaseFoundation).toContain('--canvas: var(--simatu-color-canvas)');
    expect(legacyShowcaseFoundation).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it('keeps both legacy Admin theme modes on the same central visual foundation', () => {
    expect(adminThemes.light).toBe(adminThemes.dark);
    const style = buildAdminThemeStyle('dark') as Record<string, string>;
    expect(style['--admin-bg']).toBe('var(--hp-color-background)');
    expect(style['--admin-surface']).toBe('var(--hp-color-surface)');
    expect(style['--admin-accent']).toBe('var(--hp-color-primary)');
    expect(style['--admin-font-body']).toBe('var(--hp-font-family)');
    expect(style['--admin-space-md']).toBe('var(--hp-space-4)');
  });
});
