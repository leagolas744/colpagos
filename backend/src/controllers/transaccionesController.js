const { v4: uuidv4 } = require('uuid');
const { query, getClient } = require('../config/db');
const logger = require('../utils/logger');

const ALERT_THRESHOLD = parseFloat(process.env.ALERT_THRESHOLD || 1000000);
const COMISION_PORCENTAJE = 0.005; // 0.5%

// Execute a transaction with full ledger and saldo update
async function ejecutarTransaccion(client, {
  comercioId, usuarioId, tipo, valor, concepto,
  documentoCliente, nombreCliente, referenciaExterna,
  comercioDestinoId, ipOrigen
}) {
  // Lock comercio row for update
  const comercio = await client.query(
    'SELECT * FROM comercios WHERE id = $1 FOR UPDATE',
    [comercioId]
  );

  if (!comercio.rows[0]) throw new Error('Comercio no encontrado');
  if (comercio.rows[0].estado !== 'ACTIVO') {
    throw new Error(`Comercio ${comercio.rows[0].estado.toLowerCase()}. No puede operar.`);
  }

  const saldoActual = parseFloat(comercio.rows[0].saldo);
  const valorTx = parseFloat(valor);
  let nuevoSaldo = saldoActual;
  let comercioDestinoSaldo = null;

  // Validate and calculate new saldo
  if (tipo === 'RETIRO') {
    if (saldoActual < valorTx) {
      throw new Error(`Saldo insuficiente. Disponible: $${saldoActual.toLocaleString('es-CO')}`);
    }
    nuevoSaldo = saldoActual - valorTx;
  } else if (tipo === 'RECAUDO') {
    nuevoSaldo = saldoActual + valorTx;
  } else if (tipo === 'TRANSFERENCIA') {
    if (!comercioDestinoId) throw new Error('Comercio destino requerido para transferencias');
    if (saldoActual < valorTx) {
      throw new Error(`Saldo insuficiente para transferencia. Disponible: $${saldoActual.toLocaleString('es-CO')}`);
    }
    nuevoSaldo = saldoActual - valorTx;

    const destino = await client.query(
      'SELECT * FROM comercios WHERE id = $1 FOR UPDATE',
      [comercioDestinoId]
    );
    if (!destino.rows[0]) throw new Error('Comercio destino no encontrado');
    if (destino.rows[0].estado !== 'ACTIVO') throw new Error('Comercio destino suspendido');
    comercioDestinoSaldo = parseFloat(destino.rows[0].saldo);
  }

  const esAlerta = valorTx >= ALERT_THRESHOLD;

  // Insert transaction
  const txResult = await client.query(
    `INSERT INTO transacciones 
     (comercio_id, usuario_id, tipo, estado, documento_cliente, nombre_cliente, valor, concepto, 
      referencia_externa, comercio_destino_id, ip_origen, es_alerta)
     VALUES ($1,$2,$3,'COMPLETADA',$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [comercioId, usuarioId, tipo, documentoCliente, nombreCliente, valorTx, concepto,
     referenciaExterna, comercioDestinoId || null, ipOrigen, esAlerta]
  );
  const tx = txResult.rows[0];

  // Update saldo origen
  await client.query('UPDATE comercios SET saldo = $1 WHERE id = $2', [nuevoSaldo, comercioId]);

  // Ledger entry origen
  const tipoLedgerOrigen = (tipo === 'RECAUDO') ? 'CREDITO' : 'DEBITO';
  await client.query(
    `INSERT INTO ledger (transaccion_id, comercio_id, tipo_movimiento, valor, saldo_anterior, saldo_posterior, descripcion)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [tx.id, comercioId, tipoLedgerOrigen, valorTx, saldoActual, nuevoSaldo, concepto]
  );

  // For transfers: update destino saldo + ledger
  if (tipo === 'TRANSFERENCIA' && comercioDestinoId) {
    const nuevoSaldoDestino = comercioDestinoSaldo + valorTx;
    await client.query('UPDATE comercios SET saldo = $1 WHERE id = $2', [nuevoSaldoDestino, comercioDestinoId]);
    await client.query(
      `INSERT INTO ledger (transaccion_id, comercio_id, tipo_movimiento, valor, saldo_anterior, saldo_posterior, descripcion)
       VALUES ($1,$2,'CREDITO',$3,$4,$5,$6)`,
      [tx.id, comercioDestinoId, valorTx, comercioDestinoSaldo, nuevoSaldoDestino, `Transferencia recibida de ${comercio.rows[0].nombre}`]
    );
  }

  // Update cuenta concentradora
  await client.query(
    `INSERT INTO cuenta_concentradora (fecha, total_recaudado, total_retirado, total_transferido, total_transacciones, saldo_total)
     VALUES (CURRENT_DATE, 0, 0, 0, 0, 0)
     ON CONFLICT (fecha) DO NOTHING`
  );

  if (tipo === 'RECAUDO') {
    await client.query(
      `UPDATE cuenta_concentradora SET total_recaudado = total_recaudado + $1, total_transacciones = total_transacciones + 1 WHERE fecha = CURRENT_DATE`,
      [valorTx]
    );
  } else if (tipo === 'RETIRO') {
    await client.query(
      `UPDATE cuenta_concentradora SET total_retirado = total_retirado + $1, total_transacciones = total_transacciones + 1 WHERE fecha = CURRENT_DATE`,
      [valorTx]
    );
  } else if (tipo === 'TRANSFERENCIA') {
    await client.query(
      `UPDATE cuenta_concentradora SET total_transferido = total_transferido + $1, total_transacciones = total_transacciones + 1 WHERE fecha = CURRENT_DATE`,
      [valorTx]
    );
  }

  // Alert: block if high-value + multiple transactions
  if (esAlerta) {
    const countAlerts = await client.query(
      `SELECT COUNT(*) FROM transacciones WHERE comercio_id = $1 AND es_alerta = true AND created_at >= NOW() - INTERVAL '1 hour'`,
      [comercioId]
    );
    if (parseInt(countAlerts.rows[0].count) >= 5) {
      await client.query(
        `UPDATE comercios SET estado='BLOQUEADO', alerta_actividad=true, motivo_bloqueo='Bloqueo automático por actividad sospechosa (5+ transacciones de alto valor en 1 hora)'
         WHERE id=$1`,
        [comercioId]
      );
    } else {
      await client.query(
        `UPDATE comercios SET alerta_actividad=true WHERE id=$1`,
        [comercioId]
      );
    }
  }

  return { ...tx, saldo_anterior: saldoActual, saldo_nuevo: nuevoSaldo };
}

const crear = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    const { tipo, valor, documentoCliente, nombreCliente, concepto, referenciaExterna, comercioDestinoId } = req.body;

    if (!tipo || !valor) {
      return res.status(400).json({ error: 'Tipo y valor son requeridos' });
    }

    if (!['RECAUDO', 'RETIRO', 'TRANSFERENCIA'].includes(tipo)) {
      return res.status(400).json({ error: 'Tipo inválido' });
    }

    if (parseFloat(valor) <= 0) {
      return res.status(400).json({ error: 'El valor debe ser mayor a 0' });
    }

    const comercioId = req.user.comercio_id;
    if (!comercioId) {
      return res.status(400).json({ error: 'Usuario no asociado a un comercio' });
    }

    const result = await ejecutarTransaccion(client, {
      comercioId,
      usuarioId: req.user.id,
      tipo,
      valor: parseFloat(valor),
      concepto: concepto || tipo,
      documentoCliente,
      nombreCliente,
      referenciaExterna,
      comercioDestinoId,
      ipOrigen: req.ip
    });

    await client.query(
      `INSERT INTO auditoria (usuario_id, accion, tabla_afectada, registro_id, datos_nuevos, ip_origen)
       VALUES ($1, 'CREAR_TRANSACCION', 'transacciones', $2, $3, $4)`,
      [req.user.id, result.id, JSON.stringify({ tipo, valor, concepto }), req.ip]
    );

    await client.query('COMMIT');
    res.status(201).json(result);
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('Create transaction error:', err);
    if (err.message.includes('insuficiente') || err.message.includes('suspendido') || err.message.includes('bloqueado')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Error procesando transacción' });
  } finally {
    client.release();
  }
};

// Admin can create transactions for any commerce
const crearAdmin = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    const { tipo, valor, comercioId, documentoCliente, nombreCliente, concepto, referenciaExterna, comercioDestinoId } = req.body;

    if (!tipo || !valor || !comercioId) {
      return res.status(400).json({ error: 'Tipo, valor y comercioId son requeridos' });
    }

    const result = await ejecutarTransaccion(client, {
      comercioId,
      usuarioId: req.user.id,
      tipo,
      valor: parseFloat(valor),
      concepto: concepto || tipo,
      documentoCliente,
      nombreCliente,
      referenciaExterna,
      comercioDestinoId,
      ipOrigen: req.ip
    });

    await client.query('COMMIT');
    res.status(201).json(result);
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('Admin create transaction error:', err);
    if (err.message.includes('insuficiente') || err.message.includes('suspendido') || err.message.includes('bloqueado')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Error procesando transacción' });
  } finally {
    client.release();
  }
};

const reversar = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const { id } = req.params;
    const { motivo } = req.body;

    const txResult = await client.query(
      'SELECT * FROM transacciones WHERE id = $1 FOR UPDATE',
      [id]
    );
    const tx = txResult.rows[0];

    if (!tx) return res.status(404).json({ error: 'Transacción no encontrada' });
    if (tx.estado === 'REVERTIDA') return res.status(400).json({ error: 'Transacción ya fue revertida' });
    if (!['RECAUDO', 'RETIRO'].includes(tx.tipo)) {
      return res.status(400).json({ error: 'Solo se pueden reversar RECAUDOS y RETIROS' });
    }

    // Calculate reverse tipo
    const tipoReverso = tx.tipo === 'RECAUDO' ? 'RETIRO' : 'RECAUDO';

    const reverso = await ejecutarTransaccion(client, {
      comercioId: tx.comercio_id,
      usuarioId: req.user.id,
      tipo: 'REVERSO',
      valor: tx.valor,
      concepto: `Reverso de ${tx.tipo} - ${motivo || 'Solicitado por admin'}`,
      documentoCliente: tx.documento_cliente,
      ipOrigen: req.ip
    });

    // Mark original as revertida
    await client.query(
      `UPDATE transacciones SET estado='REVERTIDA', revertida_por=$1 WHERE id=$2`,
      [reverso.id, id]
    );

    // Manually adjust saldo for reverso (ejecutarTransaccion uses 'REVERSO' type which doesn't change saldo)
    const comercio = await client.query('SELECT saldo FROM comercios WHERE id = $1 FOR UPDATE', [tx.comercio_id]);
    const saldoActual = parseFloat(comercio.rows[0].saldo);
    let nuevoSaldo;
    if (tx.tipo === 'RECAUDO') {
      nuevoSaldo = saldoActual - tx.valor;
    } else {
      nuevoSaldo = saldoActual + tx.valor;
    }
    await client.query('UPDATE comercios SET saldo = $1 WHERE id = $2', [nuevoSaldo, tx.comercio_id]);

    await client.query('COMMIT');
    res.json({ message: 'Transacción revertida', reverso_id: reverso.id });
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('Reversar error:', err);
    res.status(500).json({ error: 'Error revirtiendo transacción' });
  } finally {
    client.release();
  }
};

const getAll = async (req, res) => {
  try {
    const { comercioId, tipo, estado, desde, hasta, documento, page = 1, limit = 50, alertas } = req.query;
    const params = [];
    let paramIdx = 1;
    let whereClause = 'WHERE 1=1';

    // COMERCIO role can only see their own transactions
    const filtroComercio = req.user.rol === 'COMERCIO' ? req.user.comercio_id : comercioId;

    if (filtroComercio) {
      whereClause += ` AND t.comercio_id = $${paramIdx++}`;
      params.push(filtroComercio);
    }
    if (tipo) {
      whereClause += ` AND t.tipo = $${paramIdx++}`;
      params.push(tipo);
    }
    if (estado) {
      whereClause += ` AND t.estado = $${paramIdx++}`;
      params.push(estado);
    }
    if (desde) {
      whereClause += ` AND t.created_at >= $${paramIdx++}`;
      params.push(desde);
    }
    if (hasta) {
      whereClause += ` AND t.created_at <= $${paramIdx++}`;
      params.push(hasta + ' 23:59:59');
    }
    if (documento) {
      whereClause += ` AND t.documento_cliente ILIKE $${paramIdx++}`;
      params.push(`%${documento}%`);
    }
    if (alertas === 'true') {
      whereClause += ` AND t.es_alerta = true`;
    }

    const countResult = await query(
      `SELECT COUNT(*) FROM transacciones t ${whereClause}`,
      params
    );

    const offset = (page - 1) * limit;
    const result = await query(
      `SELECT t.*, 
              c.nombre as comercio_nombre,
              u.nombre as usuario_nombre,
              cd.nombre as comercio_destino_nombre
       FROM transacciones t
       JOIN comercios c ON t.comercio_id = c.id
       JOIN users u ON t.usuario_id = u.id
       LEFT JOIN comercios cd ON t.comercio_destino_id = cd.id
       ${whereClause}
       ORDER BY t.created_at DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, offset]
    );

    res.json({
      data: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (err) {
    logger.error('Get transactions error:', err);
    res.status(500).json({ error: 'Error obteniendo transacciones' });
  }
};

const getById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT t.*, c.nombre as comercio_nombre, u.nombre as usuario_nombre,
              cd.nombre as comercio_destino_nombre,
              l.tipo_movimiento, l.saldo_anterior, l.saldo_posterior
       FROM transacciones t
       JOIN comercios c ON t.comercio_id = c.id
       JOIN users u ON t.usuario_id = u.id
       LEFT JOIN comercios cd ON t.comercio_destino_id = cd.id
       LEFT JOIN ledger l ON t.id = l.transaccion_id AND l.comercio_id = t.comercio_id
       WHERE t.id = $1`,
      [id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Transacción no encontrada' });
    
    if (req.user.rol === 'COMERCIO' && result.rows[0].comercio_id !== req.user.comercio_id) {
      return res.status(403).json({ error: 'Sin acceso' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    logger.error('Get transaction error:', err);
    res.status(500).json({ error: 'Error obteniendo transacción' });
  }
};

const getLedger = async (req, res) => {
  try {
    const { comercioId } = req.params;
    const { desde, hasta, page = 1, limit = 50 } = req.query;

    if (req.user.rol === 'COMERCIO' && req.user.comercio_id !== comercioId) {
      return res.status(403).json({ error: 'Sin acceso' });
    }

    const params = [comercioId];
    let whereExtra = '';
    let paramIdx = 2;

    if (desde) { whereExtra += ` AND l.created_at >= $${paramIdx++}`; params.push(desde); }
    if (hasta) { whereExtra += ` AND l.created_at <= $${paramIdx++}`; params.push(hasta + ' 23:59:59'); }

    const offset = (page - 1) * limit;
    const result = await query(
      `SELECT l.*, t.tipo as tipo_transaccion, t.documento_cliente
       FROM ledger l
       JOIN transacciones t ON l.transaccion_id = t.id
       WHERE l.comercio_id = $1 ${whereExtra}
       ORDER BY l.created_at DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, offset]
    );

    res.json(result.rows);
  } catch (err) {
    logger.error('Get ledger error:', err);
    res.status(500).json({ error: 'Error obteniendo ledger' });
  }
};

module.exports = { crear, crearAdmin, reversar, getAll, getById, getLedger };
