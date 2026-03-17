import { useEffect, useState } from 'react';
import { Search, Download, ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import api from '../../utils/api';
import { formatCOP, formatDate, tipoColor, estadoColor } from '../../utils/format';

export default function ComercioHistorial() {
  const [txs, setTxs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filtros, setFiltros] = useState({ tipo: '', desde: '', hasta: '', documento: '' });
  const [exporting, setExporting] = useState(false);
  const LIMIT = 25;

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: LIMIT });
      Object.entries(filtros).forEach(([k, v]) => { if (v) params.set(k, v); });
      const res = await api.get(`/transacciones?${params}`);
      setTxs(res.data.data);
      setTotal(res.data.total);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [page, filtros]);

  const setF = (k, v) => { setFiltros(p => ({ ...p, [k]: v })); setPage(1); };

  const exportar = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filtros).forEach(([k, v]) => { if (v) params.set(k, v); });
      const res = await api.get(`/reportes/exportar?${params}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `historial_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) { alert('Error exportando'); }
    finally { setExporting(false); }
  };

  const pages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Historial</h1>
          <p className="text-slate-400 text-sm">{total} transacciones</p>
        </div>
        <button onClick={exportar} disabled={exporting} className="btn-secondary flex items-center gap-2 text-sm">
          <Download className="w-4 h-4" />
          {exporting ? '...' : 'Excel'}
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <select className="input text-sm" value={filtros.tipo} onChange={e => setF('tipo', e.target.value)}>
            <option value="">Todos los tipos</option>
            {['RECAUDO','RETIRO','TRANSFERENCIA','AJUSTE','REVERSO'].map(t => <option key={t}>{t}</option>)}
          </select>
          <input type="date" className="input text-sm" value={filtros.desde} onChange={e => setF('desde', e.target.value)} />
          <input type="date" className="input text-sm" value={filtros.hasta} onChange={e => setF('hasta', e.target.value)} />
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input type="text" className="input text-sm pl-8" placeholder="Documento..."
              value={filtros.documento} onChange={e => setF('documento', e.target.value)} />
          </div>
        </div>
      </div>

      {/* List */}
      <div className="space-y-2">
        {loading ? (
          [...Array(6)].map((_, i) => (
            <div key={i} className="card p-4 animate-pulse">
              <div className="h-4 bg-slate-700/50 rounded w-2/3" />
            </div>
          ))
        ) : txs.length === 0 ? (
          <div className="card p-12 text-center text-slate-500">Sin transacciones en este período</div>
        ) : txs.map(t => (
          <div key={t.id} className="card p-4 hover:border-slate-600 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg font-bold ${
                  t.tipo === 'RECAUDO' ? 'bg-emerald-500/20 text-emerald-400' :
                  t.tipo === 'RETIRO' ? 'bg-red-500/20 text-red-400' :
                  'bg-blue-500/20 text-blue-400'
                }`}>
                  {t.tipo === 'RECAUDO' ? '↑' : t.tipo === 'RETIRO' ? '↓' : '↔'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-200">{t.concepto || t.tipo}</span>
                    <span className={tipoColor(t.tipo)}>{t.tipo}</span>
                    <span className={estadoColor(t.estado)}>{t.estado}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {t.documento_cliente && <span className="font-mono mr-2">{t.documento_cliente}</span>}
                    {t.nombre_cliente && <span className="mr-2">{t.nombre_cliente}</span>}
                    {formatDate(t.created_at)}
                  </div>
                  <div className="text-xs text-slate-600 font-mono mt-0.5">{t.id.substring(0, 16)}...</div>
                </div>
              </div>
              <div className="text-right">
                <div className={`font-bold font-mono text-base ${t.tipo === 'RETIRO' ? 'text-red-400' : 'text-emerald-400'}`}>
                  {t.tipo === 'RETIRO' ? '-' : '+'}{formatCOP(t.valor)}
                </div>
                <div className="text-xs text-slate-500">{t.usuario_nombre}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary py-2 px-3">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm text-slate-400">{page} / {pages}</span>
          <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="btn-secondary py-2 px-3">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
