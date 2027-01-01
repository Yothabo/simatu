/**
 * Admin compatibility typography API.
 * All values resolve from the central Simatu homepage design foundations.
 */
export const adminTypographyTokens = {
  family: {
    heading: 'var(--hp-font-family)',
    body: 'var(--hp-font-family)',
  },
  styles: {
    display: { fontSize: 'var(--hp-font-size-display)', lineHeight: 'var(--hp-line-height-tight)', fontWeight: 700 },
    pageTitle: { fontSize: 'var(--hp-font-size-xl)', lineHeight: 'var(--hp-line-height-tight)', fontWeight: 700 },
    heading1: { fontSize: 'var(--hp-font-size-lg)', lineHeight: 'var(--hp-line-height-normal)', fontWeight: 600 },
    heading2: { fontSize: 'var(--hp-font-size-base)', lineHeight: 'var(--hp-line-height-normal)', fontWeight: 600 },
    heading3: { fontSize: 'var(--hp-font-size-base)', lineHeight: 'var(--hp-line-height-normal)', fontWeight: 600 },
    bodyLarge: { fontSize: 'var(--hp-font-size-base)', lineHeight: 'var(--hp-line-height-relaxed)', fontWeight: 400 },
    body: { fontSize: 'var(--hp-font-size-sm)', lineHeight: 'var(--hp-line-height-relaxed)', fontWeight: 400 },
    bodySmall: { fontSize: 'var(--hp-font-size-sm)', lineHeight: 'var(--hp-line-height-normal)', fontWeight: 400 },
    label: { fontSize: 'var(--hp-font-size-xs)', lineHeight: 'var(--hp-line-height-normal)', fontWeight: 500 },
    caption: { fontSize: 'var(--hp-font-size-xs)', lineHeight: 'var(--hp-line-height-normal)', fontWeight: 400 },
    micro: { fontSize: 'var(--hp-font-size-xs)', lineHeight: 'var(--hp-line-height-normal)', fontWeight: 500 },
  },
} as const;

export const greetingTokens = {
  fontSize: 'clamp(1.125rem, 3vw + 0.5rem, 1.875rem)',
  lineHeight: 'clamp(1.75rem, 3vw + 0.875rem, 2.625rem)',
  fontWeight: 100,
} as const;

/** Legacy semantic aliases; the central foundations remain authoritative. */
export const adminTypography = {
  heading: adminTypographyTokens.family.heading,
  body: adminTypographyTokens.family.body,
  size: {
    pageTitle: adminTypographyTokens.styles.pageTitle.fontSize,
    sectionTitle: adminTypographyTokens.styles.heading1.fontSize,
    cardTitle: adminTypographyTokens.styles.heading3.fontSize,
    subsectionTitle: adminTypographyTokens.styles.heading3.fontSize,
    body: adminTypographyTokens.styles.body.fontSize,
    supporting: adminTypographyTokens.styles.bodySmall.fontSize,
    micro: adminTypographyTokens.styles.caption.fontSize,
  },
  weight: { thin: 100, extraLight: 200, normal: 400, medium: 500, semibold: 600, bold: 700 },
  lineHeight: {
    tight: 'var(--hp-line-height-tight)',
    heading: 'var(--hp-line-height-normal)',
    body: 'var(--hp-line-height-relaxed)',
    compact: 'var(--hp-line-height-normal)',
  },
} as const;
