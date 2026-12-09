import type { AdminRow } from '../../types/admin.types';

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
  pharmaceutical_device_classification?: string;
  attributes?: Array<{ attribute_key: string; value: unknown }>;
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
