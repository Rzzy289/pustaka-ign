import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { AuthProvider, useAuth } from './auth';
import { ToastProvider, Spinner } from './components/UI';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Catalog from './pages/Catalog';
import Circulation from './pages/Circulation';
import Reports from './pages/Reports';
import Users from './pages/Users';
import Letters from './pages/Letters';
import LetterPrint from './pages/LetterPrint';
import Profile from './pages/Profile';
import SettingsPage from './pages/Settings';
import Verify from './pages/Verify';

function BootScreen() {
  return (
    <div className="boot-screen">
      <div className="boot-logo">
        <BookOpen size={30} />
      </div>
      <div className="boot-copy">
        <strong>Pustaka IGN</strong>
        <span>Menyiapkan perpustakaan digital…</span>
      </div>
      <Spinner size={22} />
    </div>
  );
}

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, booting, isAdmin } = useAuth();
  const location = useLocation();

  if (booting) return <BootScreen />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/verifikasi" element={<Verify />} />
      <Route
        path="/surat/:id/cetak"
        element={
          <ProtectedRoute>
            <LetterPrint />
          </ProtectedRoute>
        }
      />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="/katalog" element={<Catalog />} />
        <Route path="/sirkulasi" element={<Circulation />} />
        <Route path="/laporan-pkl" element={<Reports />} />
        <Route path="/surat-bebas" element={<Letters />} />
        <Route path="/profil" element={<Profile />} />
        <Route
          path="/pengguna"
          element={
            <ProtectedRoute adminOnly>
              <Users />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pengaturan"
          element={
            <ProtectedRoute adminOnly>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
