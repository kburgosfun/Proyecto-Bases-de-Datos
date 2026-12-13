const express = require('express');
const h = require('../middleware/asyncHandler');
const { requireAuth, requireRole } = require('../middleware/auth');
const { ADMIN, GERENTE, CAJERO } = require('../roles');
const c = require('../controllers/productosController');
const { middlewareImagen, subirImagen } = require('../controllers/uploadController');

const router = express.Router();
router.use(requireAuth);
const gestion = requireRole(ADMIN, GERENTE);

router.get('/categorias-producto', requireRole(ADMIN, GERENTE, CAJERO), h(c.listarCategoriasProducto));
// Listado de productos: disponible para gestión y para el POS (Cajero)
router.get('/', requireRole(ADMIN, GERENTE, CAJERO), h(c.listarProductos));
// Subir imagen de producto (devuelve la URL pública a guardar en imagen_url)
router.post('/imagen', gestion, middlewareImagen, h(subirImagen));
router.post('/', gestion, h(c.crearProducto));
router.put('/:id', gestion, h(c.actualizarProducto));
router.delete('/:id', gestion, h(c.eliminarProducto));
// Recetas
router.get('/:idProducto/receta', gestion, h(c.obtenerReceta));
router.put('/:idProducto/receta', gestion, h(c.guardarReceta));
module.exports = router;