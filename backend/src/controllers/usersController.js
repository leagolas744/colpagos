const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const logger = require('../utils/logger');

const getAll = async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.email, u.nombre, u.rol, u.activo, u.ultimo_login, u.created_at,
              c.nombre as comercio_nombre
       FROM users u
       LEFT JOIN comercios c ON u.comercio_id = c.id
       ORDER BY u.created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    logger.error('Get users error:', err);
    res.status(500).json({ error: 'Error obteniendo usuarios' });
  }
};

const create = async (req, res) => {
  try {
    const { email, password, nombre, rol, comercio_id } = req.body;

    if (!email || !password || !nombre || !rol) {
      return res.status(400).json({ error: 'Todos los campos son requeridos' });
    }

    if (!['ADMIN', 'COMERCIO'].includes(rol)) {
      return res.status(400).json({ error: 'Rol inválido' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
    }

    const hash = await bcrypt.hash(password, 12);
    const result = await query(
      `INSERT INTO users (id, email, password_hash, nombre, rol, comercio_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, email, nombre, rol, comercio_id, activo, created_at`,
      [uuidv4(), email.toLowerCase(), hash, nombre, rol, comercio_id || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: 'El email ya está registrado' });
    }
    logger.error('Create user error:', err);
    res.status(500).json({ error: 'Error creando usuario' });
  }
};

const toggleActivo = async (req, res) => {
  try {
    const { id } = req.params;
    if (id === req.user.id) {
      return res.status(400).json({ error: 'No puedes desactivarte a ti mismo' });
    }
    const result = await query(
      'UPDATE users SET activo = NOT activo WHERE id = $1 RETURNING id, email, nombre, activo',
      [id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    logger.error('Toggle user error:', err);
    res.status(500).json({ error: 'Error actualizando usuario' });
  }
};

module.exports = { getAll, create, toggleActivo };
