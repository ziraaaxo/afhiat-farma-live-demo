import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { GuideProvider } from './context/GuideContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopNavbar from './components/TopNavbar.jsx';
import ChatbotWidget from './components/ChatbotWidget.jsx';
import GuideSpotlight from './components/GuideSpotlight.jsx';
import LoginView from './views/LoginView.jsx';
import DashboardView from './views/DashboardView.jsx';
import ProductsView from './views/ProductsView.jsx';
import StockInView from './views/StockInView.jsx';
import StockOutView from './views/StockOutView.jsx';
import StockHistoryView from './views/StockHistoryView.jsx';
import ProcurementView from './views/ProcurementView.jsx';
import SuppliersView from './views/SuppliersView.jsx';
import PanduanView from './views/PanduanView.jsx';

const SIDEBAR_STORAGE_KEY = 'apotek-afhiat-sidebar-collapsed';

function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 -bottom-24 -z-10 overflow-hidden bg-canvas-bg"
      style={{ transform: 'translate3d(0, 0, 0)' }}
    >
      <div
        className="absolute inset-0 bg-cover bg-center opacity-35"
        style={{ backgroundImage: "url('/bg-apotek-asli.jpeg')" }}
      />
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: 'rgba(11, 15, 23, 0.55)',
          backgroundImage:
            'radial-gradient(circle at 24% 18%, rgba(220, 38, 38, 0.06), transparent 42%), radial-gradient(circle at 82% 78%, rgba(13, 148, 136, 0.05), transparent 45%)',
        }}
      />
    </div>
  );
}

function AppShell({ children }) {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch (err) {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch (err) {
      // abaikan jika localStorage dibatasi
    }
  }, [collapsed]);

  return (
    <div className="min-h-screen bg-transparent">
      <Sidebar
        user={user}
        onLogout={logout}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />
      <main
        className={`px-4 pb-28 pt-4 transition-[margin] duration-normal sm:px-6 lg:px-8 lg:pb-10 lg:pt-6 ${
          collapsed ? 'lg:ml-[84px]' : 'lg:ml-[264px]'
        }`}
      >
        <div
          className={`mx-auto transition-[max-width] duration-normal ${
            collapsed ? 'max-w-[1168px]' : 'max-w-[1000px]'
          }`}
        >
          <TopNavbar user={user} onLogout={logout} />
          {children}
        </div>
      </main>
      <ChatbotWidget />
      <GuideSpotlight />
    </div>
  );
}

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <p className="text-body text-ink-muted">Memuat sesi…</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <p className="text-body text-ink-muted">Memuat sesi…</p>
      </div>
    );
  }
  if (user) return <Navigate to="/dasbor" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <GuideProvider>
        <AmbientBackground />
        <Routes>
        <Route
          path="/login"
          element={
            <PublicOnly>
              <LoginView />
            </PublicOnly>
          }
        />
        <Route
          path="/dasbor"
          element={
            <Protected>
              <DashboardView />
            </Protected>
          }
        />
        <Route
          path="/produk"
          element={
            <Protected>
              <ProductsView />
            </Protected>
          }
        />
        <Route
          path="/stok-masuk"
          element={
            <Protected>
              <StockInView />
            </Protected>
          }
        />
        <Route
          path="/stok-keluar"
          element={
            <Protected>
              <StockOutView />
            </Protected>
          }
        />
        <Route
          path="/riwayat"
          element={
            <Protected>
              <StockHistoryView />
            </Protected>
          }
        />
        <Route
          path="/pengadaan"
          element={
            <Protected>
              <ProcurementView />
            </Protected>
          }
        />
        <Route
          path="/supplier"
          element={
            <Protected>
              <SuppliersView />
            </Protected>
          }
        />
        <Route
          path="/panduan"
          element={
            <Protected>
              <PanduanView />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/dasbor" replace />} />
      </Routes>
      </GuideProvider>
    </AuthProvider>
  );
}
