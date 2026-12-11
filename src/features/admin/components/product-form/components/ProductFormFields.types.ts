import type { AdminProduct, CategoryOption, MarketplaceAttributeDefinition } from '../types';

export type ProductFormFieldsProps = {
  form: AdminProduct;
  statusValue: string;
  setStatusValue: (value: string) => void;
  sizeInput: string;
  setSizeInput: (value: string) => void;
  marketplaceCategoryOptions: CategoryOption[];
  marketplaceSubcategoryOptions: CategoryOption[];
  isLoadingMarketplaceTaxonomy: boolean;
  marketplaceTaxonomyError: string | null;
  marketplaceAttributeDefinitions: MarketplaceAttributeDefinition[];
  isLoadingMarketplaceAttributes: boolean;
  marketplaceAttributesError: string | null;
  isUploading: boolean;
  onChange: (field: keyof AdminProduct, value: unknown) => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onAddSize: () => void;
  onRemoveSize: (size: string) => void;
};
