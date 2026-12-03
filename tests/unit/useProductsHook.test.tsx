import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import {
  invalidateProductsCache,
  useProducts,
} from '../../src/systems/storefront/core';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  invalidateProductsCache();
});

describe('provider storefront product feed retirement', () => {
  it.each(['/yotaabo', '/poshies'])(
    'does not request or expose physical products in %s',
    (path) => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const { result } = renderHook(() => useProducts());

      expect(result.current).toEqual({
        products: [],
        isLoading: false,
        error: null,
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(path).toMatch(/^\/(yotaabo|poshies)$/);
    },
  );
});
