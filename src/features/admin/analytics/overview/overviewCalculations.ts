import type {
  OverviewAnalytics,
  OverviewDateRangeValue,
  OverviewOrder,
} from '../../types/overview.types';
import { isWithinOverviewRange } from '../../utils/overview/dateRanges';
import { calculateBusinessSummary } from './calculateBusinessSummary';
import { calculateOrderOperations } from './calculateOrderOperations';
import { calculateProductPerformance } from './calculateProductPerformance';
import { calculateSalesPerformance } from './calculateSalesPerformance';

export {
  calculateBusinessSummary,
  calculateOrderOperations,
  calculateProductPerformance,
  calculateSalesPerformance,
};

export function calculateOverviewAnalytics(args: {
  orders: OverviewOrder[];
  dateRange: OverviewDateRangeValue;
  catalogue: { total: number; active: number; hidden: number };
}): OverviewAnalytics {
  const filteredOrders = args.orders.filter((order) =>
    isWithinOverviewRange(order.created_at, args.dateRange),
  );
  const periodOrders = filteredOrders;

  return {
    businessSummary: calculateBusinessSummary(periodOrders, args.catalogue),
    salesPerformance: calculateSalesPerformance(periodOrders),
    orderOperations: calculateOrderOperations(periodOrders),
    productPerformance: calculateProductPerformance(periodOrders),
  };
}
