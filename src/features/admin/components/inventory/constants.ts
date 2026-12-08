import { FiActivity, FiPackage } from 'react-icons/fi';
import type { InventorySection } from './types';

export const SECTIONS: {
  id: InventorySection;
  label: string;
  description: string;
  Icon: typeof FiPackage;
}[] = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Inventory performance and stock health',
    Icon: FiActivity,
  },
  {
    id: 'stock',
    label: 'Stock management',
    description: 'Central marketplace balances, receiving and adjustments',
    Icon: FiPackage,
  },
];
