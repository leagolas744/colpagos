const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { query, getClient } = require('../config/db');
const logger = require('../utils/logger');

const getAll = async (req, res) => {
  try {
    const { estado, search, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    let whereClause = 'WHERE 1=1';
    const params = [];
    let paramIdx = 1;

    if (estado) {
      whereClause += ` AND c.estado = $${paramIdx++}`;
      params.push(estado);
    }
    if (search) {
      whereClause += ` AND (c.nombre ILIKE $${paramIdx} OR c.nit ILIKE $${paramIdx} OR c.responsable ILIKE $${paramIdx})`;
      params.push(`%${search}%`);
      paramIdx++;
    }

    const countResult = await query(
      `SELECT COUNT(*) FROM comercios c ${whereClause}`,
      params
    );

    const result = await query(
      `SELECT c.*,
              COUNT(t.id) as total_transacciones,
              COALESCE(SUM(CASE WHEN t.tipo = 'RECAUDO' AND t.created_at >= CURRENT_DATE THEN t.valor END), 0) as recaudo_hoy,
              COALESCE(SUM(CASE WHEN t.tipo = 'RETIRO' AND t.created_at >= CURRENT_DATE THEN t.valor END), 0) as retiro_hoy
       FROM comercios c
       LEFT JOIN transacciones t ON c.id = t.comercio_id AND t.estado = 'COMPLETADA'
       ${whereClause}
       GROUP BY c.id
       ORDER BY c.created_at DESC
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
    logger.error('Get comercios error:', err);
    res.status(500).json({ error: 'Error obteniendo comercios' });
  }
};

const getById = async (req, res) => {
  try {
    const { id } = req.params;

    // COMERCIO role can only see their own
    if (req.user.rol === 'COMERCIO' && req.user.comercio_id !== id) {
      return res.status(403).json({ error: 'Sin acceso' });
    }

    const result = await query(
      `SELECT c.*,
              COUNT(t.id) as total_transacciones,
              COALESCE(SUM(CASE WHEN t.tipo = 'RECAUDO' AND DATE(t.created_at) = CURRENT_DATE AND t.estado='COMPLETADA' THEN t.valor END), 0) as recaudo_hoy,
              COALESCE(SUM(CASE WHEN t.tipo = 'RETIRO' AND DATE(t.created_at) = CURRENT_DATE AND t.estado='COMPLETADA' THEN t.valor END), 0) as retiro_hoy,
              COALESCE(SUM(CASE WHEN t.estado='COMPLETADA' THEN t.valor END), 0) as volumen_total
       FROM comercios c
       LEFT JOIN transacciones t ON c.id = t.comercio_id
       WHERE c.id = $1
       GROUP BY c.id`,
      [id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Comercio no encontrado' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    logger.error('Get comercio error:', err);
    res.status(500).json({ error: 'Error obteniendo comercio' });
  }
};

const create = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const { nombre, direccion, responsable, email, telefono, nit, limite_diario, userEmail, userPassword, userName } = req.body;

    if (!nombre || !responsable) {
      return res.status(400).json({ error: 'Nombre y responsable son requeridos' });
    }

    const comercioId = uuidv4();
    const comercioResult = await client.query(
      `INSERT INTO comercios (id, nombre, direccion, responsable, email, telefono, nit, limite_diario)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [comercioId, nombre, direccion, responsable, email, telefono, nit, limite_diario || 10000000]
    );

    // Create user for the commerce if credentials provided
    if (userEmail && userPassword) {
      const hash = await bcrypt.hash(userPassword, 12);
      await client.query(
        `INSERT INTO users (id, email, password_hash, nombre, rol, comercio_id)
         VALUES ($1, $2, $3, $4, 'COMERCIO', $5)`,
        [uuidv4(), userEmail, hash, userName || responsable, comercioId]
      );
    }

    // Audit
    await client.query(
      `INSERT INTO auditoria (usuario_id, accion, tabla_afectada, registro_id, datos_nuevos, ip_origen)
       VALUES ($1, 'CREAR_COMERCIO', 'comercios', $2, $3, $4)`,
      [req.user.id, comercioId, JSON.stringify(req.body), req.ip]
    );

    await client.query('COMMIT');
    res.status(201).json(comercioResult.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(400).json({ error: 'Email o NIT ya registrado' });
    }
    logger.error('Create comercio error:', err);
    res.status(500).json({ error: 'Error creando comercio' });
  } finally {
    client.release();
  }
};

const update = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const { id } = req.params;
    const { nombre, direccion, responsable, email, telefono, nit, limite_diario } = req.body;

    const prev = await client.query('SELECT * FROM comercios WHERE id = $1', [id]);
    if (!prev.rows[0]) return res.status(404).json({ error: 'Comercio no encontrado' });

    const result = await client.query(
      `UPDATE comercios SET nombre=$1, direccion=$2, responsable=$3, email=$4,
       telefono=$5, nit=$6, limite_diario=$7 WHERE id=$8 RETURNING *`,
      [nombre, direccion, responsable, email, telefono, nit, limite_diario, id]
    );

    await client.query(
      `INSERT INTO auditoria (usuario_id, accion, tabla_afectada, registro_id, datos_anteriores, datos_nuevos, ip_origen)
       VALUES ($1, 'EDITAR_COMERCIO', 'comercios', $2, $3, $4, $5)`,
      [req.user.id, id, JSON.stringify(prev.rows[0]), JSON.stringify(req.body), req.ip]
    );

    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('Update comercio error:', err);
    res.status(500).json({ error: 'Error actualizando comercio' });
  } finally {
    client.release();
  }
};

const changeEstado = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const { id } = req.params;
    const { estado, motivo } = req.body;

    if (!['ACTIVO', 'SUSPENDIDO', 'BLOQUEADO'].includes(estado)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }

    const result = await client.query(
      `UPDATE comercios SET estado=$1, motivo_bloqueo=$2, alerta_actividad = CASE WHEN $1='BLOQUEADO' THEN true ELSE alerta_actividad END
       WHERE id=$3 RETURNING *`,
      [estado, motivo || null, id]
    );

    if (!result.rows[0]) return res.status(404).json({ error: 'Comercio no encontrado' });

    await client.query(
      `INSERT INTO auditoria (usuario_id, accion, tabla_afectada, registro_id, datos_nuevos, ip_origen)
       VALUES ($1, $2, 'comercios', $3, $4, $5)`,
      [req.user.id, `CAMBIAR_ESTADO_${estado}`, id, JSON.stringify({ estado, motivo }), req.ip]
    );

    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('Change estado error:', err);
    res.status(500).json({ error: 'Error cambiando estado' });
  } finally {
    client.release();
  }
};

const ajustarSaldo = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const { id } = req.params;
    const { valor, concepto } = req.body;

    if (!valor || !concepto) {
      return res.status(400).json({ error: 'Valor y concepto requeridos' });
    }

    const comercio = await client.query('SELECT * FROM comercios WHERE id = $1 FOR UPDATE', [id]);
    if (!comercio.rows[0]) return res.status(404).json({ error: 'Comercio no encontrado' });

    const saldoAnterior = parseFloat(comercio.rows[0].saldo);
    const nuevoSaldo = saldoAnterior + parseFloat(valor);

    if (nuevoSaldo < 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'El ajuste dejaría el saldo negativo' });
    }

    await client.query('UPDATE comercios SET saldo = $1 WHERE id = $2', [nuevoSaldo, id]);

    const txResult = await client.query(
      `INSERT INTO transacciones (comercio_id, usuario_id, tipo, valor, concepto, estado)
       VALUES ($1, $2, 'AJUSTE', $3, $4, 'COMPLETADA') RETURNING id`,
      [id, req.user.id, Math.abs(valor), concepto]
    );

    const tipoLedger = valor >= 0 ? 'CREDITO' : 'DEBITO';
    await client.query(
      `INSERT INTO ledger (transaccion_id, comercio_id, tipo_movimiento, valor, saldo_anterior, saldo_posterior, descripcion)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [txResult.rows[0].id, id, tipoLedger, Math.abs(valor), saldoAnterior, nuevoSaldo, concepto]
    );

    await client.query('COMMIT');
    res.json({ saldo_anterior: saldoAnterior, saldo_nuevo: nuevoSaldo, ajuste: valor });
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('Ajustar saldo error:', err);
    res.status(500).json({ error: 'Error ajustando saldo' });
  } finally {
    client.release();
  }
};

module.exports = { getAll, getById, create, update, changeEstado, ajustarSaldo };
