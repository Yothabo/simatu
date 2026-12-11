import { useCallback } from 'react';
import toast from 'react-hot-toast';
import type { Order, OrderStatus } from '../../types/admin.types';

type Scope = {
  adminRef: React.MutableRefObject<boolean | null>;
  userIdRef: React.MutableRefObject<string | null>;
};

type OrdersApi = (
  method: 'GET' | 'PATCH',
  body?: Record<string, string>,
) => Promise<Record<string, unknown>>;

type Args = {
  userId: string | null;
  scope: Scope;
  loadOrders: () => Promise<void>;
  ordersApi: OrdersApi;
};

export function useAdminOrderMutations({
  userId,
  scope,
  loadOrders,
  ordersApi,
}: Args) {
  const { adminRef, userIdRef } = scope;

  const changeOrderStatus = useCallback(
    async (order: Order, newStatus: OrderStatus): Promise<boolean> => {
      try {
        await ordersApi('PATCH', {
          id: order.id,
          status: newStatus,
        });

        if (adminRef.current && userIdRef.current === userId) {
          toast.success(`Order ${order.order_number} → ${newStatus}`);
          await loadOrders();
        }

        return true;
      } catch (error) {
        if (adminRef.current && userIdRef.current === userId) {
          toast.error(
            error instanceof Error
              ? error.message
              : 'Unable to update order.',
          );
        }

        return false;
      }
    },
    [adminRef, loadOrders, ordersApi, userId, userIdRef],
  );

  const simulateTestRefund = useCallback(
    async (order: Order): Promise<boolean> => {
      if (order.is_test_data !== true || order.payment_status !== 'paid' || order.status !== 'delivered') {
        toast.error('Only paid, delivered test orders can use a simulated refund.');
        return false;
      }
      try {
        await ordersApi('PATCH', {
          id: order.id,
          status: order.status,
          payment_status: 'refunded',
          simulated_refund: 'true',
        });
        if (adminRef.current && userIdRef.current === userId) {
          toast.success(`Simulated refund recorded for ${order.order_number}`);
          await loadOrders();
        }
        return true;
      } catch (error) {
        if (adminRef.current && userIdRef.current === userId) {
          toast.error(error instanceof Error ? error.message : 'Unable to record simulated refund.');
        }
        return false;
      }
    },
    [adminRef, loadOrders, ordersApi, userId, userIdRef],
  );

  return {
    changeOrderStatus,
    simulateTestRefund,
  };
}
