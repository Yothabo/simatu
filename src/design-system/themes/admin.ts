import type { CSSProperties } from 'react';

import { adminTypography, adminTypographyTokens } from '../tokens/adminTypography';
import { adminSpacingVariables, spacing } from '../tokens/spacing';
import { elevationShadows, radiusTokens } from '../tokens/elevation';

/**
 * Admin compatibility theme backed by the shared Simatu homepage foundations.
 * Both legacy mode keys intentionally resolve to the same central visual system:
 * workspaces may not introduce a separate brand palette or typography.
 */
const centralTheme = {
  colorBg: 'var(--hp-color-background)',
  colorBgSurface: 'var(--hp-color-surface)',
  colorBgSurfaceSecondary: 'var(--hp-color-surface-raised)',
  colorBgSurfaceSecondaryHover: 'var(--simatu-color-surface-hover)',
  colorBgFillPrimary: 'var(--hp-color-primary)',
  colorBgFillPrimaryHover: 'var(--hp-color-primary-hover)',
  colorBgFillPrimaryActive: 'var(--hp-color-primary-hover)',
  colorBgFillDisabled: 'var(--hp-color-surface-raised)',
  colorTextPrimary: 'var(--hp-color-text)',
  colorTextSecondary: 'var(--hp-color-text-muted)',
  colorTextTertiary: 'var(--hp-palette-grey-400)',
  colorTextPrimaryDisabled: 'var(--hp-palette-grey-600)',
  colorTextAccent: 'var(--hp-color-primary)',
  colorTextOnAccent: 'var(--hp-color-on-primary)',
  colorBorderPrimary: 'var(--hp-color-border-strong)',
  colorBorderSecondary: 'var(--hp-color-border)',
  colorBorderTertiaryDefault: 'var(--hp-color-surface)',
  colorIconPrimary: 'var(--hp-color-text)',
  colorIconSecondary: 'var(--hp-color-text-muted)',
  colorIconSecondaryHover: 'var(--hp-color-text)',
  colorIconDisabled: 'var(--hp-palette-grey-600)',
  colorFocusRing: 'var(--hp-color-focus)',
  colorStatusSuccess: 'var(--hp-color-success)',
  colorBgStatusSuccess: 'var(--simatu-color-success-soft)',
  colorStatusWarning: 'var(--hp-color-warning)',
  colorBgStatusWarning: 'var(--simatu-color-warning-soft)',
  colorStatusDanger: 'var(--hp-color-danger)',
  colorBgStatusDanger: 'var(--simatu-color-danger-soft)',
} as const;

export const adminThemes = {
  light: centralTheme,
  dark: centralTheme,
} as const;

export type AdminThemeMode = keyof typeof adminThemes;

function toKebabCase(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

export function getAdminThemeCssVariables(mode: AdminThemeMode): CSSProperties {
  const theme = adminThemes[mode];
  const variables: Record<string, string> = {};

  Object.entries(theme).forEach(([key, value]) => {
    variables[`--ds-${toKebabCase(key)}`] = value;
  });

  Object.entries(adminTypographyTokens.styles).forEach(([name, style]) => {
    const tokenName = toKebabCase(name);
    variables[`--ds-font-size-${tokenName}`] = style.fontSize;
    variables[`--ds-line-height-${tokenName}`] = style.lineHeight;
    variables[`--ds-font-weight-${tokenName}`] = String(style.fontWeight);
  });

  variables['--ds-font-family-heading'] = adminTypographyTokens.family.heading;
  variables['--ds-font-family-body'] = adminTypographyTokens.family.body;

  const spacingVariables: Record<string, string> = {
    '1': spacing.xxs,
    '2': spacing.xs,
    '3': spacing.sm,
    '4': spacing.md,
    '5': spacing.lg,
    '6': spacing.xl,
    '8': spacing['2xl'],
    '10': spacing['3xl'],
    '12': spacing['4xl'],
    '16': spacing['5xl'],
  };
  Object.entries(spacingVariables).forEach(([key, value]) => {
    variables[`--ds-space-${key}`] = value;
  });
  Object.entries(radiusTokens).forEach(([key, value]) => {
    variables[`--ds-radius-${key}`] = value;
  });
  Object.entries(elevationShadows).forEach(([key, value]) => {
    variables[`--ds-shadow-${key}`] = value;
  });

  return variables as CSSProperties;
}

/** Legacy Admin CSS variable bridge. Every visual value resolves centrally. */
export function buildAdminThemeStyle(mode: AdminThemeMode): React.CSSProperties {
  const theme = adminThemes[mode];
  return {
    ...getAdminThemeCssVariables(mode),
    '--admin-bg': theme.colorBg,
    '--admin-surface': theme.colorBgSurface,
    '--admin-surface-subtle': theme.colorBgSurfaceSecondary,
    '--admin-surface-raised': theme.colorBgSurfaceSecondary,
    '--admin-text-primary': theme.colorTextPrimary,
    '--admin-text-secondary': theme.colorTextSecondary,
    '--admin-text-supporting': theme.colorTextSecondary,
    '--admin-text-muted': theme.colorTextTertiary,
    '--admin-text-disabled': theme.colorTextPrimaryDisabled,
    '--admin-border-subtle': theme.colorBorderSecondary,
    '--admin-border-strong': theme.colorBorderPrimary,
    '--admin-category-header-bg': 'var(--hp-color-surface-raised)',
    '--admin-hover': theme.colorBgSurfaceSecondaryHover,
    '--admin-accent': 'var(--hp-color-primary)',
    '--admin-accent-hover': 'var(--hp-color-primary-hover)',
    '--admin-accent-text': 'var(--hp-color-primary)',
    '--admin-accent-contrast': 'var(--hp-color-on-primary)',
    '--admin-on-accent': 'var(--hp-color-on-primary)',
    '--admin-focus': 'var(--hp-color-focus)',
    '--admin-shadow': elevationShadows.darkSm,
    '--admin-charcoal-40': 'color-mix(in srgb, var(--hp-color-text) 40%, transparent)',
    '--admin-charcoal-50': 'color-mix(in srgb, var(--hp-color-text) 50%, transparent)',
    '--admin-charcoal-70': 'color-mix(in srgb, var(--hp-color-text) 70%, transparent)',
    '--admin-card-order-media-surface': 'var(--hp-color-surface-raised)',
    '--admin-status-amber': 'var(--hp-color-warning)',
    '--admin-status-green': 'var(--hp-color-success)',
    '--admin-status-red': 'var(--hp-color-danger)',
    ...adminSpacingVariables,
    '--admin-font-heading': adminTypography.heading,
    '--admin-font-body': adminTypography.body,
    '--admin-size-page-title': adminTypography.size.pageTitle,
    '--admin-size-section-title': adminTypography.size.sectionTitle,
    '--admin-size-card-title': adminTypography.size.cardTitle,
    '--admin-size-subsection-title': adminTypography.size.subsectionTitle,
    '--admin-size-body': adminTypography.size.body,
    '--admin-size-supporting': adminTypography.size.supporting,
    '--admin-size-micro': adminTypography.size.micro,
    '--admin-weight-normal': adminTypography.weight.normal,
    '--admin-weight-medium': adminTypography.weight.medium,
    '--admin-weight-semibold': adminTypography.weight.semibold,
    '--admin-line-tight': adminTypography.lineHeight.tight,
    '--admin-line-heading': adminTypography.lineHeight.heading,
    '--admin-line-body': adminTypography.lineHeight.body,
    '--admin-line-compact': adminTypography.lineHeight.compact,
  } as React.CSSProperties;
}
