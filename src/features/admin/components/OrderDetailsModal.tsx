import Modal from '../../../shared/components/Modal';
import { formatPrice } from '../../../shared/utilities/formatPrice';
import type { AdminRow, Order, OrderStatus } from '../types/admin.types';

type Props = { order: Order | null; products: (AdminRow & { id: string })[]; onClose: () => void; onStatusChange: (order: Order, newStatus: OrderStatus) => void; onSimulatedRefund: (order: Order) => void };
const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = { pending: 'confirmed', confirmed: 'processing', processing: 'shipped', shipped: 'delivered' };

export default function OrderDetailsModal({ order, products, onClose, onStatusChange, onSimulatedRefund }: Props) {
  if (!order) return null;
  const nextStatus = NEXT_STATUS[order.status];
  const formattedDate = new Date(order.created_at).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <Modal isOpen={!!order} onClose={onClose} maxWidth="max-w-2xl">
      <div className="flex max-h-[85vh] flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-[#4d4d4d]/10 px-6 py-4">
          <div className="min-w-0"><p className="text-xs uppercase tracking-wider text-[#4d4d4d]/50">Order {order.order_number}</p><h2 className="mt-1 truncate text-lg font-semibold text-[#4d4d4d]">{order.customer_name}</h2></div>
          <button type="button" onClick={onClose} aria-label="Close order details" className="h-10 w-10 shrink-0 text-xl text-[#4d4d4d]">×</button>
        </header>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6">
          {order.is_test_data && <div className="border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"><p className="font-semibold">Development test order</p><p className="mt-1">Synthetic history only. No real payment, delivery or refund transfer occurred.</p></div>}
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Date</dt><dd className="mt-1 text-[#4d4d4d]">{formattedDate}</dd></div>
            <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Status</dt><dd className="mt-1 capitalize text-[#4d4d4d]">{order.status}</dd></div>
            <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Phone</dt><dd className="mt-1 text-[#4d4d4d]">{order.customer_phone || 'Not provided'}</dd></div>
            <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Email</dt><dd className="mt-1 break-all text-[#4d4d4d]">{order.customer_email || 'Not provided'}</dd></div>
            <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Payment</dt><dd className="mt-1 capitalize text-[#4d4d4d]">{order.payment_status}</dd></div>
            <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Confirmation email</dt><dd className="mt-1 capitalize text-[#4d4d4d]">{order.confirmation_email_status || 'unknown'}</dd></div>
          </dl>
          {order.payment_attempts && order.payment_attempts.length > 0 && <section><h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/50">Payment records</h3><div className="space-y-3">{order.payment_attempts.map((attempt) => <div key={attempt.id} className="border border-[#4d4d4d]/10 p-3 text-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-medium capitalize text-[#4d4d4d]">{attempt.provider} payment · {attempt.status}</p><p className="mt-1 break-all text-xs text-[#4d4d4d]/65">{attempt.provider_reference}</p><p className="mt-1 text-xs text-[#4d4d4d]/55">{new Date(attempt.created_at).toLocaleString('en-ZA')}</p></div><p className="shrink-0 font-semibold text-[#4d4d4d]">{formatPrice(attempt.amount)}</p></div>{attempt.is_test_data && <p className="mt-2 text-xs text-amber-700">Simulated test payment — no funds collected.</p>}</div>)}</div></section>}
          {order.is_test_data && order.refund_attempts && order.refund_attempts.length > 0 && <section><h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/50">Simulated refund attempts</h3><div className="space-y-3">{order.refund_attempts.map((attempt) => <div key={attempt.id} className="border border-amber-200 bg-amber-50/70 p-3 text-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-medium text-[#4d4d4d]">{attempt.provider_reference}</p><p className="mt-1 text-xs capitalize text-[#4d4d4d]/65">{attempt.status} · {new Date(attempt.created_at).toLocaleString('en-ZA')}</p><p className="mt-1 text-xs text-amber-700">Simulated only — no funds were transferred.</p></div><p className="shrink-0 font-semibold text-[#4d4d4d]">{formatPrice(attempt.amount)}</p></div></div>)}</div></section>}
          {order.is_test_data && order.test_refunds && order.test_refunds.length > 0 && <section><h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/50">Simulated refund history</h3><div className="space-y-3">{order.test_refunds.map((refund) => <div key={refund.id} className="flex items-start justify-between gap-3 border border-amber-200 bg-amber-50/70 p-3 text-sm"><div className="min-w-0"><p className="font-medium text-[#4d4d4d]">{refund.refund_reference}</p><p className="mt-1 text-xs text-[#4d4d4d]/65">{refund.refund_status.replace('simulated_', '').replace('_', ' ')} · {new Date(refund.simulated_at).toLocaleDateString('en-ZA')}</p><p className="mt-1 text-xs text-[#4d4d4d]/55">{refund.reason}</p></div><p className="shrink-0 font-semibold text-[#4d4d4d]">{formatPrice(refund.refund_amount)}</p></div>)}</div></section>}
          <div><h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/50">Delivery address</h3><p className="whitespace-pre-wrap text-sm text-[#4d4d4d]">{order.delivery_address || 'No delivery address provided'}</p></div>
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/50">Order items</h3>
            <div className="divide-y divide-[#4d4d4d]/10">
              {order.items.map((item, index) => {
                const product = products.find((entry) => entry.id === item.product_id);
                return <div key={item.product_id || item.sku || index} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0"><p className="font-medium text-[#4d4d4d]">{item.name}</p>{item.variant_name && <p className="mt-1 text-xs text-[#4d4d4d]/55">{item.variant_name}</p>}{product && <p className="mt-1 text-xs text-[#4d4d4d]/40">Current catalogue item</p>}<p className="mt-1 text-xs text-[#4d4d4d]/55">{item.qty} × {formatPrice(item.price)}</p></div>
                  <p className="shrink-0 font-medium text-[#4d4d4d]">{formatPrice(item.price * item.qty)}</p>
                </div>;
              })}
            </div>
            <div className="flex justify-between border-t border-[#4d4d4d]/10 pt-4 text-sm font-semibold text-[#4d4d4d]"><span>Subtotal</span><span>{formatPrice(order.subtotal)}</span></div>
          </div>
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-[#4d4d4d]/10 p-4">
          {order.status !== 'delivered' && order.status !== 'cancelled' && <button type="button" onClick={() => onStatusChange(order, 'cancelled')} className="h-10 border border-red-200 px-4 text-sm text-red-600">Cancel order</button>}
          {order.is_test_data === true && order.payment_status === 'paid' && order.status === 'delivered' && <button type="button" onClick={() => onSimulatedRefund(order)} className="h-10 border border-amber-300 px-4 text-sm text-amber-800">Record simulated full refund</button>}
          {nextStatus && <button type="button" onClick={() => onStatusChange(order, nextStatus)} className="h-10 bg-[#4d4d4d] px-4 text-sm font-semibold text-white">{nextStatus === 'delivered' ? 'Mark delivered' : 'Mark ' + nextStatus}</button>}
        </footer>
      </div>
    </Modal>
  );
}
