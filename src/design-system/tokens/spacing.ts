/**
 * Shared layout spacing compatibility API.
 * Values resolve to the central Simatu 4px-based spacing scale.
 */
export const spacing = {
  none: '0px',
  xxs: 'var(--hp-space-1)',
  xs: 'var(--hp-space-2)',
  sm: 'var(--hp-space-3)',
  md: 'var(--hp-space-4)',
  lg: 'var(--hp-space-5)',
  xl: 'var(--hp-space-6)',
  '2xl': 'var(--hp-space-8)',
  '3xl': 'var(--hp-space-10)',
  '4xl': 'var(--hp-space-12)',
  '5xl': 'var(--hp-space-16)',
} as const;

export const layoutSpacing = {
  pageGutter: 'var(--hp-space-4)',
  pageGutterWide: 'var(--hp-space-8)',
  pageBottom: 'var(--hp-space-16)',
  pageBottomWide: 'var(--hp-space-20)',
  contentWidth: 'var(--hp-size-content)',
  contentWidthWide: 'var(--hp-size-content-wide)',
  pageHeaderOffset: 'var(--hp-size-navigation-height)',
} as const;

export const shadows = {
  dropdown: '0 8px 24px rgba(0, 0, 0, 0.28)',
  mobileNavigation: '0 8px 24px rgba(0, 0, 0, 0.28)',
  modal: '0 16px 40px rgba(0, 0, 0, 0.36)',
} as const;

export const adminSpacingVariables = {
  '--admin-space-none': spacing.none,
  '--admin-space-xxs': spacing.xxs,
  '--admin-space-xs': spacing.xs,
  '--admin-space-sm': spacing.sm,
  '--admin-space-md': spacing.md,
  '--admin-space-lg': spacing.lg,
  '--admin-space-xl': spacing.xl,
  '--admin-space-2xl': spacing['2xl'],
  '--admin-space-3xl': spacing['3xl'],
  '--admin-space-4xl': spacing['4xl'],
  '--admin-space-5xl': spacing['5xl'],
  '--admin-layout-page-gutter': layoutSpacing.pageGutter,
  '--admin-layout-page-gutter-wide': layoutSpacing.pageGutterWide,
  '--admin-layout-page-bottom': layoutSpacing.pageBottom,
  '--admin-layout-page-bottom-wide': layoutSpacing.pageBottomWide,
  '--admin-layout-content-width': layoutSpacing.contentWidth,
  '--admin-layout-content-width-wide': layoutSpacing.contentWidthWide,
  '--admin-layout-page-header-offset': layoutSpacing.pageHeaderOffset,
  '--admin-shadow-mobile-nav': shadows.mobileNavigation,
  '--admin-bottom-nav-max-width': '28rem',
  '--admin-control-width-wide': '88px',
  '--admin-control-width-wider': '96px',
  '--admin-chip-width': '140px',
  '--admin-card-min-height': '240px',
  '--admin-card-grid-size': '32px',
  '--admin-chart-height': '220px',
  '--admin-stat-card-min-height': '160px',
  '--admin-control-height-compact': '32px',
} as const;

export const borderRadius = {
  default: '0px',
  large: 'var(--hp-radius-large)',
  extraLarge: 'var(--hp-radius-large)',
  circular: 'var(--hp-radius-circle)',
} as const;

export const borders = {
  subtle: 'var(--hp-border-subtle)',
  standard: 'var(--hp-color-border)',
  focus: '2px solid var(--hp-color-focus)',
} as const;
