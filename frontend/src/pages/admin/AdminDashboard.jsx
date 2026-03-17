import { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { TrendingUp, TrendingDown, ArrowLeftRight, AlertTriangle, Store, DollarSign, RefreshCw } from 'lucide-react';
import api from '../../utils/api';
import { formatCOP, formatDate, tipoColor, estadoColor } from '../../utils/format';

function StatCard({ label, value, sub, icon: Icon, color = 'emerald', loading }) {
  const colors = {
    emerald: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
    red: 'bg-red-500/15 text-red-400 border-red-500/20',
    blue: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
    yellow: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/20',
  };
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between">
        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${colors[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      {loading ? (
        <div className="h-7 w-24 bg-slate-700 rounded-lg animate-pulse mt-1" />
      ) : (
        <div className="text-2xl font-bold text-white font-mono">{value}</div>
      )}
      <div>
        <div className="text-sm text-slate-400">{label}</div>
        {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard/admin');
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const hoy = data?.hoy || {};
  const tendencia = data?.tendencia || [];
  const comercios = data?.comercios || {};

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-slate-400 text-sm mt-0.5">Resumen operativo del día</p>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Recaudado hoy" value={formatCOP(hoy.total_recaudado)} icon={TrendingUp} color="emerald" loading={loading} />
        <StatCard label="Retirado hoy" value={formatCOP(hoy.total_retirado)} icon={TrendingDown} color="red" loading={loading} />
        <StatCard label="Comisiones" value={formatCOP(hoy.comisiones_generadas)} icon={DollarSign} color="blue" loading={loading} />
        <StatCard label="Transacciones" value={hoy.total_transacciones || 0} sub="hoy" icon={ArrowLeftRight} color="yellow" loading={loading} />
      </div>

      {/* Second row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Comercios activos" value={comercios.activos || 0} icon={Store} color="emerald" loading={loading} />
        <StatCard label="Suspendidos" value={comercios.suspendidos || 0} icon={Store} color="yellow" loading={loading} />
        <StatCard label="Bloqueados" value={comercios.bloqueados || 0} icon={Store} color="red" loading={loading} />
        <StatCard label="Alertas hoy" value={hoy.total_alertas || 0} icon={AlertTriangle} color="yellow" loading={loading} />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Tendencia */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Tendencia 7 días — Recaudo vs Retiro</h3>
          {loading ? (
            <div className="h-48 bg-slate-700/30 rounded-xl animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={tendencia}>
                <defs>
                  <linearGradient id="gRecaudo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gRetiro" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="fecha" tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={v => v?.slice(5)} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 12 }}
                  formatter={(v) => formatCOP(v)}
                  labelFormatter={v => `Fecha: ${v}`}
                />
                <Area type="monotone" dataKey="recaudado" stroke="#22c55e" fill="url(#gRecaudo)" strokeWidth={2} name="Recaudo" />
                <Area type="monotone" dataKey="retirado" stroke="#ef4444" fill="url(#gRetiro)" strokeWidth={2} name="Retiro" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top comercios */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Top Comercios — Recaudo hoy</h3>
          {loading ? (
            <div className="h-48 bg-slate-700/30 rounded-xl animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data?.topComercios || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="nombre" tick={{ fill: '#94a3b8', fontSize: 11 }} width={100} />
                <Tooltip
                  contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 12 }}
                  formatter={(v) => formatCOP(v)}
                />
                <Bar dataKey="recaudo_hoy" fill="#22c55e" radius={[0, 6, 6, 0]} name="Recaudo" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Alertas recientes */}
      {data?.alertas?.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-yellow-400" />
            <h3 className="text-sm font-semibold text-slate-300">Alertas recientes (montos &gt; $1.000.000)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-700">
                  <th className="text-left pb-3">Comercio</th>
                  <th className="text-left pb-3">Tipo</th>
                  <th className="text-right pb-3">Valor</th>
                  <th className="text-left pb-3 pl-4">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {data.alertas.slice(0, 5).map(t => (
                  <tr key={t.id} className="table-row">
                    <td className="py-2.5 text-slate-200">{t.comercio_nombre}</td>
                    <td className="py-2.5"><span className={tipoColor(t.tipo)}>{t.tipo}</span></td>
                    <td className="py-2.5 text-right font-mono text-yellow-400">{formatCOP(t.valor)}</td>
                    <td className="py-2.5 pl-4 text-slate-500 text-xs">{formatDate(t.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cuenta concentradora */}
      {data?.concentradora && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-3">Cuenta Concentradora — {new Date().toLocaleDateString('es-CO')}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Recaudado', value: formatCOP(data.concentradora.total_recaudado), color: 'text-emerald-400' },
              { label: 'Total Retirado', value: formatCOP(data.concentradora.total_retirado), color: 'text-red-400' },
              { label: 'Transferido', value: formatCOP(data.concentradora.total_transferido), color: 'text-blue-400' },
              { label: 'Tx del día', value: data.concentradora.total_transacciones, color: 'text-slate-200' },
            ].map(i => (
              <div key={i.label} className="bg-slate-900/50 rounded-xl p-3">
                <div className={`text-lg font-bold font-mono ${i.color}`}>{i.value}</div>
                <div className="text-xs text-slate-500 mt-0.5">{i.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
