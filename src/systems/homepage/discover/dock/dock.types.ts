export interface ServiceRequestDraft {
  category: string;
  subcategory: string;
  description: string;
  images: File[];
}

export type SavedDiscovery = {
  id: string;
  image: string;
  alt: string;
  category: string;
  title: string;
  objectPosition?: string;
};

export type RecentCategory = {
  id: string;
  category: string;
  title: string;
  image: string;
  alt: string;
};

export interface DockProps {
  category: string;
  subcategory: string;
  onSubmit?: (request: ServiceRequestDraft) => void;
  onHome?: () => void;
  onExploreRandomly?: () => void;
  savedDiscoveries?: SavedDiscovery[];
  recentCategories?: RecentCategory[];
  onSavedDiscoverySelect?: (item: SavedDiscovery) => void;
  onRecentCategorySelect?: (category: string) => void;
  onLibraryPanelChange?: (open: boolean) => void;
}
