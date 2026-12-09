import OrderDetailsModal from '../../../features/admin/components/OrderDetailsModal';
import type { AdminRow, Order, OrderStatus } from '../../../features/admin/types/admin.types';

type Props = {
  viewingOrder: Order | null;
  onCloseViewingOrder: () => void;
  products: (AdminRow & { id: string })[];
  onStatusChange: (order: Order, newStatus: OrderStatus) => void;
  onSimulatedRefund: (order: Order) => void;
};

export default function AdminOrderModals({ viewingOrder, onCloseViewingOrder, products, onStatusChange, onSimulatedRefund }: Props) {
  return <OrderDetailsModal order={viewingOrder} products={products} onClose={onCloseViewingOrder} onStatusChange={onStatusChange} onSimulatedRefund={onSimulatedRefund} />;
}
