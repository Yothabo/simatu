import type { ReactNode } from 'react';

/** Sections exposed by the service-only administrator experience. */
export type Tab = 'overview' | 'services' | 'activities' | 'marketplace' | 'bookings' | 'settings';

export type AdminPageHeaderProps = {
  title: string;
  eyebrow?: string;
  description?: string;
  searchValue?: string;
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
  onSearchFocus?: () => void;
  action?: ReactNode;
  filters?: ReactNode;
};
