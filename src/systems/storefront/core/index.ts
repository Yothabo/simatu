export { CATEGORY_THEMES, getCategoryTheme } from './configuration/categoryTheme';
export type { CategoryTheme } from './configuration/categoryTheme';

export { STOREFRONTS, isStorefrontKey } from './configuration/storefronts';
export type {
  StorefrontCategory,
  StorefrontConfiguration,
  StorefrontDesignSystem,
  StorefrontKey,
} from './types/storefront';

export { StorefrontCartProvider, useCart } from './context/CartContext';
export { default as useStorefront } from './hooks/useStorefront';
export { default as StorefrontThemeProvider } from './components/StorefrontThemeProvider';
