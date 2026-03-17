import { useEffect, useState } from 'react';
import { Search, Download, RotateCcw, ChevronLeft, ChevronRight, AlertTriangle, Filter } from 'lucide-react';
import api from '../../utils/api';
import { formatCOP, formatDate, tipoColor, estadoColor } from '../../utils/format';

export default function AdminTransacciones() {
  const [txs, setTxs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filtros, setFiltros] = useState({ tipo: '', estado: '', desde: '', hasta: '', documento: '', alertas: '' });
  const [comercios, setComercios] = useState([]);
  const [selectedComercio, setSelectedComercio] = useState('');
  const [exporting, setExporting] = useState(false);
  const LIMIT = 30;

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: LIMIT });
      Object.entries(filtros).forEach(([k, v]) => { if (v) params.set(k, v); });
      if (selectedComercio) params.set('comercioId', selectedComercio);
      const res = await api.get(`/transacciones?${params}`);
      setTxs(res.data.data);
      setTotal(res.data.total);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const loadComercios = async () => {
    const res = await api.get('/comercios?limit=100');
    setComercios(res.data.data);
  };

  useEffect(() => { loadComercios(); }, []);
  useEffect(() => { load(); }, [page, filtros, selectedComercio]);

  const reversar = async (id) => {
    const motivo = prompt('Motivo del reverso:');
    if (!motivo) return;
    try {
      await api.post(`/transacciones/${id}/reversar`, { motivo });
      load();
      alert('Transacción revertida exitosamente');
    } catch (err) { alert(err.response?.data?.error || 'Error'); }
  };

  const exportar = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filtros).forEach(([k, v]) => { if (v) params.set(k, v); });
      if (selectedComercio) params.set('comercioId', selectedComercio);
      const res = await api.get(`/reportes/exportar?${params}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `colpagos_reporte_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) { alert('Error exportando'); }
    finally { setExporting(false); }
  };

  const setF = (k, v) => { setFiltros(p => ({ ...p, [k]: v })); setPage(1); };
  const pages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Transacciones</h1>
          <p className="text-slate-400 text-sm">{total.toLocaleString()} transacciones</p>
        </div>
        <button onClick={exportar} disabled={exporting} className="btn-secondary flex items-center gap-2">
          <Download className="w-4 h-4" />
          {exporting ? 'Exportando...' : 'Exportar Excel'}
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex items-center gap-2 text-slate-400 text-sm mb-3">
          <Filter className="w-4 h-4" /> Filtros
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <select className="input text-sm" value={selectedComercio} onChange={e => { setSelectedComercio(e.target.value); setPage(1); }}>
            <option value="">Todos los comercios</option>
            {comercios.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          <select className="input text-sm" value={filtros.tipo} onChange={e => setF('tipo', e.target.value)}>
            <option value="">Todos los tipos</option>
            {['RECAUDO','RETIRO','TRANSFERENCIA','AJUSTE','REVERSO'].map(t => <option key={t}>{t}</option>)}
          </select>
          <select className="input text-sm" value={filtros.estado} onChange={e => setF('estado', e.target.value)}>
            <option value="">Todos los estados</option>
            {['COMPLETADA','PENDIENTE','FALLIDA','REVERTIDA'].map(s => <option key={s}>{s}</option>)}
          </select>
          <input type="date" className="input text-sm" value={filtros.desde} onChange={e => setF('desde', e.target.value)} placeholder="Desde" />
          <input type="date" className="input text-sm" value={filtros.hasta} onChange={e => setF('hasta', e.target.value)} placeholder="Hasta" />
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input type="text" className="input text-sm pl-8" placeholder="Documento..." value={filtros.documento} onChange={e => setF('documento', e.target.value)} />
          </div>
        </div>
        <div className="flex items-center gap-3 mt-3">
          <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer">
            <input type="checkbox" className="rounded" checked={filtros.alertas === 'true'} onChange={e => setF('alertas', e.target.checked ? 'true' : '')} />
            <AlertTriangle className="w-3.5 h-3.5 text-yellow-400" />
            Solo alertas
          </label>
          <button onClick={() => { setFiltros({ tipo: '', estado: '', desde: '', hasta: '', documento: '', alertas: '' }); setSelectedComercio(''); setPage(1); }}
            className="text-xs text-slate-500 hover:text-slate-300">
            Limpiar filtros
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-700 bg-slate-900/30">
                <th className="text-left px-5 py-3">ID</th>
                <th className="text-left px-4 py-3">Comercio</th>
                <th className="text-left px-4 py-3">Tipo</th>
                <th className="text-left px-4 py-3">Cliente</th>
                <th className="text-right px-4 py-3">Valor</th>
                <th className="text-left px-4 py-3">Estado</th>
                <th className="text-left px-4 py-3">Fecha</th>
                <th className="text-center px-4 py-3">Acc.</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i} className="border-b border-slate-700/30">
                    <td colSpan={8} className="px-5 py-3"><div className="h-4 bg-slate-700/50 rounded animate-pulse" /></td>
                  </tr>
                ))
              ) : txs.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-slate-500">Sin transacciones</td></tr>
              ) : txs.map(t => (
                <tr key={t.id} className={`table-row ${t.es_alerta ? 'bg-yellow-500/5' : ''}`}>
                  <td className="px-5 py-3">
                    <div className="font-mono text-xs text-slate-500 flex items-center gap-1">
                      {t.id.substring(0, 8)}...
                      {t.es_alerta && <AlertTriangle className="w-3 h-3 text-yellow-400" />}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-200 max-w-[140px] truncate">{t.comercio_nombre}</td>
                  <td className="px-4 py-3"><span className={tipoColor(t.tipo)}>{t.tipo}</span></td>
                  <td className="px-4 py-3">
                    <div className="text-slate-300 text-xs">{t.documento_cliente || '-'}</div>
                    <div className="text-slate-500 text-xs">{t.nombre_cliente || ''}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold">
                    <span className={t.tipo === 'RETIRO' ? 'text-red-400' : t.tipo === 'RECAUDO' ? 'text-emerald-400' : 'text-blue-400'}>
                      {t.tipo === 'RETIRO' ? '-' : '+'}{formatCOP(t.valor)}
                    </span>
                  </td>
                  <td className="px-4 py-3"><span className={estadoColor(t.estado)}>{t.estado}</span></td>
                  <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">{formatDate(t.created_at)}</td>
                  <td className="px-4 py-3 text-center">
                    {['RECAUDO', 'RETIRO'].includes(t.tipo) && t.estado === 'COMPLETADA' && (
                      <button onClick={() => reversar(t.id)} title="Reversar"
                        className="p-1.5 hover:bg-yellow-500/20 rounded-lg text-slate-400 hover:text-yellow-400 transition-colors">
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-slate-700">
            <span className="text-xs text-slate-500">Mostrando {((page - 1) * LIMIT) + 1}–{Math.min(page * LIMIT, total)} de {total}</span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary py-1.5 px-3 text-xs">
                <ChevronLeft className="w-3 h-3" />
              </button>
              <span className="text-xs text-slate-500 self-center">{page}/{pages}</span>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="btn-secondary py-1.5 px-3 text-xs">
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
