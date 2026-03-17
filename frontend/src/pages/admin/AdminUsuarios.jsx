import { useEffect, useState } from 'react';
import { Plus, UserCheck, UserX } from 'lucide-react';
import api from '../../utils/api';
import { formatDate } from '../../utils/format';

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
      <div className="card w-full max-w-md p-6 animate-slide-up">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-xl">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function AdminUsuarios() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [comercios, setComercios] = useState([]);
  const [form, setForm] = useState({ email: '', password: '', nombre: '', rol: 'COMERCIO', comercio_id: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [uRes, cRes] = await Promise.all([api.get('/users'), api.get('/comercios?limit=100')]);
      setUsers(uRes.data);
      setComercios(cRes.data.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const toggle = async (id) => {
    try { await api.patch(`/users/${id}/toggle`); load(); }
    catch (err) { alert(err.response?.data?.error || 'Error'); }
  };

  const crear = async (e) => {
    e.preventDefault(); setError(''); setSaving(true);
    try {
      await api.post('/users', form);
      setModal(false);
      setForm({ email: '', password: '', nombre: '', rol: 'COMERCIO', comercio_id: '' });
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Error creando usuario');
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Usuarios</h1>
          <p className="text-slate-400 text-sm">{users.length} usuarios en el sistema</p>
        </div>
        <button onClick={() => setModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> Nuevo usuario
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-700 bg-slate-900/30">
                <th className="text-left px-5 py-3">Usuario</th>
                <th className="text-left px-4 py-3">Rol</th>
                <th className="text-left px-4 py-3">Comercio</th>
                <th className="text-left px-4 py-3">Último Login</th>
                <th className="text-left px-4 py-3">Estado</th>
                <th className="text-center px-4 py-3">Acc.</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(4)].map((_, i) => <tr key={i}><td colSpan={6} className="px-5 py-4"><div className="h-4 bg-slate-700/50 rounded animate-pulse" /></td></tr>)
              ) : users.map(u => (
                <tr key={u.id} className="table-row">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-200">{u.nombre}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={u.rol === 'ADMIN' ? 'badge-blue' : 'badge-green'}>{u.rol}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-sm">{u.comercio_nombre || '—'}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{u.ultimo_login ? formatDate(u.ultimo_login) : 'Nunca'}</td>
                  <td className="px-4 py-3">
                    <span className={u.activo ? 'badge-green' : 'badge-red'}>{u.activo ? 'Activo' : 'Inactivo'}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => toggle(u.id)} title={u.activo ? 'Desactivar' : 'Activar'}
                      className={`p-1.5 rounded-lg transition-colors ${u.activo ? 'hover:bg-red-500/20 text-slate-400 hover:text-red-400' : 'hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400'}`}>
                      {u.activo ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <Modal title="Crear Usuario" onClose={() => setModal(false)}>
          <form onSubmit={crear} className="space-y-4">
            <div>
              <label className="label">Nombre completo</label>
              <input type="text" className="input" value={form.nombre} onChange={e => setForm(p => ({ ...p, nombre: e.target.value }))} required />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required />
            </div>
            <div>
              <label className="label">Contraseña (mín. 8 caracteres)</label>
              <input type="password" className="input" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} required minLength={8} />
            </div>
            <div>
              <label className="label">Rol</label>
              <select className="input" value={form.rol} onChange={e => setForm(p => ({ ...p, rol: e.target.value }))}>
                <option value="COMERCIO">COMERCIO</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>
            {form.rol === 'COMERCIO' && (
              <div>
                <label className="label">Comercio asignado</label>
                <select className="input" value={form.comercio_id} onChange={e => setForm(p => ({ ...p, comercio_id: e.target.value }))}>
                  <option value="">Seleccionar comercio</option>
                  {comercios.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
            )}
            {error && <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-xl">{error}</div>}
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setModal(false)} className="btn-secondary flex-1">Cancelar</button>
              <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Creando...' : 'Crear usuario'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
