import { useCallback } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../../../../../utils/supabase';
import { getProductStoragePath } from '../utils';
import type { AdminProduct } from '../types';
import type { AdminRow } from '../../../types/admin.types';

type UseProductFormSubmitArgs = {
  form: AdminProduct;
  statusValue: string;
  isLoadingMarketplaceTaxonomy: boolean;
  marketplaceTaxonomyError: string | null;
  productToEdit?: AdminProduct | null;
  onSaved: (product: AdminRow) => void;
  handleClose: () => void;
  setIsSaving: Dispatch<SetStateAction<boolean>>;
};

export function useProductFormSubmit({
  form,
  statusValue,
  isLoadingMarketplaceTaxonomy,
  marketplaceTaxonomyError,
  productToEdit,
  onSaved,
  handleClose,
  setIsSaving,
}: UseProductFormSubmitArgs) {
  const handleSubmit = useCallback(async () => {
    if (!form.name.trim()) return toast.error('Name is required');
    if (!form.sku?.trim()) return toast.error('A unique SKU is required');
    if (!form.image_url?.trim()) return toast.error('A product image is required');
    if (form.price <= 0) return toast.error('Price must be greater than 0');
    if (
      form.supplier_cost != null &&
      (!Number.isFinite(form.supplier_cost) || form.supplier_cost < 0)
    )
      return toast.error('Supplier cost must be zero or greater');
    if (!statusValue) return toast.error('Status is required');
    if (isLoadingMarketplaceTaxonomy) return toast.error('Marketplace categories are still loading');
    if (marketplaceTaxonomyError) return toast.error('Marketplace categories could not be loaded');
    if (!form.marketplace_category_slug || !form.marketplace_subcategory_id) {
      return toast.error('Select a marketplace category and subcategory');
    }
    setIsSaving(true);

    const payload = {
      name: form.name.trim(),
      price: form.price,
      supplier_cost: form.supplier_cost ?? null,
      sku: form.sku?.trim().toUpperCase() || null,
      description: form.description?.trim() || null,
      image_url: form.image_url?.trim() || null,
      is_active: form.is_active,
      marketplace_visible: form.marketplace_category_slug === 'pharmaceuticals'
        ? form.pharmaceutical_sale_eligibility === 'eligible'
          && form.pharmaceutical_prescription_required === false
          && ['unscheduled', 'schedule_0'].includes(form.pharmaceutical_medicine_schedule ?? '')
          && ['general_sale', 'cosmetic'].includes(form.pharmaceutical_regulatory_classification ?? '')
        : form.marketplace_visible,
      sort_order: form.sort_order,
      attributes: [
        ...(form.sizes.length
          ? [{
              key: 'sizes',
              label: 'Available sizes',
              data_type: 'multi_select',
              value: form.sizes,
            }]
          : []),
        ...(form.marketplace_category_slug === 'pharmaceuticals'
          ? [
              { key: 'brand', label: 'Brand', data_type: 'text', value: form.pharmaceutical_brand?.trim() ?? '' },
              { key: 'product_identity', label: 'Product identity', data_type: 'text', value: form.name.trim() },
              ...(form.pharmaceutical_dosage_form
                ? [{ key: 'dosage_form', label: 'Dosage form', data_type: 'select', value: form.pharmaceutical_dosage_form }]
                : []),
              { key: 'regulatory_classification', label: 'Regulatory classification', data_type: 'select', value: form.pharmaceutical_regulatory_classification ?? 'not_assessed' },
              { key: 'medicine_schedule', label: 'Medicine schedule', data_type: 'select', value: form.pharmaceutical_medicine_schedule ?? 'not_assessed' },
              { key: 'prescription_required', label: 'Prescription required', data_type: 'boolean', value: form.pharmaceutical_prescription_required !== false },
              { key: 'sale_eligibility', label: 'Sale eligibility', data_type: 'select', value: form.pharmaceutical_sale_eligibility ?? 'not_reviewed' },
              ...(form.pharmaceutical_device_classification?.trim()
                ? [{ key: 'device_classification', label: 'Medical device classification', data_type: 'text', value: form.pharmaceutical_device_classification.trim() }]
                : []),
            ]
          : []),
      ],
      category_slug: form.marketplace_category_slug,
      subcategory_id: form.marketplace_subcategory_id,
    };

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const response = await fetch('/api/marketplace-products', {
        method: productToEdit?.id ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          ...payload,
          ...(productToEdit?.id ? { id: productToEdit.id } : {}),
        }),
      });

      const responseText = await response.text();
      let data: {
        error?: string;
        product?: AdminRow;
      } = {};

      if (responseText.trim()) {
        try {
          data = JSON.parse(responseText);
        } catch {
          // Handle non-JSON server responses below.
        }
      }

      if (!response.ok) {
        throw new Error(data.error || 'Unable to save the product.');
      }

      if (!data.product) {
        throw new Error('The server did not confirm the saved product.');
      }

      if (
        productToEdit?.image_url &&
        productToEdit.image_url !== payload.image_url
      ) {
        const oldImagePath = getProductStoragePath(productToEdit.image_url);

        if (oldImagePath) {
          const { error: deleteError } = await supabase.storage
            .from('products')
            .remove([oldImagePath]);

          if (deleteError) {
            console.error(
              'Previous product image could not be deleted:',
              deleteError,
            );
            toast.error(
              'Product saved, but the previous image could not be deleted.',
            );
          }
        }
      }

      toast.success(productToEdit ? 'Product updated' : 'Product added');
      onSaved(data.product);
      handleClose();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to save the product.',
      );
    } finally {
      setIsSaving(false);
    }
  }, [
    form,
    isLoadingMarketplaceTaxonomy,
    marketplaceTaxonomyError,
    handleClose,
    onSaved,
    productToEdit,
    setIsSaving,
    statusValue,
  ]);

  return handleSubmit;
}
