import type { Order, OrderStatus } from '../../types/admin.types';

const VALID_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

const VALID_PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'failed', 'refunded'];

function asFiniteNumber(value: unknown): number | null {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function normalizeMarketplaceOrders(value: unknown): unknown {
  if (!Array.isArray(value)) return value;

  return value.map((raw) => {
    if (!raw || typeof raw !== 'object') return raw;
    const order = raw as Record<string, unknown>;
    const items = Array.isArray(order.items)
      ? order.items.map((rawItem) => {
          if (!rawItem || typeof rawItem !== 'object') return rawItem;
          const item = rawItem as Record<string, unknown>;
          return {
            product_id: item.marketplace_product_id ?? item.product_id ?? null,
            name: item.product_name ?? item.name,
            price: asFiniteNumber(item.unit_price ?? item.price),
            qty: Number(item.quantity ?? item.qty),
            variant_name: item.variant_name ?? null,
            sku: item.sku ?? null,
          };
        })
      : order.items;

    return {
      ...order,
      subtotal: asFiniteNumber(order.subtotal),
      payment_status: order.payment_status,
      delivery_address: typeof order.delivery_address === 'string' ? order.delivery_address : '',
      items,
    };
  });
}

export function isOrders(value: unknown): value is Order[] {
  return (
    Array.isArray(value) &&
    value.every((order) => {
      if (!order || typeof order !== 'object') return false;
      const item = order as Record<string, unknown>;

      return (
        typeof item.id === 'string' &&
        item.id.trim().length > 0 &&
        typeof item.order_number === 'string' &&
        item.order_number.trim().length > 0 &&
        typeof item.customer_name === 'string' &&
        typeof item.customer_phone === 'string' &&
        typeof item.delivery_address === 'string' &&
        VALID_PAYMENT_STATUSES.includes(String(item.payment_status)) &&
        Array.isArray(item.items) &&
        item.items.every((orderItem: unknown) => {
          if (!orderItem || typeof orderItem !== 'object') return false;
          const line = orderItem as Record<string, unknown>;
          return (
            (line.product_id === null ||
              (typeof line.product_id === 'string' && line.product_id.trim().length > 0)) &&
            typeof line.name === 'string' &&
            line.name.trim().length > 0 &&
            typeof line.price === 'number' &&
            Number.isFinite(line.price) &&
            line.price >= 0 &&
            typeof line.qty === 'number' &&
            Number.isInteger(line.qty) &&
            line.qty > 0
          );
        }) &&
        typeof item.subtotal === 'number' &&
        Number.isFinite(item.subtotal) &&
        item.subtotal >= 0 &&
        VALID_STATUSES.includes(item.status as OrderStatus) &&
        typeof item.created_at === 'string' &&
        Number.isFinite(Date.parse(item.created_at)) &&
        typeof item.updated_at === 'string' &&
        Number.isFinite(Date.parse(item.updated_at))
      );
    })
  );
}
