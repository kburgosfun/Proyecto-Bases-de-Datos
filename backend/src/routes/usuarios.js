const express = require('express');
const h = require('../middleware/asyncHandler');
const { requireAuth, requireRole } = require('../middleware/auth');
const { ADMIN } = require('../roles');
const c = require('../controllers/usuariosController');

const router = express.Router();
router.use(requireAuth);
router.get('/roles', requireRole(ADMIN), h(c.listarRoles));
router.get('/', requireRole(ADMIN), h(c.listar));
router.post('/', requireRole(ADMIN), h(c.crear));
router.put('/:id', requireRole(ADMIN), h(c.actualizar));
router.delete('/:id', requireRole(ADMIN), h(c.eliminar));
module.exports = router;