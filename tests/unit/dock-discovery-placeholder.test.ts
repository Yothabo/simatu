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

