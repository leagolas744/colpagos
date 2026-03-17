const express = require('express');
const router = express.Router();
const { authenticate, requireAdmin } = require('../middleware/auth');

// Controllers
const authController = require('../controllers/authController');
const comerciosController = require('../controllers/comerciosController');
const transaccionesController = require('../controllers/transaccionesController');
const reportesController = require('../controllers/reportesController');
const usersController = require('../controllers/usersController');

// ===== AUTH =====
router.post('/auth/login', authController.login);
router.get('/auth/me', authenticate, authController.me);
router.put('/auth/change-password', authenticate, authController.changePassword);

// ===== COMERCIOS =====
router.get('/comercios', authenticate, comerciosController.getAll);
router.get('/comercios/:id', authenticate, comerciosController.getById);
router.post('/comercios', authenticate, requireAdmin, comerciosController.create);
router.put('/comercios/:id', authenticate, requireAdmin, comerciosController.update);
router.patch('/comercios/:id/estado', authenticate, requireAdmin, comerciosController.changeEstado);
router.post('/comercios/:id/ajustar-saldo', authenticate, requireAdmin, comerciosController.ajustarSaldo);

// ===== TRANSACCIONES =====
router.get('/transacciones', authenticate, transaccionesController.getAll);
router.get('/transacciones/:id', authenticate, transaccionesController.getById);
router.post('/transacciones', authenticate, transaccionesController.crear);
router.post('/transacciones/admin', authenticate, requireAdmin, transaccionesController.crearAdmin);
router.post('/transacciones/:id/reversar', authenticate, requireAdmin, transaccionesController.reversar);
router.get('/ledger/:comercioId', authenticate, transaccionesController.getLedger);

// ===== REPORTES / DASHBOARD =====
router.get('/dashboard/admin', authenticate, requireAdmin, reportesController.getDashboardAdmin);
router.get('/dashboard/comercio', authenticate, reportesController.getDashboardComercio);
router.get('/reportes/exportar', authenticate, reportesController.exportarExcel);
router.get('/auditoria', authenticate, requireAdmin, reportesController.getAuditoria);

// ===== USERS =====
router.get('/users', authenticate, requireAdmin, usersController.getAll);
router.post('/users', authenticate, requireAdmin, usersController.create);
router.patch('/users/:id/toggle', authenticate, requireAdmin, usersController.toggleActivo);

// ===== HEALTH =====
router.get('/health', (req, res) => {
  res.json({ status: 'OK', time: new Date().toISOString(), version: '1.0.0' });
});

module.exports = router;
