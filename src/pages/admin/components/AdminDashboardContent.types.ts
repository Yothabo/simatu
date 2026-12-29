import type { Dispatch, SetStateAction } from 'react';
import type { Tab } from '../../../features/admin/types/admin.types';
import type { useAdminActivity } from '../../../features/admin/hooks/useAdminActivity';

type Activities = ReturnType<typeof useAdminActivity>['activities'];
export interface AdminDashboardContentProps {
  activeTab: Tab;
  setActiveTab: Dispatch<SetStateAction<Tab>>;
  adminRole?: string;
  userName: string;
  accessToken: string;
  activities: Activities;
  isLoadingActivities: boolean;
}
