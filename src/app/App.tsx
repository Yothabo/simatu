import React, { Suspense } from 'react';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import MetaTags from './components/MetaTags';
import ScrollToHash from './components/ScrollToHash';
import { useTouchSelection } from '../shared/hooks/useTouchSelection';


const DiscoveryPage = React.lazy(
  () => import('../systems/homepage').then(({ DiscoveryPage }) => ({ default: DiscoveryPage }))
);
const CustomerProfilePage = React.lazy(() => import('../systems/marketplace').then(({ CustomerProfilePage }) => ({ default: CustomerProfilePage })));
const NotFound = React.lazy(() => import('../pages/NotFound'));
const UpdatePassword = React.lazy(() => import('../pages/UpdatePassword'));
const NetworkApplicationPage = React.lazy(
  () => import('../systems/homepage').then(({ NetworkApplicationPage }) => ({ default: NetworkApplicationPage }))
);
const AdminPage = React.lazy(() => import('../pages/admin/AdminPage'));
const ProviderPortalPage = React.lazy(() => import('../features/provider/ProviderPortalPage'));
const ServiceRequestPage = React.lazy(() => import('../systems/marketplace').then(({ ServiceRequestPage }) => ({ default: ServiceRequestPage })));

class AdminErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Admin page rendering failed:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeContent: 'center',
            gap: 16,
            padding: 24,
            background: '#fff',
            color: '#202124',
            textAlign: 'center',
          }}
        >
          <h1>Admin could not be loaded</h1>
          <p>Something went wrong while opening the admin dashboard.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Reload admin
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}

function RouteLoadingFallback() {
  return (
    <main
      role="status"
      aria-live="polite"
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeContent: 'center',
        padding: 24,
        background: '#fff',
        color: '#4d4d4d',
      }}
    >
      Loading page...
    </main>
  );
}

function MarketplaceLayout() {
  return (
    <>
      <DiscoveryPage />
      <Outlet />
    </>
  );
}

function AppRoutes() {
  return (
    <>
      <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
          <Route element={<MarketplaceLayout />}>
            <Route path="/" element={null} />
            <Route path="/profile" element={<CustomerProfilePage />} />
          </Route>
          <Route path="/join-network" element={<NetworkApplicationPage />} />
          <Route path="/provider" element={<ProviderPortalPage />} />
          <Route path="/request-service" element={<ServiceRequestPage />} />
          <Route path="/update-password" element={<UpdatePassword />} />
          <Route path="/admin" element={<AdminErrorBoundary><Suspense fallback={<div style={{ color: 'white', padding: 30 }}>Loading admin module...</div>}><AdminPage /></Suspense></AdminErrorBoundary>} />
          <Route path="*" element={<NotFound />} />
        </Routes>

      </Suspense>
      <Toaster position="top-right" containerStyle={{ top: 90, right: 20 }} />
    </>
  );
}

function App() {
  useTouchSelection();

  return (
    <BrowserRouter>
      <ScrollToHash />
      <MetaTags />
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
