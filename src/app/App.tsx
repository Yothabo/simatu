import React, { Suspense } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import MetaTags from './components/MetaTags';
import ScrollToHash from './components/ScrollToHash';
import { useTouchSelection } from '../shared/hooks/useTouchSelection';

const DiscoveryPage = React.lazy(
  () => import('../workspaces/client').then(({ DiscoveryPage }) => ({ default: DiscoveryPage }))
);
const ActivityHistoryPage = React.lazy(
  () => import('../workspaces/client').then(({ ActivityHistoryPage }) => ({ default: ActivityHistoryPage }))
);
const ClientAccountPages = React.lazy(
  () => import('../workspaces/client').then(({ ClientAccountPages }) => ({ default: ClientAccountPages }))
);
const SafetyServicesPage = React.lazy(
  () => import('../workspaces/client').then(({ SafetyServicesPage }) => ({ default: SafetyServicesPage }))
);
const ProviderProfilePage = React.lazy(
  () => import('../workspaces/client').then(({ ProviderProfilePage }) => ({ default: ProviderProfilePage }))
);
const AdminPage = React.lazy(
  () => import('../workspaces/admin').then(({ AdminPage }) => ({ default: AdminPage }))
);
const NotFound = React.lazy(() => import('../pages/NotFound'));
const UpdatePassword = React.lazy(() => import('../pages/UpdatePassword'));

function RouteLoadingFallback() {
  return (
    <main role="status" aria-live="polite" aria-label="Loading Simatu" style={{
      position: 'fixed', inset: 0, zIndex: 100, minHeight: '100dvh',
      display: 'grid', placeContent: 'center', padding: 24,
      background: 'var(--simatu-color-canvas)', color: 'var(--simatu-color-text)',
    }}>
      Loading page...
    </main>
  );
}

export function AppRoutes() {
  const { pathname } = useLocation();
  const isStandaloneRoute = pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/update-password';
  const showPersistentClientHome = !isStandaloneRoute;

  return (
    <>
      {showPersistentClientHome && (
        <Suspense fallback={<RouteLoadingFallback />}>
          <DiscoveryPage />
        </Suspense>
      )}
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={null} />
          <Route path="/activity" element={<ActivityHistoryPage />} />
          <Route path="/activity/:type" element={<ActivityHistoryPage />} />
          <Route path="/saved" element={<ClientAccountPages />} />
          <Route path="/profile" element={<ClientAccountPages />} />
          <Route path="/settings" element={<ClientAccountPages />} />
          <Route path="/help" element={<ClientAccountPages />} />
          <Route path="/contact" element={<ClientAccountPages />} />
          <Route path="/safety-services" element={<SafetyServicesPage />} />
          <Route path="/providers/:providerId" element={<ProviderProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/update-password" element={<UpdatePassword />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Toaster position="top-right" containerStyle={{ top: 90, right: 20 }} />
    </>
  );
}

export default function App() {
  useTouchSelection();
  return (
    <BrowserRouter>
      <ScrollToHash />
      <MetaTags />
      <AppRoutes />
    </BrowserRouter>
  );
}
