import { FiArchive } from 'react-icons/fi';
import type { Order } from '../../../features/admin/types/admin.types';

type OrderDetailsFooterProps = {
  order: Order;
  onDelete: (order: Order) => void;
  onClose: () => void;
};

export default function OrderDetailsFooter({
  order,
  onDelete,
  onClose,
}: OrderDetailsFooterProps) {
  return (
    <div
      className="flex"
      style={{
        padding: 'var(--admin-space-md) var(--admin-space-lg)',
        borderTop: '1px solid var(--admin-border-subtle)',
        flexShrink: 0,
        gap: 'var(--admin-space-xs)',
      }}
    >
      <button
        type="button"
        onClick={() => onDelete(order)}
        disabled={order.status !== 'delivered' && order.status !== 'cancelled'}
        title={order.status !== 'delivered' && order.status !== 'cancelled' ? 'Cancel or complete this order before archiving' : 'Archive this order'}
        style={{
          flex: '1 1 0',
          height: '44px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--admin-space-xs)',
          borderRadius: 'var(--ds-radius-xl)',
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: 'var(--admin-border-subtle)',
          backgroundColor: 'transparent',
          color: 'var(--admin-text-secondary)',
          fontSize: 'var(--admin-size-supporting)',
          fontWeight: 'var(--admin-weight-medium)',
          cursor: order.status === 'delivered' || order.status === 'cancelled' ? 'pointer' : 'not-allowed',
          opacity: order.status === 'delivered' || order.status === 'cancelled' ? 1 : 0.45,
        }}
      >
        <FiArchive size={14} aria-hidden="true" />
        Archive
      </button>

      <button
        type="button"
        onClick={onClose}
        style={{
          flex: '1 1 0',
          height: '44px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 'var(--ds-radius-xl)',
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: 'var(--admin-text-primary)',
          backgroundColor: 'var(--admin-text-primary)',
          color: 'var(--admin-bg)',
          fontSize: 'var(--admin-size-supporting)',
          fontWeight: 'var(--admin-weight-medium)',
          cursor: 'pointer',
        }}
      >
        Close
      </button>
    </div>
  );
}
