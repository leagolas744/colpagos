import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, ArrowLeftRight, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { formatCOP, formatDate, tipoColor } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';

export default function ComercioDashboard() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [dashRes] = await Promise.all([
        api.get('/dashboard/comercio'),
        refreshUser()
      ]);
      setData(dashRes.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const hoy = data?.hoy || {};
  const mes = data?.mes || {};
  const recientes = data?.recientes || [];
  const comercio = data?.comercio || {};

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">{comercio.nombre || 'Mi Comercio'}</h1>
          <p className="text-slate-400 text-sm mt-0.5">Resumen de operaciones</p>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Saldo grande */}
      <div className="card p-6 bg-gradient-to-br from-emerald-500/10 to-slate-800 border-emerald-500/20">
        <div className="text-sm text-slate-400 mb-1">Saldo disponible</div>
        {loading ? (
          <div className="h-10 w-48 bg-slate-700 rounded-lg animate-pulse" />
        ) : (
          <div className="text-4xl font-bold text-emerald-400 font-mono">{formatCOP(comercio.saldo)}</div>
        )}
        <div className="mt-4 flex gap-3">
          <button onClick={() => navigate('/comercio/operaciones')} className="btn-primary flex items-center gap-2 text-sm flex-1 justify-center">
            <ArrowLeftRight className="w-4 h-4" />
            Nueva operación
          </button>
        </div>
      </div>

      {/* Stats hoy */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="stat-card">
          <div className="w-9 h-9 bg-emerald-500/15 border border-emerald-500/20 rounded-xl flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          {loading ? <div className="h-6 w-20 bg-slate-700 rounded animate-pulse" /> : (
            <div className="text-xl font-bold text-white font-mono">{formatCOP(hoy.recaudado)}</div>
          )}
          <div className="text-xs text-slate-400">Recaudado hoy</div>
        </div>
        <div className="stat-card">
          <div className="w-9 h-9 bg-red-500/15 border border-red-500/20 rounded-xl flex items-center justify-center">
            <TrendingDown className="w-4 h-4 text-red-400" />
          </div>
          {loading ? <div className="h-6 w-20 bg-slate-700 rounded animate-pulse" /> : (
            <div className="text-xl font-bold text-white font-mono">{formatCOP(hoy.retirado)}</div>
          )}
          <div className="text-xs text-slate-400">Retirado hoy</div>
        </div>
        <div className="stat-card col-span-2 sm:col-span-1">
          <div className="w-9 h-9 bg-blue-500/15 border border-blue-500/20 rounded-xl flex items-center justify-center">
            <ArrowLeftRight className="w-4 h-4 text-blue-400" />
          </div>
          {loading ? <div className="h-6 w-12 bg-slate-700 rounded animate-pulse" /> : (
            <div className="text-xl font-bold text-white font-mono">{hoy.transacciones || 0}</div>
          )}
          <div className="text-xs text-slate-400">Transacciones hoy</div>
        </div>
      </div>

      {/* Mes actual */}
      <div className="card p-4">
        <h3 className="text-sm font-semibold text-slate-300 mb-3">Resumen del mes</h3>
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            { label: 'Recaudado', value: formatCOP(mes.recaudado), color: 'text-emerald-400' },
            { label: 'Retirado', value: formatCOP(mes.retirado), color: 'text-red-400' },
            { label: 'Operaciones', value: mes.transacciones || 0, color: 'text-slate-200' },
          ].map(i => (
            <div key={i.label} className="bg-slate-900/50 rounded-xl p-3">
              <div className={`font-bold font-mono text-sm ${i.color}`}>{i.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{i.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Últimas transacciones */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-300">Últimas operaciones</h3>
          <button onClick={() => navigate('/comercio/historial')} className="text-xs text-emerald-400 hover:text-emerald-300">
            Ver todas →
          </button>
        </div>
        {loading ? (
          <div className="space-y-2">
            {[...Array(4)].map((_, i) => <div key={i} className="h-12 bg-slate-700/30 rounded-xl animate-pulse" />)}
          </div>
        ) : recientes.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-sm">Sin operaciones registradas</div>
        ) : (
          <div className="space-y-1">
            {recientes.map(t => (
              <div key={t.id} className="flex items-center justify-between px-3 py-2.5 hover:bg-slate-700/30 rounded-xl transition-colors">
                <div className="flex items-center gap-3">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                    t.tipo === 'RECAUDO' ? 'bg-emerald-500/20 text-emerald-400' :
                    t.tipo === 'RETIRO' ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'
                  }`}>
                    {t.tipo === 'RECAUDO' ? '↑' : t.tipo === 'RETIRO' ? '↓' : '↔'}
                  </div>
                  <div>
                    <div className="text-sm text-slate-200">{t.concepto || t.tipo}</div>
                    <div className="text-xs text-slate-500">{t.documento_cliente || formatDate(t.created_at)}</div>
                  </div>
                </div>
                <div className={`font-mono font-semibold text-sm ${t.tipo === 'RETIRO' ? 'text-red-400' : 'text-emerald-400'}`}>
                  {t.tipo === 'RETIRO' ? '-' : '+'}{formatCOP(t.valor)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
