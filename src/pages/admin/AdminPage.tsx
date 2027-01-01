import { useState } from 'react';
import type * as React from 'react';
import { buildAdminThemeStyle } from '../../design-system/themes/admin';
import '../../design-system/styles/admin-typography.css';
import '../../design-system/styles/admin-spacing.css';
import '../../design-system/styles/admin-theme.css';
import '../../design-system/components/AdminButton/AdminButton.css';
import '../../design-system/components/AdminRow/AdminRow.css';
import { useAdminAuth } from '../../features/admin/hooks/useAdminAuth';
import MoodboardTaxonomyAdmin from '../../features/admin/components/MoodboardTaxonomyAdmin';
import { getAdminPageAuthScreen } from './components/AdminPageAuthScreen';
import { AdminAccessDeniedScreen } from './AdminDeniedScreens';

export default function AdminPage() {
  const {
    session, admin, isAdmin, isChecking, isLoggingIn, loginError, authError,
    clearLoginError, retryAuthorization, login, logout,
  } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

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
  if (admin?.role !== 'super_admin') return <AdminAccessDeniedScreen onLogout={logout} />;

  return (
    <main
      className="admin-scope admin-moodboard-admin-viewport"
      data-theme="dark"
      style={{
        ...buildAdminThemeStyle('dark'),
        width: '100%',
        height: '100dvh',
        maxHeight: '100dvh',
        minHeight: 0,
        overflow: 'hidden',
        padding: 0,
        margin: 0,
        background: 'var(--hp-color-background)',
      }}
    >
      <header style={{
        position: 'absolute', zIndex: 80, top: 10, right: 14,
        display: 'flex', alignItems: 'center', gap: 12,
        color: '#fff', fontSize: 12,
      }}>
        <span>Super Admin</span>
        <button type="button" onClick={() => void logout()} style={{
          border: '1px solid rgba(255,255,255,.35)', borderRadius: 999,
          padding: '7px 12px', background: 'rgba(0,0,0,.55)', color: '#fff',
          cursor: 'pointer',
        }}>Sign out</button>
      </header>
      <MoodboardTaxonomyAdmin accessToken={session.access_token} onReturn={() => {}} />
    </main>
  );
}
