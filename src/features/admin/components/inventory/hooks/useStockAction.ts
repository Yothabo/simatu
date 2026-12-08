import { useCallback, useState, type FormEvent } from 'react';
import type { InventoryItem, StockAction, InventoryResponse } from '../types';
import { fetchInventorySnapshot, submitStockMovement } from './stockAction.api';

type Args = {
  inventory: InventoryItem[];
  accessToken: string;
  applyInventoryResponse: (data: InventoryResponse) => void;
  setLoadError: (message: string) => void;
};

const inventoryKey = (item: InventoryItem) =>
  `${item.product_id}::${item.variant_id || ''}`;

export function useStockAction({
  inventory,
  accessToken,
  applyInventoryResponse,
  setLoadError,
}: Args) {
  const [stockAction, setStockAction] = useState<StockAction>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [adjustmentDirection, setAdjustmentDirection] = useState<'increase' | 'decrease'>('increase');

  const selectedProduct = inventory.find((item) => inventoryKey(item) === selectedProductId);

  const openReceive = useCallback(() => {
    setSubmitError('');
    setSelectedProductId('');
    setQuantity('1');
    setReason('');
    setStockAction('receive');
  }, []);

  const openAdjust = useCallback(() => {
    setSubmitError('');
    setSelectedProductId('');
    setQuantity('1');
    setReason('');
    setAdjustmentDirection('increase');
    setStockAction('adjust');
  }, []);

  const close = useCallback(() => setStockAction(null), []);

  const handleSubmit = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!stockAction || !accessToken || !selectedProduct) {
      setSubmitError('Select a valid marketplace product or variant.');
      return;
    }

    const parsedQuantity = Number(quantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1 || parsedQuantity > 1_000_000) {
      setSubmitError('Quantity must be a whole number between 1 and 1,000,000.');
      return;
    }

    const action = stockAction === 'receive'
      ? selectedProduct.is_initialized ? 'replenishment' : 'opening-stock'
      : adjustmentDirection === 'increase' ? 'adjustment-increase' : 'adjustment-decrease';

    if (action !== 'opening-stock' && !reason.trim()) {
      setSubmitError('A reason is required for this stock movement.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    try {
      await submitStockMovement({
        accessToken,
        productId: selectedProduct.product_id,
        variantId: selectedProduct.variant_id,
        action,
        quantity: parsedQuantity,
        reason: reason.trim(),
      });
      setStockAction(null);
      setSelectedProductId('');
      setQuantity('1');
      setReason('');
      setAdjustmentDirection('increase');

      try {
        applyInventoryResponse(await fetchInventorySnapshot(accessToken));
        setLoadError('');
      } catch (error) {
        setLoadError(`Stock was saved, but inventory could not be refreshed. Reload the page. ${error instanceof Error ? error.message : ''}`.trim());
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to save the stock movement.');
    } finally {
      setIsSubmitting(false);
    }
  }, [accessToken, adjustmentDirection, applyInventoryResponse, quantity, reason, selectedProduct, setLoadError, stockAction]);

  return {
    stockAction,
    isSubmitting,
    submitError,
    selectedProductId,
    setSelectedProductId,
    quantity,
    setQuantity,
    reason,
    setReason,
    adjustmentDirection,
    setAdjustmentDirection,
    selectedProduct,
    openReceive,
    openAdjust,
    close,
    handleSubmit,
  };
}
