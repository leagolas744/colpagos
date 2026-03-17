const { query } = require('../config/db');
const logger = require('../utils/logger');
const XLSX = require('xlsx');

const getDashboardAdmin = async (req, res) => {
  try {
    const [resumen, porTipo, alertas, topComercios, concentradora] = await Promise.all([
      // Today summary
      query(`
        SELECT 
          COALESCE(SUM(CASE WHEN tipo='RECAUDO' AND estado='COMPLETADA' THEN valor END), 0) as total_recaudado,
          COALESCE(SUM(CASE WHEN tipo='RETIRO' AND estado='COMPLETADA' THEN valor END), 0) as total_retirado,
          COALESCE(SUM(CASE WHEN tipo='TRANSFERENCIA' AND estado='COMPLETADA' THEN valor END), 0) as total_transferido,
          COUNT(CASE WHEN estado='COMPLETADA' THEN 1 END) as total_transacciones,
          COUNT(CASE WHEN es_alerta=true THEN 1 END) as total_alertas,
          COALESCE(SUM(CASE WHEN estado='COMPLETADA' THEN valor * 0.005 END), 0) as comisiones_generadas
        FROM transacciones
        WHERE DATE(created_at) = CURRENT_DATE
      `),
      // By type this week
      query(`
        SELECT tipo, COUNT(*) as cantidad, COALESCE(SUM(valor),0) as total
        FROM transacciones
        WHERE created_at >= NOW() - INTERVAL '7 days' AND estado='COMPLETADA'
        GROUP BY tipo
      `),
      // Recent alerts
      query(`
        SELECT t.*, c.nombre as comercio_nombre
        FROM transacciones t
        JOIN comercios c ON t.comercio_id = c.id
        WHERE t.es_alerta = true
        ORDER BY t.created_at DESC
        LIMIT 10
      `),
      // Top commerces by volume today
      query(`
        SELECT c.nombre, c.saldo,
               COALESCE(SUM(CASE WHEN t.tipo='RECAUDO' AND DATE(t.created_at)=CURRENT_DATE THEN t.valor END),0) as recaudo_hoy,
               COUNT(CASE WHEN DATE(t.created_at)=CURRENT_DATE THEN 1 END) as tx_hoy
        FROM comercios c
        LEFT JOIN transacciones t ON c.id = t.comercio_id AND t.estado='COMPLETADA'
        GROUP BY c.id, c.nombre, c.saldo
        ORDER BY recaudo_hoy DESC
        LIMIT 5
      `),
      // Cuenta concentradora today
      query(`SELECT * FROM cuenta_concentradora WHERE fecha = CURRENT_DATE`)
    ]);

    // Last 7 days trend
    const tendencia = await query(`
      SELECT 
        DATE(created_at) as fecha,
        COALESCE(SUM(CASE WHEN tipo='RECAUDO' AND estado='COMPLETADA' THEN valor END),0) as recaudado,
        COALESCE(SUM(CASE WHEN tipo='RETIRO' AND estado='COMPLETADA' THEN valor END),0) as retirado,
        COUNT(CASE WHEN estado='COMPLETADA' THEN 1 END) as transacciones
      FROM transacciones
      WHERE created_at >= NOW() - INTERVAL '7 days'
      GROUP BY DATE(created_at)
      ORDER BY fecha ASC
    `);

    // Comercios stats
    const comerciosStats = await query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN estado='ACTIVO' THEN 1 END) as activos,
        COUNT(CASE WHEN estado='SUSPENDIDO' THEN 1 END) as suspendidos,
        COUNT(CASE WHEN estado='BLOQUEADO' THEN 1 END) as bloqueados,
        COALESCE(SUM(saldo),0) as saldo_total_sistema
      FROM comercios
    `);

    res.json({
      hoy: resumen.rows[0],
      porTipo: porTipo.rows,
      alertas: alertas.rows,
      topComercios: topComercios.rows,
      tendencia: tendencia.rows,
      comercios: comerciosStats.rows[0],
      concentradora: concentradora.rows[0]
    });
  } catch (err) {
    logger.error('Dashboard admin error:', err);
    res.status(500).json({ error: 'Error obteniendo dashboard' });
  }
};

const getDashboardComercio = async (req, res) => {
  try {
    const comercioId = req.user.comercio_id;

    const [comercio, resumenHoy, resumenMes, recientes] = await Promise.all([
      query('SELECT * FROM comercios WHERE id = $1', [comercioId]),
      query(`
        SELECT 
          COALESCE(SUM(CASE WHEN tipo='RECAUDO' AND estado='COMPLETADA' THEN valor END),0) as recaudado,
          COALESCE(SUM(CASE WHEN tipo='RETIRO' AND estado='COMPLETADA' THEN valor END),0) as retirado,
          COALESCE(SUM(CASE WHEN tipo='TRANSFERENCIA' AND estado='COMPLETADA' THEN valor END),0) as transferido,
          COUNT(CASE WHEN estado='COMPLETADA' THEN 1 END) as transacciones
        FROM transacciones
        WHERE comercio_id = $1 AND DATE(created_at) = CURRENT_DATE
      `, [comercioId]),
      query(`
        SELECT 
          COALESCE(SUM(CASE WHEN tipo='RECAUDO' AND estado='COMPLETADA' THEN valor END),0) as recaudado,
          COALESCE(SUM(CASE WHEN tipo='RETIRO' AND estado='COMPLETADA' THEN valor END),0) as retirado,
          COUNT(CASE WHEN estado='COMPLETADA' THEN 1 END) as transacciones
        FROM transacciones
        WHERE comercio_id = $1 AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)
      `, [comercioId]),
      query(`
        SELECT t.*, u.nombre as usuario_nombre
        FROM transacciones t
        JOIN users u ON t.usuario_id = u.id
        WHERE t.comercio_id = $1
        ORDER BY t.created_at DESC LIMIT 10
      `, [comercioId])
    ]);

    res.json({
      comercio: comercio.rows[0],
      hoy: resumenHoy.rows[0],
      mes: resumenMes.rows[0],
      recientes: recientes.rows
    });
  } catch (err) {
    logger.error('Dashboard comercio error:', err);
    res.status(500).json({ error: 'Error obteniendo dashboard' });
  }
};

const exportarExcel = async (req, res) => {
  try {
    const { desde, hasta, comercioId, tipo } = req.query;
    const params = [];
    let whereClause = 'WHERE 1=1';
    let paramIdx = 1;

    const filtroComercio = req.user.rol === 'COMERCIO' ? req.user.comercio_id : comercioId;
    if (filtroComercio) {
      whereClause += ` AND t.comercio_id = $${paramIdx++}`;
      params.push(filtroComercio);
    }
    if (tipo) { whereClause += ` AND t.tipo = $${paramIdx++}`; params.push(tipo); }
    if (desde) { whereClause += ` AND t.created_at >= $${paramIdx++}`; params.push(desde); }
    if (hasta) { whereClause += ` AND t.created_at <= $${paramIdx++}`; params.push(hasta + ' 23:59:59'); }

    const result = await query(
      `SELECT t.id, t.created_at as fecha, c.nombre as comercio, t.tipo, t.estado,
              t.documento_cliente, t.nombre_cliente, t.valor, t.concepto, u.nombre as operador
       FROM transacciones t
       JOIN comercios c ON t.comercio_id = c.id
       JOIN users u ON t.usuario_id = u.id
       ${whereClause}
       ORDER BY t.created_at DESC
       LIMIT 10000`,
      params
    );

    const data = result.rows.map(r => ({
      'ID': r.id,
      'Fecha': new Date(r.fecha).toLocaleString('es-CO'),
      'Comercio': r.comercio,
      'Tipo': r.tipo,
      'Estado': r.estado,
      'Documento Cliente': r.documento_cliente || '',
      'Nombre Cliente': r.nombre_cliente || '',
      'Valor': parseFloat(r.valor),
      'Concepto': r.concepto || '',
      'Operador': r.operador
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);

    // Column widths
    ws['!cols'] = [
      { wch: 38 }, { wch: 22 }, { wch: 25 }, { wch: 15 }, { wch: 12 },
      { wch: 20 }, { wch: 25 }, { wch: 15 }, { wch: 30 }, { wch: 25 }
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Transacciones');
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', `attachment; filename="colpagos_reporte_${new Date().toISOString().split('T')[0]}.xlsx"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (err) {
    logger.error('Export Excel error:', err);
    res.status(500).json({ error: 'Error exportando reporte' });
  }
};

const getAuditoria = async (req, res) => {
  try {
    const { page = 1, limit = 50, usuarioId, accion } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    let whereClause = 'WHERE 1=1';
    let paramIdx = 1;

    if (usuarioId) { whereClause += ` AND a.usuario_id = $${paramIdx++}`; params.push(usuarioId); }
    if (accion) { whereClause += ` AND a.accion ILIKE $${paramIdx++}`; params.push(`%${accion}%`); }

    const result = await query(
      `SELECT a.*, u.nombre as usuario_nombre, u.email as usuario_email
       FROM auditoria a
       LEFT JOIN users u ON a.usuario_id = u.id
       ${whereClause}
       ORDER BY a.created_at DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, offset]
    );

    res.json(result.rows);
  } catch (err) {
    logger.error('Auditoria error:', err);
    res.status(500).json({ error: 'Error obteniendo auditoría' });
  }
};

module.exports = { getDashboardAdmin, getDashboardComercio, exportarExcel, getAuditoria };
