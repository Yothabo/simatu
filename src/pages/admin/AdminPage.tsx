import { useEffect, useState } from 'react';
import type * as React from 'react';
import { buildAdminThemeStyle } from '../../design-system/themes/admin';
import '../../design-system/styles/admin-typography.css';
import '../../design-system/styles/admin-spacing.css';
import '../../design-system/styles/admin-theme.css';
import '../../design-system/components/AdminButton/AdminButton.css';
import '../../design-system/components/AdminRow/AdminRow.css';
import type { Tab } from '../../features/admin/types/admin.types';
import AdminBottomNavigation from '../../features/admin/components/AdminBottomNavigation';
import { useAdminAuth } from '../../features/admin/hooks/useAdminAuth';
import { useAdminActivity } from '../../features/admin/hooks/useAdminActivity';
import { getAdminPageAuthScreen } from './components/AdminPageAuthScreen';
import AdminPageHeader from './components/AdminPageHeader';
import AdminPageDashboard from './components/AdminPageDashboard';

export default function AdminPage() {
  const {
    session, admin, isAdmin, isChecking, isLoggingIn, loginError, authError,
    clearLoginError, retryAuthorization, login, logout,
  } = useAdminAuth();
  const activityData = useAdminActivity(isAdmin, session?.user.id ?? null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [adminTheme, setAdminTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('simatu-admin-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('simatu-admin-theme', adminTheme);
    } catch {
      // Theme remains usable when browser storage is unavailable.
    }
  }, [adminTheme]);

  useEffect(() => { window.scrollTo(0, 0); }, [activeTab]);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await login(email, password);
  }

  const authScreen = getAdminPageAuthScreen({
    session, isAdmin, isChecking, authError, email, password, loginError, isLoggingIn,
    onEmailChange: setEmail, onPasswordChange: setPassword, onLogin: handleLogin,
    onClearLoginError: clearLoginError, onRetryAuthorization: retryAuthorization, onLogout: logout,
  });
  if (authScreen) return authScreen;
  if (!session) return null;

  const userName =
    session.user.user_metadata?.first_name ??
    session.user.user_metadata?.full_name ??
    session.user.user_metadata?.name ??
    session.user.email?.split('@')[0] ??
    'Admin';
  const isMoodboard = activeTab === 'marketplace';

  return (
    <main
      className={isMoodboard ? 'admin-scope admin-marketplace-admin-viewport' : 'admin-scope min-h-screen bg-white'}
      data-theme={adminTheme}
      style={isMoodboard
        ? { ...buildAdminThemeStyle(adminTheme), height: '100dvh', maxHeight: '100dvh', minHeight: 0, overflow: 'hidden', padding: 0, margin: 0, background: '#111' }
        : buildAdminThemeStyle(adminTheme)}
    >
      {!isMoodboard && (
        <AdminPageHeader
          email={session.user.email?.split('@')[0] || 'Admin'}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          adminTheme={adminTheme}
          setAdminTheme={setAdminTheme}
          onLogout={logout}
        />
      )}
      <AdminPageDashboard
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        admin={admin}
        session={session}
        userName={userName}
        activityData={activityData}
      />
      {!isMoodboard && (
        <AdminBottomNavigation activeTab={activeTab} onTabChange={setActiveTab} adminRole={admin?.role} />
      )}
    </main>
  );
}
