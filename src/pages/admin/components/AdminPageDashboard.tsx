import type { Dispatch, SetStateAction } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { AdminContext } from '../../../features/admin/auth/adminAuth.types';
import type { Tab } from '../../../features/admin/types/admin.types';
import type { useAdminActivity } from '../../../features/admin/hooks/useAdminActivity';
import AdminDashboardContent from './AdminDashboardContent';

type Props = {
  activeTab: Tab;
  setActiveTab: Dispatch<SetStateAction<Tab>>;
  admin: AdminContext | null;
  session: Session;
  userName: string;
  activityData: ReturnType<typeof useAdminActivity>;
};

export default function AdminPageDashboard({ activeTab, setActiveTab, admin, session, userName, activityData }: Props) {
  return (
    <div
      className={activeTab === 'marketplace' ? 'admin-page-shell admin-page-shell--marketplace mx-auto' : 'admin-page-shell mx-auto'}
      style={activeTab === 'marketplace' ? { width: '100%', maxWidth: 'none', height: '100dvh', minHeight: 0, maxHeight: '100dvh', overflow: 'hidden', padding: 0, margin: 0 } : undefined}
    >
      <AdminDashboardContent
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        adminRole={admin?.role}
        userName={userName}
        accessToken={session.access_token ?? ''}
        activities={activityData.activities}
        isLoadingActivities={activityData.isLoadingActivities}
      />
    </div>
  );
}
