import { AuthProvider } from "./context/AuthContext";
import { NotificationsProvider } from "./context/NotificationsContext";
import { Suspense, lazy } from "react";
import Login from "./pages/Login";
import PasswordModal from "./components/PasswordModal";
import Sidebar from "./components/SideBar/Sidebar";

import { Routes, Route } from "react-router-dom";
import { useAppNotifications } from "./hooks/useNotifications";
import { useAuth } from "./context/AuthContext";

// Lazy load pages
const Admin = lazy(() => import("./pages/Admin"));
const DevicePage = lazy(() => import("./pages/DevicePage"));
const HomePage = lazy(() => import("./pages/HomePage"));
const DebtsPage = lazy(() => import("./pages/DebtsPage"));
const ProductsPage = lazy(() => import("./pages/ProductsPage"));
const ReportsPage = lazy(() => import("./pages/ReportsPage"));
const SessionsHistoryPage = lazy(() => import("./pages/SessionsHistoryPage"));

function AppContent() {
  useAppNotifications();

  const { isAuthenticated, login, showPasswordModal, hidePasswordModal } = useAuth();

  // شاشة تسجيل الدخول
  if (!isAuthenticated) {
    return <Login onLogin={login} />;
  }

  return (
    <NotificationsProvider>
      <div
        className="flex h-screen w-full bg-neutral-950"
        dir="ltr"
        lang="ar"
      >
        {/* Sidebar */}
        <Sidebar />

        {/* Main Content - min-w-0 is REQUIRED for flex to shrink properly */}
        <main className="flex-1 min-w-0 min-h-0 p-4 overflow-auto" dir="rtl">
          <Suspense
            fallback={
              <div className="flex items-center justify-center h-full text-neutral-500">
                جاري التحميل...
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/devices/:playstationId" element={<DevicePage />} />
              <Route path="/debts" element={<DebtsPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/sessions" element={<SessionsHistoryPage />} />
              <Route path="/admin" element={<Admin />} />
            </Routes>
          </Suspense>
        </main>

        {/* Password Modal inside layout flow */}
        <PasswordModal
          isOpen={showPasswordModal}
          onClose={hidePasswordModal}
          onSuccess={hidePasswordModal}
        />
      </div>
    </NotificationsProvider>
  );
}

function App() {
  return (
    <div className="bg-neutral-950 min-h-screen">
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </div>
  );
}

export default App;