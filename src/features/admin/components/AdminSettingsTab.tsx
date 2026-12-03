import { useState } from 'react';
import RequestPanel from './RequestPanel';
import NewRequestForm from './NewRequestForm';
import { useStoreRequests } from '../hooks/useStoreRequests';
import AdminCategories from './AdminCategories';
import AdminManagement from './AdminManagement';
import MarketplaceCategoryManagement from './MarketplaceCategoryManagement';
import type { AdminTheme } from '../hooks/useAdminTheme';
import type { Storefront } from '../types/admin.types';

type AdminSettingsTabProps = {
  adminTheme: AdminTheme;
  toggleTheme: () => void;
  storefrontFilter: 'all' | Storefront;
  setStorefrontFilter: (v: 'all' | Storefront) => void;
  adminRole: string | undefined;
  adminStoreSlug: string | undefined;
  accessToken: string | undefined;
  onStorefrontChange: () => void;
};

export default function AdminSettingsTab({
  adminRole,
  adminStoreSlug,
  accessToken,
}: AdminSettingsTabProps) {
  const isSuperAdmin = adminRole === 'super_admin';
  const isStoreAdmin = adminRole === 'store_admin';
  const { requests, addRequest } = useStoreRequests();
  const [newRequestStore, setNewRequestStore] = useState<Storefront | null>(null);

  const assignedStore =
    isStoreAdmin && (adminStoreSlug === 'yotaabo' || adminStoreSlug === 'poshies')
      ? {
          slug: adminStoreSlug,
          label: adminStoreSlug === 'yotaabo' ? 'Yotaabo' : 'Poshies',
          color: adminStoreSlug === 'yotaabo' ? '#8aa89b' : '#ff1493',
        }
      : null;

  return (
    <div className="flex w-full flex-col" style={{ gap: 'var(--admin-space-3xl)' }}>
      <header className="flex w-full flex-col" style={{ gap: 'var(--admin-space-xl)' }}>
        <div className="flex items-start justify-between" style={{ gap: 'var(--admin-space-md)' }}>
          <div className="flex flex-col" style={{ gap: 'var(--admin-space-xs)' }}>
            <h1
              style={{
                fontSize: 'var(--admin-greeting-size)',
                lineHeight: 'var(--admin-greeting-line)',
                fontWeight: 'var(--admin-greeting-weight)',
                color: 'var(--admin-text-primary)',
                margin: 0,
              }}
            >
              {isSuperAdmin ? 'Platform administration' : 'Store settings'}
            </h1>
            <p
              style={{
                fontSize: 'var(--admin-size-supporting)',
                fontWeight: 'var(--admin-weight-normal)',
                color: 'var(--admin-text-secondary)',
                margin: 0,
                lineHeight: 1.5,
              }}
            >
              {isSuperAdmin
                ? 'Manage platform access, marketplace taxonomy and governance.'
                : 'Manage settings and support requests for your assigned storefront.'}
            </p>
          </div>
        </div>
      </header>

      {isStoreAdmin && assignedStore && accessToken && (
        <section
          className="flex w-full flex-col"
          style={{ gap: 'var(--admin-space-md)' }}
        >
          <div
            style={{
              width: '100%',
              backgroundColor: assignedStore.color,
              borderRadius: 'var(--ds-radius-lg)',
              paddingInline: 'var(--admin-space-md)',
              paddingBlock: 'var(--admin-space-sm)',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <h2
              style={{
                fontSize: 'var(--admin-size-heading-2)',
                fontWeight: 'var(--admin-weight-semibold)',
                color: 'var(--admin-on-accent)',
                margin: 0,
                lineHeight: 1.2,
              }}
            >
              Assigned storefront
            </h2>
          </div>

          <AdminCategories
            accessToken={accessToken}
            adminRole="store_admin"
            assignedStorefront={assignedStore.slug}
          />

          <RequestPanel
            storeLabel={assignedStore.label}
            requests={requests.filter((request) => request.storefront === assignedStore.slug)}
            onNewRequest={() => setNewRequestStore(assignedStore.slug)}
          />
        </section>
      )}

      {isSuperAdmin && accessToken && (
        <>
          <MarketplaceCategoryManagement accessToken={accessToken} />
          <AdminManagement accessToken={accessToken} />
        </>
      )}

      {newRequestStore && (
        <NewRequestForm
          isOpen
          storefront={newRequestStore}
          storeLabel={newRequestStore === 'yotaabo' ? 'Yotaabo' : 'Poshies'}
          onClose={() => setNewRequestStore(null)}
          onSubmit={addRequest}
        />
      )}
    </div>
  );
}
