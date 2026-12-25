import React, { Suspense } from 'react';
import { BrowserRouter, Link, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import MetaTags from './components/MetaTags';
import './MarketplaceCartOverlay.css';
import ScrollToHash from './components/ScrollToHash';
import { useTouchSelection } from '../shared/hooks/useTouchSelection';

import { GlobalCartProvider } from '../shared/cart/CartContext';
import { MarketplaceProductDetailPage } from '../systems/homepage';

const DiscoveryPage = React.lazy(
  () => import('../systems/homepage').then(({ DiscoveryPage }) => ({ default: DiscoveryPage }))
);
const MarketplaceCartPage = React.lazy(() => import('../systems/marketplace').then(({ MarketplaceCartPage }) => ({ default: MarketplaceCartPage })));
const CustomerProfilePage = React.lazy(() => import('../systems/marketplace').then(({ CustomerProfilePage }) => ({ default: CustomerProfilePage })));
const NotFound = React.lazy(() => import('../pages/NotFound'));
const UpdatePassword = React.lazy(() => import('../pages/UpdatePassword'));
const MarketplaceProductDiscoveryPage = React.lazy(
  () => import('../systems/homepage').then(({ MarketplaceProductDiscoveryPage }) => ({ default: MarketplaceProductDiscoveryPage }))
);
const NetworkApplicationPage = React.lazy(
  () => import('../systems/homepage').then(({ NetworkApplicationPage }) => ({ default: NetworkApplicationPage }))
);
const AdminPage = React.lazy(() => import('../pages/admin/AdminPage'));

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

function MarketplaceCartOverlayRoute() { return <section className="marketplace-cart-overlay" aria-label="Marketplace cart"><Link to="/" className="marketplace-cart-overlay__close" aria-label="Close cart and return to discovery">×</Link><div className="marketplace-cart-overlay__content"><MarketplaceCartPage /></div></section>; }
function MarketplaceLayout() {
  return (
    <>
      <DiscoveryPage />
      <Outlet />
    </>
  );
}

function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const backgroundLocation = (location.state as { backgroundLocation?: typeof location } | null)?.backgroundLocation;

  return (
    <GlobalCartProvider>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes location={backgroundLocation || location}>
          <Route element={<MarketplaceLayout />}>
            <Route path="/" element={null} />
            <Route path="/discover/:categoryId/products/:subcategoryId" element={<MarketplaceProductDiscoveryPage />} />
            <Route path="/product/:productId" element={<MarketplaceProductDetailPage />} />
            <Route path="/cart" element={<MarketplaceCartOverlayRoute />} />
            <Route path="/checkout" element={<MarketplaceCartOverlayRoute />} />
            <Route path="/profile" element={<CustomerProfilePage />} />
          </Route>
          <Route path="/join-network" element={<NetworkApplicationPage />} />
          <Route path="/update-password" element={<UpdatePassword />} />
          <Route path="/admin" element={<AdminErrorBoundary><Suspense fallback={<div style={{ color: 'white', padding: 30 }}>Loading admin module...</div>}><AdminPage /></Suspense></AdminErrorBoundary>} />
          <Route path="*" element={<NotFound />} />
        </Routes>

        {backgroundLocation && (
          <div className="marketplace-product-detail-overlay" aria-label="Product detail overlay">
            <button
              type="button"
              className="marketplace-product-detail-overlay__backdrop"
              aria-label="Close product details"
              onClick={() => navigate(-1)}
            />
            <Routes>
              <Route path="/product/:productId" element={<MarketplaceProductDetailPage overlay />} />
            </Routes>
          </div>
        )}
      </Suspense>
      <Toaster position="top-right" containerStyle={{ top: 90, right: 20 }} />
    </GlobalCartProvider>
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
