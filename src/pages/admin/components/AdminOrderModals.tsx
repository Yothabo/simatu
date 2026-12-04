import OrderDetailsModal from '../../../components/OrderDetailsModal';
import type {
  AdminRow,
  Order,
  OrderStatus,
} from '../../../features/admin/types/admin.types';

type Props = {
  viewingOrder: Order | null;
  onCloseViewingOrder: () => void;
  products: (AdminRow & { id: string })[];
  onStatusChange: (order: Order, newStatus: OrderStatus) => void;
};

export default function AdminOrderModals({
  viewingOrder,
  onCloseViewingOrder,
  products,
  onStatusChange,
}: Props) {
  return (
    <OrderDetailsModal
      order={viewingOrder}
      products={products}
      onClose={onCloseViewingOrder}
      onStatusChange={onStatusChange}
    />
  );
}
