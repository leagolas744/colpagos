export const formatCOP = (value) => {
  const num = parseFloat(value) || 0;
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleString('es-CO', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
};

export const formatDateOnly = (dateStr) => {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('es-CO', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
};

export const tipoColor = (tipo) => {
  const map = {
    RECAUDO: 'badge-green',
    RETIRO: 'badge-red',
    TRANSFERENCIA: 'badge-blue',
    AJUSTE: 'badge-yellow',
    REVERSO: 'badge-yellow',
  };
  return map[tipo] || 'badge-blue';
};

export const estadoColor = (estado) => {
  const map = {
    COMPLETADA: 'badge-green',
    PENDIENTE: 'badge-yellow',
    FALLIDA: 'badge-red',
    REVERTIDA: 'badge-yellow',
    ACTIVO: 'badge-green',
    SUSPENDIDO: 'badge-yellow',
    BLOQUEADO: 'badge-red',
  };
  return map[estado] || 'badge-blue';
};
