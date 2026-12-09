import { useCallback, useEffect, useState } from 'react';
import { DRAFT_STORAGE_KEY, EMPTY_PRODUCT, getProductDraftStorageKey } from '../constants';
import type { AdminProduct } from '../types';

type Args = {
  isOpen: boolean;
  productToEdit: AdminProduct | null | undefined;
  adminUserId: string | null;
  form: AdminProduct;
  setForm: (updater: (prev: AdminProduct) => AdminProduct) => void;
  statusValue: string;
  setStatusValue: (value: string) => void;
};

export function useProductDraft({
  isOpen,
  productToEdit,
  adminUserId,
  form,
  setForm,
  statusValue,
  setStatusValue,
}: Args) {
  const [isDraftHydrated, setIsDraftHydrated] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsDraftHydrated(false);
      return;
    }

    setIsDraftHydrated(false);
    const storageKey = getProductDraftStorageKey(adminUserId);

    const buildInitialForm = () => {
      const storedAttributes = new Map(
        (productToEdit?.attributes ?? []).map((attribute) => [attribute.attribute_key, attribute.value]),
      );
      const attributeText = (key: string) => {
        const value = storedAttributes.get(key);
        return typeof value === 'string' ? value : '';
      };
      const attributeBoolean = (key: string, fallback: boolean) => {
        const value = storedAttributes.get(key);
        return typeof value === 'boolean' ? value : fallback;
      };
      return productToEdit
        ? {
            ...EMPTY_PRODUCT,
            ...productToEdit,
            pharmaceutical_brand: attributeText('brand'),
            pharmaceutical_dosage_form: attributeText('dosage_form'),
            pharmaceutical_regulatory_classification: attributeText('regulatory_classification') || 'not_assessed',
            pharmaceutical_medicine_schedule: attributeText('medicine_schedule') || 'not_assessed',
            pharmaceutical_prescription_required: attributeBoolean('prescription_required', true),
            pharmaceutical_sale_eligibility: attributeText('sale_eligibility') || 'not_reviewed',
            pharmaceutical_device_classification: attributeText('device_classification'),
          }
        : { ...EMPTY_PRODUCT };
    };
    const initializeForm = () => {
      setForm(() => buildInitialForm());
      setStatusValue(
        productToEdit ? (productToEdit.is_active ? 'active' : 'hidden') : '',
      );
    };

    if (!storageKey) {
      initializeForm();
      setIsDraftHydrated(true);
      return;
    }

    try {
      // Remove drafts written by the previous globally shared storage scheme.
      // They cannot be safely attributed to an authenticated administrator.
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);

      const raw = sessionStorage.getItem(storageKey);
      const saved = raw
        ? (JSON.parse(raw) as {
            productId: string | null;
            form: AdminProduct;
            statusValue: string;
          })
        : null;

      const currentProductId = productToEdit?.id ?? null;

      if (
        saved &&
        currentProductId !== null &&
        saved.productId === currentProductId &&
        saved.form &&
        typeof saved.form === 'object'
      ) {
        setForm(() => ({ ...buildInitialForm(), ...saved.form }));
        setStatusValue(saved.statusValue ?? '');
      } else {
        initializeForm();
      }
    } catch {
      initializeForm();
    }

    setIsDraftHydrated(true);
  }, [isOpen, productToEdit, adminUserId, setForm, setStatusValue]);

  useEffect(() => {
    const storageKey = getProductDraftStorageKey(adminUserId);
    if (!isOpen || !isDraftHydrated || !storageKey) return;

    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          productId: productToEdit?.id ?? null,
          form,
          statusValue,
        }),
      );
    } catch {
      // Storage unavailable — form remains usable.
    }
  }, [isOpen, isDraftHydrated, adminUserId, form, statusValue, productToEdit]);

  const clearDraft = useCallback(() => {
    const storageKey = getProductDraftStorageKey(adminUserId);
    try {
      if (storageKey) sessionStorage.removeItem(storageKey);
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors on close.
    }
    setIsDraftHydrated(false);
  }, [adminUserId]);

  return { isDraftHydrated, clearDraft };
}
