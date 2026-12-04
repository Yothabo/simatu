import { useCallback, useEffect, useState } from 'react';
import { DRAFT_STORAGE_KEY, EMPTY_PRODUCT, getProductDraftStorageKey } from '../constants';
import type { AdminProduct } from '../types';

type Args = {
  isOpen: boolean;
  productToEdit: AdminProduct | null | undefined;
  adminRole: 'super_admin' | 'store_admin' | null | undefined;
  storeSlug: 'yotaabo' | 'poshies' | null | undefined;
  adminUserId: string | null;
  form: AdminProduct;
  setForm: (updater: (prev: AdminProduct) => AdminProduct) => void;
  statusValue: string;
  setStatusValue: (value: string) => void;
};

function applyStorefront(
  product: AdminProduct,
  adminRole: 'super_admin' | 'store_admin' | null | undefined,
  storeSlug: 'yotaabo' | 'poshies' | null | undefined,
): AdminProduct {
  return {
    ...product,
    storefront:
      adminRole === 'store_admin' && storeSlug
        ? storeSlug
        : product.storefront === 'poshies'
          ? 'poshies'
          : 'yotaabo',
  };
}

export function useProductDraft({
  isOpen,
  productToEdit,
  adminRole,
  storeSlug,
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

    const initializeForm = () => {
      setForm(() =>
        applyStorefront(
          productToEdit
            ? { ...EMPTY_PRODUCT, ...productToEdit }
            : { ...EMPTY_PRODUCT },
          adminRole,
          storeSlug,
        ),
      );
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
        setForm(() => applyStorefront(
          { ...EMPTY_PRODUCT, ...saved.form },
          adminRole,
          storeSlug,
        ));
        setStatusValue(saved.statusValue ?? '');
      } else {
        initializeForm();
      }
    } catch {
      initializeForm();
    }

    setIsDraftHydrated(true);
  }, [isOpen, productToEdit, adminRole, storeSlug, adminUserId, setForm, setStatusValue]);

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
