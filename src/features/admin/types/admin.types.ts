import type { AdminActivity } from '../hooks/adminActivity.types';
import type { ReactNode } from 'react';
import type { AdminProduct } from '../components/AdminProductForm';

export type AdminRow = AdminProduct & {
  id: string;
  created_at: string;
};

export type Tab = 'overview' | 'services' | 'products' | 'orders' | 'inventory' | 'activities' | 'business' | 'marketplace' | 'customers' | 'bookings' | 'settings';

export type CategoryFilter = string;

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type OrderFilter =
  | 'All'
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type OrderItem = {
  product_id: string | null;
  name: string;
  price: number;
  qty: number;
  variant_name?: string | null;
  sku?: string | null;
};

export type TestRefund = {
  id: string;
  refund_reference: string;
  refund_amount: number;
  currency: string;
  refund_status: 'simulated_pending' | 'simulated_processed' | 'simulated_failed';
  reason: string;
  simulated_at: string;
  is_test_data: true;
};

export type MarketplacePaymentAttempt = {
  id: string;
  provider: 'simulated' | 'stripe';
  provider_reference: string;
  amount: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed';
  is_test_data: boolean;
  created_at: string;
};

export type MarketplaceRefundAttempt = {
  id: string;
  provider: 'simulated' | 'stripe';
  provider_reference: string;
  amount: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed';
  is_test_data: boolean;
  created_at: string;
};

export type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  delivery_address: string;
  confirmation_email_status?: 'pending' | 'sent' | 'failed' | 'not_configured';
  confirmation_email_id?: string | null;
  payment_attempts?: MarketplacePaymentAttempt[];
  refund_attempts?: MarketplaceRefundAttempt[];
  payment_status: 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded';
  reservation_expires_at?: string | null;
  items: OrderItem[];
  subtotal: number;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  is_test_data?: boolean;
  test_refunds?: TestRefund[];
};

export type AdminPageHeaderProps = {
  title: string;
  eyebrow?: string;
  description?: string;
  searchValue?: string;
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
  onSearchFocus?: () => void;
  action?: ReactNode;
  filters?: ReactNode;
};

export type AdminOverviewProps = {
  activities: AdminActivity[];
  isLoadingActivities: boolean;
  email: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchFocus: () => void;
  onAddProduct: () => void;
  onViewAllActivities: () => void;
  onViewOrders?: () => void;
  stats: {
    total: number;
    active: number;
    hidden: number;
  };
  orderStats: {
    total: number;
    pending: number;
    confirmed: number;
    delivered: number;
    cancelled: number;
  };
};

export type TimeRange = 'this-month' | 'last-month' | 'last-quarter' | 'ytd' | 'this-year' | 'last-year' | 'all';
