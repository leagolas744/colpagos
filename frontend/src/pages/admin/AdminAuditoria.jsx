import { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import api from '../../utils/api';
import { formatDate } from '../../utils/format';

export default function AdminAuditoria() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/auditoria?limit=100')
      .then(res => setLogs(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const accionColor = (accion) => {
    if (accion.includes('CREAR')) return 'badge-green';
    if (accion.includes('EDITAR') || accion.includes('CAMBIAR')) return 'badge-yellow';
    if (accion.includes('BLOQUEO') || accion.includes('SUSPENDIDO')) return 'badge-red';
    return 'badge-blue';
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center gap-3">
        <Shield className="w-6 h-6 text-emerald-400" />
        <div>
          <h1 className="text-2xl font-bold text-white">Auditoría del Sistema</h1>
          <p className="text-slate-400 text-sm">Registro de todas las acciones administrativas</p>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-700 bg-slate-900/30">
                <th className="text-left px-5 py-3">Fecha</th>
                <th className="text-left px-4 py-3">Usuario</th>
                <th className="text-left px-4 py-3">Acción</th>
                <th className="text-left px-4 py-3">Tabla</th>
                <th className="text-left px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(6)].map((_, i) => <tr key={i}><td colSpan={5} className="px-5 py-4"><div className="h-4 bg-slate-700/50 rounded animate-pulse" /></td></tr>)
              ) : logs.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-12 text-slate-500">Sin registros de auditoría</td></tr>
              ) : logs.map(l => (
                <tr key={l.id} className="table-row">
                  <td className="px-5 py-3 text-slate-400 text-xs whitespace-nowrap">{formatDate(l.created_at)}</td>
                  <td className="px-4 py-3">
                    <div className="text-slate-200 text-xs">{l.usuario_nombre || 'Sistema'}</div>
                    <div className="text-slate-500 text-xs">{l.usuario_email || ''}</div>
                  </td>
                  <td className="px-4 py-3"><span className={accionColor(l.accion)}>{l.accion}</span></td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{l.tabla_afectada || '—'}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs font-mono">{l.ip_origen || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
