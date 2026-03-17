const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token requerido' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Verify user still active
    const result = await query(
      'SELECT id, email, nombre, rol, comercio_id, activo FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (!result.rows[0] || !result.rows[0].activo) {
      return res.status(401).json({ error: 'Usuario inactivo o no encontrado' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expirado' });
    }
    return res.status(401).json({ error: 'Token inválido' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user.rol !== 'ADMIN') {
    return res.status(403).json({ error: 'Acceso denegado. Se requiere rol ADMIN.' });
  }
  next();
};

const requireComercio = (req, res, next) => {
  if (req.user.rol !== 'COMERCIO' && req.user.rol !== 'ADMIN') {
    return res.status(403).json({ error: 'Acceso denegado.' });
  }
  next();
};

module.exports = { authenticate, requireAdmin, requireComercio };
