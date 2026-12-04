import type {
  AdminRow,
  Order,
} from '../../../types/admin.types';
import type { AdminActivity } from '../../../hooks/adminActivity.types';

export type AdminOverviewProps = {
  userId: string;
  userName?: string | null;
  onAddProduct: () => void;
  orders: Order[];
  products: AdminRow[];
  canAddProduct: boolean;
  onRefresh: () => Promise<void>;
  ordersLoadError: string | null;
  productsLoadError: string | null;
  isLoadingOrders: boolean;
  isLoadingProducts: boolean;
  activities: AdminActivity[];
  isLoadingActivities: boolean;
  onViewAllActivities: () => void;
};
