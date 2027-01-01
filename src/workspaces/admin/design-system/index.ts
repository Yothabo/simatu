/**
 * Admin-only design system public entrypoint.
 *
 * The implementation currently lives in src/design-system for compatibility
 * with existing imports. New Admin workspace code should import through this
 * boundary. Moving the implementation is a separate migration that must update
 * all existing consumers and preserve the Admin visual regression baseline.
 */
export * from '../../../design-system/components';
export * from '../../../design-system/tokens';
