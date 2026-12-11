import type { AdminRow } from '../../types/admin.types';

export type AdminProductAttribute = {
  attribute_key: string;
  label?: string;
  data_type?: 'text' | 'number' | 'boolean' | 'date' | 'measurement' | 'select' | 'multi_select' | string;
  unit?: string | null;
  validation?: Record<string, unknown>;
  is_required?: boolean;
  value: unknown;
  verification_decision?: 'verified' | 'rejected' | null;
  verifier_id?: string | null;
  verifier_email?: string | null;
  verification_created_at?: string | null;
  evidence_reference?: string | null;
  verification_notes?: string | null;
  verification_value_snapshot?: unknown;
};

export type MarketplaceAttributeDefinition = {
  id: string;
  attribute_key: string;
  label: string;
  data_type: 'text' | 'number' | 'boolean' | 'date' | 'measurement' | 'select' | 'multi_select';
  unit: string | null;
  validation: Record<string, unknown>;
  validation_override?: Record<string, unknown>;
  is_required: boolean;
  is_filterable: boolean;
  show_on_card: boolean;
  show_in_detail: boolean;
  is_variant_defining: boolean;
  sort_order: number;
};

export type MarketplaceProductVariant = {
  id?: string;
  sku: string;
  name: string;
  price: number;
  supplier_cost?: number | null;
  options?: Record<string, unknown>;
  is_active?: boolean;
  attributes?: AdminProductAttribute[];
};

export type AdminProduct = {
  id?: string;
  name: string;
  price: number;
  supplier_cost?: number | null;
  sku?: string | null;
  category: string;
  category_id: string | null;
  subcategory: string;
  subcategory_id: string | null;
  description: string | null;
  public_description: string | null;
  image_url: string | null;
  is_active: boolean;
  is_test_data?: boolean;
  marketplace_visible: boolean;
  sort_order: number;
  sizes: string[];
  order_count: number;
  marketplace_category_slug?: string | null;
  marketplace_subcategory_id?: string | null;
  pharmaceutical_brand?: string;
  pharmaceutical_dosage_form?: string;
  pharmaceutical_regulatory_classification?: string;
  pharmaceutical_medicine_schedule?: string;
  pharmaceutical_prescription_required?: boolean;
  pharmaceutical_sale_eligibility?: string;
  attributes?: AdminProductAttribute[];
  variants?: MarketplaceProductVariant[];
};

export type AdminProductFormProps = {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (product: AdminRow) => void;
  productToEdit?: AdminProduct | null;
  adminUserId: string | null;
};

export type CategoryOption = {
  value: string;
  label: string;
};
