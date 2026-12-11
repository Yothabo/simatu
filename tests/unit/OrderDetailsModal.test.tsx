import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import OrderDetailsModal from '../../src/features/admin/components/OrderDetailsModal';
import type { Order, TestRefund } from '../../src/features/admin/types/admin.types';

vi.mock('../../src/shared/components/Modal', () => ({
  default: ({ isOpen, children }: { isOpen: boolean; children: React.ReactNode }) =>
    isOpen ? <div role="dialog">{children}</div> : null,
}));

const refunds: TestRefund[] = [
  { id: 'refund-1', refund_reference: 'TEST-REFUND-PH-0001', refund_amount: 125, currency: 'ZAR', refund_status: 'simulated_processed', reason: 'Synthetic partial refund', simulated_at: '2026-01-14T09:00:00.000Z', is_test_data: true },
  { id: 'refund-2', refund_reference: 'TEST-REFUND-PH-0002', refund_amount: 80, currency: 'ZAR', refund_status: 'simulated_processed', reason: 'Synthetic order adjustment', simulated_at: '2026-02-04T09:00:00.000Z', is_test_data: true },
  { id: 'refund-3', refund_reference: 'TEST-REFUND-PH-0003', refund_amount: 45, currency: 'ZAR', refund_status: 'simulated_pending', reason: 'Synthetic pending refund', simulated_at: '2026-03-11T09:00:00.000Z', is_test_data: true },
  { id: 'refund-4', refund_reference: 'TEST-REFUND-PH-0004', refund_amount: 210, currency: 'ZAR', refund_status: 'simulated_failed', reason: 'Synthetic failed refund', simulated_at: '2026-04-08T09:00:00.000Z', is_test_data: true },
  { id: 'refund-5', refund_reference: 'TEST-REFUND-PH-0005', refund_amount: 60, currency: 'ZAR', refund_status: 'simulated_processed', reason: 'Synthetic duplicate-payment reversal', simulated_at: '2026-05-19T09:00:00.000Z', is_test_data: true },
  { id: 'refund-6', refund_reference: 'TEST-REFUND-PH-0006', refund_amount: 35, currency: 'ZAR', refund_status: 'simulated_pending', reason: 'Synthetic customer adjustment', simulated_at: '2026-06-22T09:00:00.000Z', is_test_data: true },
];

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-test-1',
    order_number: 'PH-TEST-001',
    customer_name: 'Test Customer',
    customer_phone: '0000000000',
    delivery_address: 'Synthetic test address',
    payment_status: 'paid',
    items: [],
    subtotal: 250,
    status: 'delivered',
    created_at: '2026-01-10T09:00:00.000Z',
    updated_at: '2026-01-10T09:00:00.000Z',
    is_test_data: true,
    ...overrides,
  };
}

describe('OrderDetailsModal simulated refund history', () => {
  it('renders all six simulated refunds with their reference, status, date, reason and ZAR amount', () => {
    render(
      <OrderDetailsModal
        order={makeOrder({ test_refunds: refunds })}
        products={[]}
        onClose={vi.fn()}
        onStatusChange={vi.fn()}
        onSimulatedRefund={vi.fn()}
      />,
    );

    expect(screen.getByText('Development test order')).toBeInTheDocument();
    const history = screen.getByRole('heading', { name: 'Simulated refund history' }).parentElement;
    expect(history).not.toBeNull();

    for (const refund of refunds) {
      const reference = within(history as HTMLElement).getByText(refund.refund_reference);
      const entry = reference.parentElement?.parentElement;
      expect(entry).not.toBeNull();
      expect(within(entry as HTMLElement).getByText(refund.reason)).toBeInTheDocument();
      expect(within(entry as HTMLElement).getByText(`R ${refund.refund_amount.toLocaleString('en-ZA')}`)).toBeInTheDocument();
      const status = refund.refund_status.replace('simulated_', '').replace('_', ' ');
      expect(within(entry as HTMLElement).getByText(new RegExp(`^${status}\\s+·\\s+`))).toBeInTheDocument();
    }

    expect(screen.getAllByText(/No real payment, delivery or refund transfer occurred/)).toHaveLength(1);
  });

  it('does not expose simulated refund history on an ordinary order even if refund data is supplied', () => {
    render(
      <OrderDetailsModal
        order={makeOrder({ is_test_data: false, test_refunds: refunds })}
        products={[]}
        onClose={vi.fn()}
        onStatusChange={vi.fn()}
        onSimulatedRefund={vi.fn()}
      />,
    );

    expect(screen.queryByText('Simulated refund history')).not.toBeInTheDocument();
    expect(screen.queryByText(refunds[0].refund_reference)).not.toBeInTheDocument();
    expect(screen.queryByText('Development test order')).not.toBeInTheDocument();
  });

  it('omits the refund section when a test order has no simulated refunds', () => {
    render(
      <OrderDetailsModal
        order={makeOrder({ test_refunds: [] })}
        products={[]}
        onClose={vi.fn()}
        onStatusChange={vi.fn()}
        onSimulatedRefund={vi.fn()}
      />,
    );

    expect(screen.getByText('Development test order')).toBeInTheDocument();
    expect(screen.queryByText('Simulated refund history')).not.toBeInTheDocument();
  });

  it('offers a simulated full refund only for paid, delivered test orders', () => {
    const onSimulatedRefund = vi.fn();
    const deliveredTestOrder = makeOrder();
    const { rerender } = render(
      <OrderDetailsModal
        order={deliveredTestOrder}
        products={[]}
        onClose={vi.fn()}
        onStatusChange={vi.fn()}
        onSimulatedRefund={onSimulatedRefund}
      />,
    );

    const refundButton = screen.getByRole('button', { name: 'Record simulated full refund' });
    fireEvent.click(refundButton);
    expect(onSimulatedRefund).toHaveBeenCalledWith(deliveredTestOrder);

    rerender(
      <OrderDetailsModal
        order={makeOrder({ is_test_data: false })}
        products={[]}
        onClose={vi.fn()}
        onStatusChange={vi.fn()}
        onSimulatedRefund={onSimulatedRefund}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Record simulated full refund' })).not.toBeInTheDocument();

    rerender(
      <OrderDetailsModal
        order={makeOrder({ status: 'processing' })}
        products={[]}
        onClose={vi.fn()}
        onStatusChange={vi.fn()}
        onSimulatedRefund={onSimulatedRefund}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Record simulated full refund' })).not.toBeInTheDocument();
  });
});
