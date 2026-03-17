const { query } = require('../config/db');
const logger = require('../utils/logger');

const audit = (accion, tabla) => async (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = async (data) => {
    if (res.statusCode < 400 && req.user) {
      try {
        await query(
          `INSERT INTO auditoria (usuario_id, accion, tabla_afectada, datos_nuevos, ip_origen, user_agent)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            req.user.id,
            accion,
            tabla,
            JSON.stringify(req.body),
            req.ip,
            req.headers['user-agent']
          ]
        );
      } catch (err) {
        logger.error('Audit log error:', err);
      }
    }
    return originalJson(data);
  };
  next();
};

module.exports = { audit };
