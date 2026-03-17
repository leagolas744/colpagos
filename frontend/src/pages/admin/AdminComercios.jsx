import { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Ban, CheckCircle, DollarSign, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import api from '../../utils/api';
import { formatCOP, formatDate, estadoColor } from '../../utils/format';

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
      <div className="card w-full max-w-lg p-6 animate-slide-up max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-xl leading-none">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ComercioForm({ inicial, onSave, onClose }) {
  const [form, setForm] = useState(inicial || {
    nombre: '', direccion: '', responsable: '', email: '', telefono: '', nit: '',
    limite_diario: 10000000, userEmail: '', userPassword: '', userName: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isEdit = !!inicial?.id;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      if (isEdit) {
        await api.put(`/comercios/${inicial.id}`, form);
      } else {
        await api.post('/comercios', form);
      }
      onSave();
    } catch (err) {
      setError(err.response?.data?.error || 'Error guardando comercio');
    } finally {
      setLoading(false);
    }
  };

  const F = ({ label, name, type = 'text', placeholder }) => (
    <div>
      <label className="label">{label}</label>
      <input type={type} className="input" placeholder={placeholder} value={form[name] || ''}
        onChange={e => setForm(p => ({ ...p, [name]: e.target.value }))} />
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2"><F label="Nombre del comercio *" name="nombre" placeholder="Ej. Droguería El Sol" /></div>
        <F label="NIT" name="nit" placeholder="900123456-1" />
        <F label="Teléfono" name="telefono" placeholder="3001234567" />
        <div className="col-span-2"><F label="Responsable *" name="responsable" placeholder="Nombre completo" /></div>
        <div className="col-span-2"><F label="Email" name="email" type="email" placeholder="comercio@email.com" /></div>
        <div className="col-span-2"><F label="Dirección" name="direccion" placeholder="Cra 15 #32-45, Ciudad" /></div>
        <div className="col-span-2">
          <label className="label">Límite diario</label>
          <input type="number" className="input" value={form.limite_diario || 10000000}
            onChange={e => setForm(p => ({ ...p, limite_diario: e.target.value }))} min="0" />
        </div>
      </div>

      {!isEdit && (
        <div className="border-t border-slate-700 pt-4 space-y-3">
          <p className="text-sm font-medium text-slate-300">Crear usuario para este comercio (opcional)</p>
          <F label="Email del operador" name="userEmail" type="email" placeholder="operador@comercio.co" />
          <F label="Nombre del operador" name="userName" placeholder="Nombre del operador" />
          <F label="Contraseña (mín. 8 chars)" name="userPassword" type="password" placeholder="••••••••" />
        </div>
      )}

      {error && <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-xl">{error}</div>}
      <div className="flex gap-3 pt-2">
        <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
        <button type="submit" disabled={loading} className="btn-primary flex-1">
          {loading ? 'Guardando...' : isEdit ? 'Actualizar' : 'Crear comercio'}
        </button>
      </div>
    </form>
  );
}

function AjusteSaldoModal({ comercio, onClose, onSave }) {
  const [form, setForm] = useState({ valor: '', concepto: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await api.post(`/comercios/${comercio.id}/ajustar-saldo`, form);
      onSave();
    } catch (err) {
      setError(err.response?.data?.error || 'Error en ajuste');
    } finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-slate-900/50 rounded-xl p-3 text-sm">
        <span className="text-slate-400">Saldo actual: </span>
        <span className="font-bold text-emerald-400 font-mono">{formatCOP(comercio.saldo)}</span>
      </div>
      <div>
        <label className="label">Valor del ajuste (positivo suma, negativo resta)</label>
        <input type="number" className="input" placeholder="Ej: 50000 o -10000"
          value={form.valor} onChange={e => setForm(p => ({ ...p, valor: e.target.value }))} required />
      </div>
      <div>
        <label className="label">Concepto *</label>
        <input type="text" className="input" placeholder="Motivo del ajuste"
          value={form.concepto} onChange={e => setForm(p => ({ ...p, concepto: e.target.value }))} required />
      </div>
      {error && <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-xl">{error}</div>}
      <div className="flex gap-3">
        <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
        <button type="submit" disabled={loading} className="btn-primary flex-1">Aplicar ajuste</button>
      </div>
    </form>
  );
}

export default function AdminComercios() {
  const [comercios, setComercaios] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [modalCreate, setModalCreate] = useState(false);
  const [modalEdit, setModalEdit] = useState(null);
  const [modalSaldo, setModalSaldo] = useState(null);
  const LIMIT = 15;

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: LIMIT });
      if (search) params.set('search', search);
      if (filtroEstado) params.set('estado', filtroEstado);
      const res = await api.get(`/comercios?${params}`);
      setComercaios(res.data.data);
      setTotal(res.data.total);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [page, filtroEstado]);
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); load(); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const cambiarEstado = async (id, estado, motivo) => {
    if (!confirm(`¿${estado} este comercio?`)) return;
    try {
      await api.patch(`/comercios/${id}/estado`, { estado, motivo });
      load();
    } catch (err) { alert(err.response?.data?.error || 'Error'); }
  };

  const pages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Comercios</h1>
          <p className="text-slate-400 text-sm">{total} comercios registrados</p>
        </div>
        <button onClick={() => setModalCreate(true)} className="btn-primary flex items-center gap-2 w-full sm:w-auto justify-center">
          <Plus className="w-4 h-4" /> Nuevo comercio
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" className="input pl-9" placeholder="Buscar por nombre, NIT o responsable..."
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input sm:w-40" value={filtroEstado} onChange={e => { setFiltroEstado(e.target.value); setPage(1); }}>
          <option value="">Todos los estados</option>
          <option value="ACTIVO">Activo</option>
          <option value="SUSPENDIDO">Suspendido</option>
          <option value="BLOQUEADO">Bloqueado</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-700 bg-slate-900/30">
                <th className="text-left px-5 py-3">Comercio</th>
                <th className="text-left px-4 py-3">Responsable</th>
                <th className="text-left px-4 py-3">Estado</th>
                <th className="text-right px-4 py-3">Saldo</th>
                <th className="text-right px-4 py-3">Recaudo hoy</th>
                <th className="text-center px-4 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-slate-700/30">
                    <td colSpan={6} className="px-5 py-4">
                      <div className="h-4 bg-slate-700/50 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : comercios.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-slate-500">Sin comercios encontrados</td></tr>
              ) : comercios.map(c => (
                <tr key={c.id} className="table-row">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-200">{c.nombre}</div>
                    <div className="text-xs text-slate-500">{c.nit || 'Sin NIT'} · {c.telefono || '-'}</div>
                    {c.alerta_actividad && (
                      <span className="inline-flex items-center gap-1 text-xs text-yellow-400 mt-0.5">
                        <AlertTriangle className="w-3 h-3" /> Alerta activa
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{c.responsable}</td>
                  <td className="px-4 py-3"><span className={estadoColor(c.estado)}>{c.estado}</span></td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-400">{formatCOP(c.saldo)}</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-300">{formatCOP(c.recaudo_hoy)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={() => setModalEdit(c)} title="Editar" className="p-1.5 hover:bg-slate-600 rounded-lg text-slate-400 hover:text-white transition-colors">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setModalSaldo(c)} title="Ajustar saldo" className="p-1.5 hover:bg-emerald-500/20 rounded-lg text-slate-400 hover:text-emerald-400 transition-colors">
                        <DollarSign className="w-3.5 h-3.5" />
                      </button>
                      {c.estado === 'ACTIVO' ? (
                        <button onClick={() => cambiarEstado(c.id, 'SUSPENDIDO', 'Suspendido por admin')} title="Suspender"
                          className="p-1.5 hover:bg-yellow-500/20 rounded-lg text-slate-400 hover:text-yellow-400 transition-colors">
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button onClick={() => cambiarEstado(c.id, 'ACTIVO', '')} title="Activar"
                          className="p-1.5 hover:bg-emerald-500/20 rounded-lg text-slate-400 hover:text-emerald-400 transition-colors">
                          <CheckCircle className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-slate-700">
            <span className="text-xs text-slate-500">Página {page} de {pages}</span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary py-1.5 px-3 text-xs">
                <ChevronLeft className="w-3 h-3" />
              </button>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="btn-secondary py-1.5 px-3 text-xs">
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {modalCreate && (
        <Modal title="Nuevo Comercio" onClose={() => setModalCreate(false)}>
          <ComercioForm onClose={() => setModalCreate(false)} onSave={() => { setModalCreate(false); load(); }} />
        </Modal>
      )}
      {modalEdit && (
        <Modal title="Editar Comercio" onClose={() => setModalEdit(null)}>
          <ComercioForm inicial={modalEdit} onClose={() => setModalEdit(null)} onSave={() => { setModalEdit(null); load(); }} />
        </Modal>
      )}
      {modalSaldo && (
        <Modal title={`Ajustar saldo — ${modalSaldo.nombre}`} onClose={() => setModalSaldo(null)}>
          <AjusteSaldoModal comercio={modalSaldo} onClose={() => setModalSaldo(null)} onSave={() => { setModalSaldo(null); load(); }} />
        </Modal>
      )}
    </div>
  );
}
