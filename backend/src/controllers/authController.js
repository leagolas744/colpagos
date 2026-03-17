const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const logger = require('../utils/logger');

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email y contraseña requeridos' });
    }

    const result = await query(
      `SELECT u.*, c.nombre as comercio_nombre, c.estado as comercio_estado, c.saldo as comercio_saldo
       FROM users u
       LEFT JOIN comercios c ON u.comercio_id = c.id
       WHERE u.email = $1`,
      [email.toLowerCase().trim()]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    if (!user.activo) {
      return res.status(401).json({ error: 'Usuario suspendido. Contacte al administrador.' });
    }

    if (user.rol === 'COMERCIO' && user.comercio_estado === 'BLOQUEADO') {
      return res.status(401).json({ error: 'Comercio bloqueado por actividad sospechosa.' });
    }

    if (user.rol === 'COMERCIO' && user.comercio_estado === 'SUSPENDIDO') {
      return res.status(401).json({ error: 'Comercio suspendido. Contacte al administrador.' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // Update last login
    await query('UPDATE users SET ultimo_login = NOW() WHERE id = $1', [user.id]);

    const token = jwt.sign(
      { userId: user.id, rol: user.rol },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    logger.info(`Login exitoso: ${user.email} [${user.rol}]`);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        nombre: user.nombre,
        rol: user.rol,
        comercio_id: user.comercio_id,
        comercio_nombre: user.comercio_nombre,
        comercio_saldo: user.comercio_saldo,
      }
    });
  } catch (err) {
    logger.error('Login error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

const me = async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.email, u.nombre, u.rol, u.comercio_id, u.ultimo_login,
              c.nombre as comercio_nombre, c.estado as comercio_estado, c.saldo as comercio_saldo,
              c.alerta_actividad
       FROM users u
       LEFT JOIN comercios c ON u.comercio_id = c.id
       WHERE u.id = $1`,
      [req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    logger.error('Me error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Contraseñas requeridas' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres' });
    }

    const result = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const valid = await bcrypt.compare(currentPassword, result.rows[0].password_hash);

    if (!valid) {
      return res.status(401).json({ error: 'Contraseña actual incorrecta' });
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.user.id]);

    res.json({ message: 'Contraseña actualizada exitosamente' });
  } catch (err) {
    logger.error('Change password error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
};

module.exports = { login, me, changePassword };
