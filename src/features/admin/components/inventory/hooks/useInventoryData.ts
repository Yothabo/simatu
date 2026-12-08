import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { InventoryResponse, InventoryItem, InventoryMovement, StockSummary } from '../types';
import { isInventoryResponse } from '../utils';
import { calculateStockSummary } from './calculateStockSummary';

type Args = { accessToken: string };

export function useInventoryData({ accessToken }: Args) {
  const token = useRef(accessToken);
  token.current = accessToken;
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [aggregates, setAggregates] = useState({ received: 0, adjusted: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const version = useRef(0);
  const controller = useRef<AbortController | null>(null);

  const applyInventoryResponse = useCallback((data: InventoryResponse) => {
    setInventory(data.inventory);
    setMovements(data.movements);
    setAggregates({
      received: Number(data.aggregates.received) || 0,
      adjusted: Number(data.aggregates.adjusted) || 0,
    });
  }, []);

  const refreshInventory = useCallback(async () => {
    controller.current?.abort();
    const currentController = new AbortController();
    controller.current = currentController;
    const currentVersion = ++version.current;

    if (!token.current) {
      setLoadError('Your admin session has expired. Please sign in again.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError('');

    try {
      const response = await fetch('/api/marketplace-inventory', {
        headers: {
          Authorization: `Bearer ${token.current}`,
          Accept: 'application/json',
        },
        cache: 'no-store',
        signal: currentController.signal,
      });
      const data = await response.json();

      if (currentController.signal.aborted || currentVersion !== version.current) return;
      if (!response.ok) throw new Error(data?.error || 'Unable to load marketplace inventory.');
      if (!isInventoryResponse(data)) throw new Error('The marketplace inventory response has an invalid format.');

      applyInventoryResponse(data);
    } catch (error) {
      if (currentController.signal.aborted || currentVersion !== version.current) return;
      setLoadError(error instanceof Error ? error.message : 'Unable to load marketplace inventory.');
    } finally {
      if (currentVersion === version.current) setIsLoading(false);
    }
  }, [applyInventoryResponse]);

  useEffect(() => {
    void refreshInventory();
    return () => {
      version.current += 1;
      controller.current?.abort();
      controller.current = null;
    };
  }, [refreshInventory]);

  const stockSummary = useMemo(
    () => calculateStockSummary(inventory, aggregates),
    [inventory, aggregates],
  );

  return {
    inventory,
    movements,
    isLoading,
    loadError,
    stockSummary,
    refreshInventory,
    applyInventoryResponse,
    setLoadError,
  };
}
