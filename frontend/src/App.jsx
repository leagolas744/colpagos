import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Pages
import LoginPage from './pages/LoginPage';
import AdminLayout from './pages/admin/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminComercios from './pages/admin/AdminComercios';
import AdminTransacciones from './pages/admin/AdminTransacciones';
import AdminUsuarios from './pages/admin/AdminUsuarios';
import AdminAuditoria from './pages/admin/AdminAuditoria';
import ComercioLayout from './pages/comercio/ComercioLayout';
import ComercioDashboard from './pages/comercio/ComercioDashboard';
import ComercioOperaciones from './pages/comercio/ComercioOperaciones';
import ComercioHistorial from './pages/comercio/ComercioHistorial';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-slate-400 text-sm">Cargando...</span>
      </div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.rol)) {
    return <Navigate to={user.rol === 'ADMIN' ? '/admin' : '/comercio'} replace />;
  }
  return children;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.rol === 'ADMIN' ? '/admin' : '/comercio'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          {/* ADMIN routes */}
          <Route path="/admin" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminLayout />
            </ProtectedRoute>
          }>
            <Route index element={<AdminDashboard />} />
            <Route path="comercios" element={<AdminComercios />} />
            <Route path="transacciones" element={<AdminTransacciones />} />
            <Route path="usuarios" element={<AdminUsuarios />} />
            <Route path="auditoria" element={<AdminAuditoria />} />
          </Route>

          {/* COMERCIO routes */}
          <Route path="/comercio" element={
            <ProtectedRoute allowedRoles={['COMERCIO']}>
              <ComercioLayout />
            </ProtectedRoute>
          }>
            <Route index element={<ComercioDashboard />} />
            <Route path="operaciones" element={<ComercioOperaciones />} />
            <Route path="historial" element={<ComercioHistorial />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
