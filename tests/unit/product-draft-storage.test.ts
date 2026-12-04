import { describe, expect, it } from 'vitest';
import {
  DRAFT_STORAGE_KEY,
  getProductDraftStorageKey,
} from '../../src/features/admin/components/product-form/constants';

describe('admin product draft storage scope', () => {
  it('uses a separate storage key for each authenticated administrator', () => {
    expect(getProductDraftStorageKey('admin-one')).toBe(
      `${DRAFT_STORAGE_KEY}:admin-one`,
    );
    expect(getProductDraftStorageKey('admin-two')).toBe(
      `${DRAFT_STORAGE_KEY}:admin-two`,
    );
    expect(getProductDraftStorageKey('admin-one')).not.toBe(
      getProductDraftStorageKey('admin-two'),
    );
  });

  it('does not expose a shared draft key without an authenticated user', () => {
    expect(getProductDraftStorageKey(null)).toBeNull();
  });
});
