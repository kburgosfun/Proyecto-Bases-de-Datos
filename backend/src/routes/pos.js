const express = require('express');
const h = require('../middleware/asyncHandler');
const { requireAuth, requireRole } = require('../middleware/auth');
const { ADMIN, GERENTE, CAJERO } = require('../roles');
const c = require('../controllers/posController');

const router = express.Router();
router.use(requireAuth);

// Registrar ventas: sólo Admin y Cajero (R2.3: Gerente NO vende)
router.post('/ventas', requireRole(ADMIN, CAJERO), h(c.registrarVenta));
router.get('/ventas/:id', requireRole(ADMIN, GERENTE, CAJERO), h(c.detalleVenta));
router.get('/mesas', requireRole(ADMIN, GERENTE, CAJERO), h(c.listarMesas));
// Reportes: todos los roles
router.get('/reportes/resumen', requireRole(ADMIN, GERENTE, CAJERO), h(c.resumenDashboard));
router.get('/reportes/ventas-dia', requireRole(ADMIN, GERENTE, CAJERO), h(c.ventasDia));
router.get('/reportes/productos-mas-vendidos', requireRole(ADMIN, GERENTE, CAJERO), h(c.productosMasVendidos));
module.exports = router;