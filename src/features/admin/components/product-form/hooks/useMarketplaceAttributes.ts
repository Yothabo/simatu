import { useEffect, useState } from 'react';
import { supabase } from '../../../../../utils/supabase';
import type { MarketplaceAttributeDefinition } from '../types';

type Result = {
  attributes: MarketplaceAttributeDefinition[];
  isLoadingAttributes: boolean;
  attributesError: string | null;
};

export function useMarketplaceAttributes(
  enabled: boolean,
  categorySlug: string | null,
  subcategoryId: string | null,
): Result {
  const [attributes, setAttributes] = useState<MarketplaceAttributeDefinition[]>([]);
  const [isLoadingAttributes, setIsLoadingAttributes] = useState(false);
  const [attributesError, setAttributesError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!categorySlug || !subcategoryId) {
        setAttributes([]);
        setIsLoadingAttributes(false);
        setAttributesError(null);
        return;
      }

      setIsLoadingAttributes(true);
      setAttributesError(null);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error('Sign in again to load product attributes.');

        const params = new URLSearchParams({
          scope: 'attributes',
          category: categorySlug,
          subcategory_id: subcategoryId,
        });
        const response = await fetch('/api/marketplace-products?' + params.toString(), {
          headers: {
            Accept: 'application/json',
            Authorization: 'Bearer ' + session.access_token,
          },
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Product attributes could not be loaded.');
        if (!cancelled) {
          setAttributes(Array.isArray(payload.attributes) ? payload.attributes : []);
        }
      } catch (error) {
        if (!cancelled) {
          setAttributes([]);
          setAttributesError(error instanceof Error ? error.message : 'Product attributes could not be loaded.');
        }
      } finally {
        if (!cancelled) setIsLoadingAttributes(false);
      }
    }

    if (enabled) void load();
    else {
      setAttributes([]);
      setIsLoadingAttributes(false);
      setAttributesError(null);
    }

    return () => { cancelled = true; };
  }, [enabled, categorySlug, subcategoryId]);

  return { attributes, isLoadingAttributes, attributesError };
}
