import AdminManagement from './AdminManagement';

type AdminSettingsTabProps = {
  adminRole: string | undefined;
  accessToken: string | undefined;
};

export default function AdminSettingsTab({
  adminRole,
  accessToken,
}: AdminSettingsTabProps) {
  const isSuperAdmin = adminRole === 'super_admin';

  return (
    <div className="flex w-full flex-col" style={{ gap: 'var(--admin-space-3xl)' }}>
      <header className="flex w-full flex-col" style={{ gap: 'var(--admin-space-xl)' }}>
        <div className="flex items-start justify-between" style={{ gap: 'var(--admin-space-md)' }}>
          <div className="flex flex-col" style={{ gap: 'var(--admin-space-xs)' }}>
            <h1 style={{ fontSize: 'var(--admin-greeting-size)', lineHeight: 'var(--admin-greeting-line)', fontWeight: 'var(--admin-greeting-weight)', color: 'var(--admin-text-primary)', margin: 0 }}>
              {isSuperAdmin ? 'Platform administration' : 'Account settings'}
            </h1>
            <p style={{ fontSize: 'var(--admin-size-supporting)', fontWeight: 'var(--admin-weight-normal)', color: 'var(--admin-text-secondary)', margin: 0, lineHeight: 1.5 }}>
              {isSuperAdmin
                ? 'Manage platform access and governance. Service discovery categories are managed in Moodboard.'
                : 'Administrator account settings.'}
            </p>
          </div>
        </div>
      </header>

      {isSuperAdmin && accessToken && (
        <AdminManagement accessToken={accessToken} />
      )}
    </div>
  );
}
