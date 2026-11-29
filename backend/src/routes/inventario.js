const express = require('express');
const h = require('../middleware/asyncHandler');
const { requireAuth, requireRole } = require('../middleware/auth');
const { ADMIN, GERENTE } = require('../roles');
const c = require('../controllers/inventarioController');

const router = express.Router();
router.use(requireAuth);
const gestion = requireRole(ADMIN, GERENTE);

// Categorías de insumo
router.get('/categorias-insumo', gestion, h(c.listarCategorias));
router.post('/categorias-insumo', gestion, h(c.crearCategoria));
router.delete('/categorias-insumo/:id', gestion, h(c.eliminarCategoria));
// Unidades
router.get('/unidades', gestion, h(c.listarUnidades));
router.post('/unidades', gestion, h(c.crearUnidad));
// Proveedores
router.get('/proveedores', gestion, h(c.listarProveedores));
router.post('/proveedores', gestion, h(c.crearProveedor));
router.delete('/proveedores/:id', gestion, h(c.eliminarProveedor));
// Insumos
router.get('/insumos', gestion, h(c.listarInsumos));
router.post('/insumos', gestion, h(c.crearInsumo));
router.put('/insumos/:id', gestion, h(c.actualizarInsumo));
// Compras y ajustes
router.post('/compras', gestion, h(c.registrarCompra));
router.post('/ajustes', gestion, h(c.registrarAjuste));
// Vistas
router.get('/inventario', gestion, h(c.inventarioActual));
router.get('/kardex', gestion, h(c.kardex));
module.exports = router;