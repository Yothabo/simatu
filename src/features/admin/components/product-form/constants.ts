import type { AdminProduct } from './types';
import { ADMIN_STORAGE_KEYS } from '../../constants/admin.constants';

export const DRAFT_STORAGE_KEY = ADMIN_STORAGE_KEYS.productFormDraft;

export function getProductDraftStorageKey(adminUserId: string | null): string | null {
  return adminUserId
    ? `${DRAFT_STORAGE_KEY}:${adminUserId}`
    : null;
}

export const EMPTY_PRODUCT: AdminProduct = {
  name: '',
  price: 0,
  supplier_cost: null,
  sku: '',
  category: '',
  category_id: null,
  subcategory: '',
  subcategory_id: null,
  description: '',
  image_url: '',
  is_active: true,
  marketplace_visible: true,
  sort_order: 0,
  sizes: [],
  order_count: 0,
  marketplace_category_slug: null,
  marketplace_subcategory_id: null,
  pharmaceutical_brand: '',
  pharmaceutical_dosage_form: '',
  pharmaceutical_regulatory_classification: 'not_assessed',
  pharmaceutical_medicine_schedule: 'not_assessed',
  pharmaceutical_prescription_required: true,
  pharmaceutical_sale_eligibility: 'not_reviewed',
  pharmaceutical_device_classification: '',
};
