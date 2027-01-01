/** Shared shape and elevation tokens mapped to the central homepage foundations. */
export const radiusTokens = {
  none: '0px',
  sm: 'var(--hp-radius-small)',
  md: 'var(--hp-radius-medium)',
  lg: 'var(--hp-radius-large)',
  xl: 'var(--hp-radius-large)',
  full: 'var(--hp-radius-pill)',
} as const;

/* The homepage language is primarily tonal and border-led, not shadow-led. */
export const elevationShadows = {
  none: 'none',
  xs: '0 1px 2px rgba(0, 0, 0, 0.18)',
  sm: '0 2px 4px rgba(0, 0, 0, 0.22)',
  md: '0 4px 12px rgba(0, 0, 0, 0.26)',
  lg: '0 8px 24px rgba(0, 0, 0, 0.30)',
  xl: '0 16px 40px rgba(0, 0, 0, 0.36)',
  darkXs: '0 1px 2px rgba(0, 0, 0, 0.18)',
  darkSm: '0 2px 4px rgba(0, 0, 0, 0.22)',
  darkMd: '0 4px 12px rgba(0, 0, 0, 0.26)',
  darkLg: '0 8px 24px rgba(0, 0, 0, 0.30)',
  darkXl: '0 16px 40px rgba(0, 0, 0, 0.36)',
} as const;
