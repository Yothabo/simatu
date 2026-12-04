import {
  FiCheck,
  FiTruck,
  FiPackage,
  FiXCircle,
} from 'react-icons/fi';
import type { Order, OrderStatus } from '../../../features/admin/types/admin.types';
import { LABEL_STYLE } from '../styles/orderDetails.styles';

function WorkflowButton({
  onClick,
  tone,
  icon,
  children,
}: {
  onClick: () => void;
  tone: 'success' | 'primary' | 'danger';
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const toneStyles = {
    success: {
      bg: 'var(--admin-status-green)',
      border: 'var(--admin-status-green)',
      color: 'var(--admin-on-accent)',
    },
    primary: {
      bg: 'var(--admin-text-primary)',
      border: 'var(--admin-text-primary)',
      color: 'var(--admin-bg)',
    },
    danger: {
      bg: 'transparent',
      border: 'var(--admin-status-red)',
      color: 'var(--admin-status-red)',
    },
  } as const;
  const s = toneStyles[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        flex: '1 1 0',
        minWidth: 0,
        height: '40px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--admin-space-xs)',
        paddingInline: 'var(--admin-space-sm)',
        borderRadius: 'var(--ds-radius-lg)',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: s.border,
        backgroundColor: s.bg,
        color: s.color,
        fontSize: 'var(--admin-size-supporting)',
        fontWeight: 'var(--admin-weight-medium)',
        cursor: 'pointer',
      }}
    >
      {icon}
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {children}
      </span>
    </button>
  );
}

type Props = {
  order: Order;
  onStatusChange: (order: Order, newStatus: OrderStatus) => void;
};

const NEXT_ACTION: Partial<Record<OrderStatus, { status: OrderStatus; label: string; icon: React.ReactNode }>> = {
  pending: { status: 'confirmed', label: 'Confirm order', icon: <FiCheck size={14} aria-hidden="true" /> },
  confirmed: { status: 'processing', label: 'Start processing', icon: <FiPackage size={14} aria-hidden="true" /> },
  processing: { status: 'shipped', label: 'Mark shipped', icon: <FiTruck size={14} aria-hidden="true" /> },
  shipped: { status: 'delivered', label: 'Mark delivered', icon: <FiCheck size={14} aria-hidden="true" /> },
};

export default function OrderWorkflowActions({ order, onStatusChange }: Props) {
  const next = NEXT_ACTION[order.status];
  const canCancel = ['pending', 'confirmed', 'processing'].includes(order.status);

  if (!next && !canCancel) return null;

  return (
    <div>
      <span style={LABEL_STYLE}>Actions</span>
      <div className="flex flex-wrap" style={{ gap: 'var(--admin-space-xs)', marginTop: 'var(--admin-space-xs)' }}>
        {next && (
          <WorkflowButton
            onClick={() => onStatusChange(order, next.status)}
            tone={next.status === 'delivered' ? 'success' : 'primary'}
            icon={next.icon}
          >
            {next.label}
          </WorkflowButton>
        )}
        {canCancel && (
          <WorkflowButton
            onClick={() => onStatusChange(order, 'cancelled')}
            tone="danger"
            icon={<FiXCircle size={14} aria-hidden="true" />}
          >
            Cancel order
          </WorkflowButton>
        )}
      </div>
    </div>
  );
}
