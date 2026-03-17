import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, ArrowLeftRight, CheckCircle, X, AlertTriangle } from 'lucide-react';
import api from '../../utils/api';
import { formatCOP } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';

const TIPOS = [
  { tipo: 'RECAUDO', label: 'Recaudo', icon: TrendingUp, color: 'bg-emerald-500 hover:bg-emerald-400', desc: 'Recibir dinero del cliente' },
  { tipo: 'RETIRO', label: 'Retiro', icon: TrendingDown, color: 'bg-red-500 hover:bg-red-400', desc: 'Entregar dinero al cliente' },
  { tipo: 'TRANSFERENCIA', label: 'Transferencia', icon: ArrowLeftRight, color: 'bg-blue-500 hover:bg-blue-400', desc: 'Enviar a otro comercio' },
];

function ConfirmModal({ datos, onConfirm, onCancel, loading }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
      <div className="card w-full max-w-sm p-6 animate-slide-up">
        <div className="text-center mb-5">
          <div className={`w-16 h-16 rounded-2xl mx-auto mb-3 flex items-center justify-center ${
            datos.tipo === 'RECAUDO' ? 'bg-emerald-500/20' : datos.tipo === 'RETIRO' ? 'bg-red-500/20' : 'bg-blue-500/20'
          }`}>
            {datos.tipo === 'RECAUDO' ? <TrendingUp className="w-8 h-8 text-emerald-400" /> :
             datos.tipo === 'RETIRO' ? <TrendingDown className="w-8 h-8 text-red-400" /> :
             <ArrowLeftRight className="w-8 h-8 text-blue-400" />}
          </div>
          <h3 className="text-lg font-bold text-white">Confirmar {datos.tipo}</h3>
        </div>

        <div className="bg-slate-900/60 rounded-xl p-4 space-y-2 mb-5 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">Tipo:</span>
            <span className="font-medium text-slate-200">{datos.tipo}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Valor:</span>
            <span className={`font-bold font-mono text-lg ${datos.tipo === 'RETIRO' ? 'text-red-400' : 'text-emerald-400'}`}>
              {formatCOP(datos.valor)}
            </span>
          </div>
          {datos.documentoCliente && (
            <div className="flex justify-between">
              <span className="text-slate-400">Documento:</span>
              <span className="font-mono text-slate-200">{datos.documentoCliente}</span>
            </div>
          )}
          {datos.nombreCliente && (
            <div className="flex justify-between">
              <span className="text-slate-400">Cliente:</span>
              <span className="text-slate-200">{datos.nombreCliente}</span>
            </div>
          )}
          {datos.concepto && (
            <div className="flex justify-between">
              <span className="text-slate-400">Concepto:</span>
              <span className="text-slate-200">{datos.concepto}</span>
            </div>
          )}
          {parseFloat(datos.valor) >= 1000000 && (
            <div className="flex items-center gap-2 text-yellow-400 text-xs mt-2 bg-yellow-500/10 rounded-lg p-2">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              Monto alto — quedará registrado como alerta
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button onClick={onCancel} disabled={loading} className="btn-secondary flex-1 flex items-center justify-center gap-2">
            <X className="w-4 h-4" /> Cancelar
          </button>
          <button onClick={onConfirm} disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
            {loading ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Procesando...</>
            ) : (
              <><CheckCircle className="w-4 h-4" /> Confirmar</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function SuccessModal({ tx, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
      <div className="card w-full max-w-sm p-6 animate-slide-up text-center">
        <div className="w-16 h-16 bg-emerald-500/20 border-2 border-emerald-500/30 rounded-full mx-auto mb-4 flex items-center justify-center">
          <CheckCircle className="w-8 h-8 text-emerald-400" />
        </div>
        <h3 className="text-xl font-bold text-white mb-1">¡Operación exitosa!</h3>
        <p className="text-slate-400 text-sm mb-4">{tx.tipo} completado</p>
        <div className="bg-slate-900/60 rounded-xl p-4 mb-5 text-left space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">Ref:</span>
            <span className="font-mono text-xs text-slate-300">{tx.id?.substring(0, 16)}...</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Valor:</span>
            <span className="font-bold font-mono text-emerald-400">{formatCOP(tx.valor)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Nuevo saldo:</span>
            <span className="font-bold font-mono text-white">{formatCOP(tx.saldo_nuevo)}</span>
          </div>
        </div>
        <button onClick={onClose} className="btn-primary w-full">Nueva operación</button>
      </div>
    </div>
  );
}

export default function ComercioOperaciones() {
  const { user, refreshUser } = useAuth();
  const [tipoSeleccionado, setTipoSeleccionado] = useState(null);
  const [form, setForm] = useState({ valor: '', documentoCliente: '', nombreCliente: '', concepto: '' });
  const [comercios, setComercios] = useState([]);
  const [comercioDestino, setComercioDestino] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState('');
  const saldo = parseFloat(user?.comercio_saldo || 0);

  useEffect(() => {
    if (tipoSeleccionado === 'TRANSFERENCIA') {
      api.get('/comercios?estado=ACTIVO&limit=100')
        .then(res => setComercios(res.data.data.filter(c => c.id !== user.comercio_id)))
        .catch(console.error);
    }
  }, [tipoSeleccionado]);

  const valor = parseFloat(form.valor) || 0;
  const saldoInsuficiente = tipoSeleccionado === 'RETIRO' && valor > saldo;
  const saldoInsuficienteTransferencia = tipoSeleccionado === 'TRANSFERENCIA' && valor > saldo;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!form.valor || valor <= 0) { setError('Ingrese un valor válido'); return; }
    if (saldoInsuficiente || saldoInsuficienteTransferencia) { setError('Saldo insuficiente'); return; }
    if (tipoSeleccionado === 'TRANSFERENCIA' && !comercioDestino) { setError('Seleccione el comercio destino'); return; }
    setConfirm(true);
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const payload = {
        tipo: tipoSeleccionado,
        valor: form.valor,
        documentoCliente: form.documentoCliente,
        nombreCliente: form.nombreCliente,
        concepto: form.concepto || tipoSeleccionado,
        ...(tipoSeleccionado === 'TRANSFERENCIA' && { comercioDestinoId: comercioDestino }),
      };
      const res = await api.post('/transacciones', payload);
      await refreshUser();
      setConfirm(false);
      setSuccess(res.data);
    } catch (err) {
      setConfirm(false);
      setError(err.response?.data?.error || 'Error procesando operación');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setSuccess(null);
    setForm({ valor: '', documentoCliente: '', nombreCliente: '', concepto: '' });
    setComercioDestino('');
    setError('');
    setTipoSeleccionado(null);
  };

  if (!tipoSeleccionado) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold text-white">Nueva Operación</h1>
          <p className="text-slate-400 text-sm mt-0.5">Saldo: <span className="font-mono text-emerald-400 font-semibold">{formatCOP(saldo)}</span></p>
        </div>

        <div className="grid gap-4">
          {TIPOS.map(({ tipo, label, icon: Icon, color, desc }) => (
            <button
              key={tipo}
              onClick={() => setTipoSeleccionado(tipo)}
              className={`${color} text-white rounded-2xl p-5 flex items-center gap-4 transition-all active:scale-98 shadow-lg text-left`}
            >
              <div className="w-14 h-14 bg-white/15 rounded-xl flex items-center justify-center flex-shrink-0">
                <Icon className="w-7 h-7" />
              </div>
              <div>
                <div className="text-xl font-bold">{label}</div>
                <div className="text-sm opacity-80 mt-0.5">{desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const tipoConfig = TIPOS.find(t => t.tipo === tipoSeleccionado);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center gap-3">
        <button onClick={() => { setTipoSeleccionado(null); setError(''); }}
          className="text-slate-400 hover:text-white transition-colors">
          ← Volver
        </button>
        <h1 className="text-xl font-bold text-white">{tipoConfig.label}</h1>
      </div>

      {/* Saldo banner */}
      <div className={`card p-4 border ${
        saldoInsuficiente || saldoInsuficienteTransferencia
          ? 'border-red-500/30 bg-red-500/5'
          : 'border-emerald-500/20 bg-emerald-500/5'
      }`}>
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">Saldo disponible</span>
          <span className={`font-bold font-mono text-lg ${
            saldoInsuficiente || saldoInsuficienteTransferencia ? 'text-red-400' : 'text-emerald-400'
          }`}>{formatCOP(saldo)}</span>
        </div>
        {(saldoInsuficiente || saldoInsuficienteTransferencia) && (
          <div className="flex items-center gap-2 text-red-400 text-xs mt-2">
            <AlertTriangle className="w-3.5 h-3.5" />
            Saldo insuficiente para esta operación
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Valor con botones rápidos */}
        <div>
          <label className="label">Valor *</label>
          <input
            type="number"
            className="input text-xl font-mono font-bold"
            placeholder="0"
            value={form.valor}
            onChange={e => setForm(p => ({ ...p, valor: e.target.value }))}
            min="1"
            required
          />
          {form.valor && <div className="text-sm text-slate-400 mt-1 font-mono">{formatCOP(form.valor)}</div>}
          <div className="flex gap-2 mt-2 flex-wrap">
            {[5000, 10000, 20000, 50000, 100000, 200000].map(v => (
              <button key={v} type="button"
                onClick={() => setForm(p => ({ ...p, valor: v.toString() }))}
                className="text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg px-3 py-1.5 transition-colors">
                {formatCOP(v)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Documento del cliente</label>
          <input type="text" className="input font-mono" placeholder="CC, TI, CE, NIT..."
            value={form.documentoCliente} onChange={e => setForm(p => ({ ...p, documentoCliente: e.target.value }))} />
        </div>

        <div>
          <label className="label">Nombre del cliente</label>
          <input type="text" className="input" placeholder="Nombre completo"
            value={form.nombreCliente} onChange={e => setForm(p => ({ ...p, nombreCliente: e.target.value }))} />
        </div>

        {tipoSeleccionado === 'TRANSFERENCIA' && (
          <div>
            <label className="label">Comercio destino *</label>
            <select className="input" value={comercioDestino} onChange={e => setComercioDestino(e.target.value)} required>
              <option value="">Seleccionar comercio destino</option>
              {comercios.map(c => (
                <option key={c.id} value={c.id}>{c.nombre} — {formatCOP(c.saldo)}</option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="label">Concepto</label>
          <input type="text" className="input" placeholder="Ej. Pago servicio de agua"
            value={form.concepto} onChange={e => setForm(p => ({ ...p, concepto: e.target.value }))} />
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-xl flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" /> {error}
          </div>
        )}

        <button type="submit"
          disabled={saldoInsuficiente || saldoInsuficienteTransferencia}
          className={`w-full py-4 rounded-xl text-white font-bold text-lg transition-all active:scale-98 disabled:opacity-40 disabled:cursor-not-allowed ${tipoConfig.color}`}>
          Continuar → Confirmar {tipoSeleccionado}
        </button>
      </form>

      {confirm && (
        <ConfirmModal
          datos={{ ...form, tipo: tipoSeleccionado }}
          onConfirm={handleConfirm}
          onCancel={() => setConfirm(false)}
          loading={loading}
        />
      )}

      {success && <SuccessModal tx={success} onClose={reset} />}
    </div>
  );
}
