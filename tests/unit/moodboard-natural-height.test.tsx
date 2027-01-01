import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('selected category layout sizing', () => {
  const css = readFileSync(
    resolve(process.cwd(), 'src/systems/homepage/discover/moodboard/KineticMoodboard.css'),
    'utf8',
  );

  it('does not assign a fixed viewport height to the category hero', () => {
    expect(css).toContain('height:auto;min-height:0;aspect-ratio:16/9');
    expect(css).not.toContain('flex:0 0 30svh');
    expect(css).not.toContain('height:30svh');
  });

  it('lets the subcategory content expand naturally instead of clipping it into an inner scroller', () => {
    expect(css).toContain('flex:0 0 auto;width:100%;height:auto;min-height:unset;overflow:visible');
    expect(css).not.toContain('overflow-y:auto;overscroll-behavior-y:contain');
  });
});
