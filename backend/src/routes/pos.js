const express = require('express');
const h = require('../middleware/asyncHandler');
const { requireAuth, requireRole } = require('../middleware/auth');
const { ADMIN, GERENTE, CAJERO } = require('../roles');
const c = require('../controllers/posController');

const router = express.Router();
router.use(requireAuth);

// Registrar ventas: sólo Admin y Cajero (R2.3: Gerente NO vende)
router.post('/ventas', requireRole(ADMIN, CAJERO), h(c.registrarVenta));
router.get('/ventas', requireRole(ADMIN, GERENTE, CAJERO), h(c.listarVentas));
router.get('/ventas/:id', requireRole(ADMIN, GERENTE, CAJERO), h(c.detalleVenta));
router.post('/ventas/:id/anular', requireRole(ADMIN), h(c.anularVenta));
router.get('/mesas', requireRole(ADMIN, GERENTE, CAJERO), h(c.listarMesas));

// Clientes
router.get('/clientes', requireRole(ADMIN, GERENTE, CAJERO), h(c.listarClientes));
router.post('/clientes', requireRole(ADMIN, CAJERO), h(c.crearCliente));
router.get('/reportes/clientes-fieles', requireRole(ADMIN, GERENTE), h(c.clientesFieles));

// Menú (con imágenes)
router.get('/menu', requireRole(ADMIN, GERENTE, CAJERO), h(c.menu));

// Reportes: todos los roles
router.get('/reportes/resumen', requireRole(ADMIN, GERENTE, CAJERO), h(c.resumenDashboard));
router.get('/reportes/ventas-dia', requireRole(ADMIN, GERENTE, CAJERO), h(c.ventasDia));
router.get('/reportes/productos-mas-vendidos', requireRole(ADMIN, GERENTE, CAJERO), h(c.productosMasVendidos));
router.get('/reportes/rentabilidad', requireRole(ADMIN, GERENTE), h(c.rentabilidad));
router.get('/reportes/ventas.csv', requireRole(ADMIN, GERENTE), h(c.exportarVentasCsv));

// Datos para gráficas (agregaciones SQL)
router.get('/graficas/ventas-por-dia', requireRole(ADMIN, GERENTE, CAJERO), h(c.graficaVentasPorDia));
router.get('/graficas/ingreso-por-categoria', requireRole(ADMIN, GERENTE, CAJERO), h(c.graficaIngresoPorCategoria));
router.get('/graficas/top-productos', requireRole(ADMIN, GERENTE, CAJERO), h(c.graficaTopProductos));
module.exports = router;