import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LayoutDashboard, Zap, ArrowLeftRight, History, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { formatCOP } from '../../utils/format';

const navItems = [
  { to: '/comercio', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/comercio/operaciones', label: 'Operaciones', icon: ArrowLeftRight },
  { to: '/comercio/historial', label: 'Historial', icon: History },
];

export default function ComercioLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  const Sidebar = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-slate-700">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-8 h-8 bg-emerald-500/20 border border-emerald-500/30 rounded-xl flex items-center justify-center">
            <Zap className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="font-bold text-white">ColPagos</span>
        </div>
        <div className="text-sm font-semibold text-slate-200 truncate">{user?.comercio_nombre}</div>
        <div className="text-xs text-slate-500 mt-0.5">Panel de Operaciones</div>
        <div className="mt-3 bg-slate-900/60 rounded-xl px-3 py-2">
          <div className="text-xs text-slate-500">Saldo disponible</div>
          <div className="text-lg font-bold text-emerald-400 font-mono">{formatCOP(user?.comercio_saldo)}</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive
                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'}`
            }>
            <Icon className="w-4 h-4 flex-shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-3 py-4 border-t border-slate-700">
        <div className="px-3 py-2 mb-1">
          <div className="text-sm font-medium text-slate-200">{user?.nombre}</div>
          <div className="text-xs text-emerald-400">Operador</div>
        </div>
        <button onClick={handleLogout} className="flex items-center gap-2 w-full px-3 py-2 text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all">
          <LogOut className="w-4 h-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-900">
      <aside className="hidden lg:flex flex-col w-60 bg-slate-800 border-r border-slate-700 flex-shrink-0">
        <Sidebar />
      </aside>

      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-50 flex flex-col w-64 bg-slate-800 border-r border-slate-700">
            <button onClick={() => setSidebarOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <Sidebar />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="flex items-center justify-between px-4 lg:px-6 py-3 bg-slate-800 border-b border-slate-700 flex-shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-slate-400 hover:text-white">
            <Menu className="w-5 h-5" />
          </button>
          <div className="hidden lg:flex items-center gap-2 text-sm text-slate-400">
            <span>{user?.comercio_nombre}</span>
          </div>
          <div className="text-sm font-semibold text-emerald-400 font-mono lg:hidden">
            {formatCOP(user?.comercio_saldo)}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
