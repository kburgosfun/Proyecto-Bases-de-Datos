const db = require('../db');
const AppError = require('../middleware/AppError');

// ---- Catálogos simples (categorías de insumo, unidades, proveedores) ----
async function listarCategorias(req, res) {
  res.json(await db.query(`SELECT * FROM categoria_insumo ORDER BY nombre`));
}
async function crearCategoria(req, res) {
  const { nombre } = req.body || {};
  if (!nombre) throw new AppError(400, 'El nombre es obligatorio');
  const r = await db.query(`INSERT INTO categoria_insumo (nombre) VALUES (?)`, [nombre]);
  res.status(201).json({ id_categoria: r.insertId });
}
async function eliminarCategoria(req, res) {
  const r = await db.query(`DELETE FROM categoria_insumo WHERE id_categoria = ?`, [req.params.id]);
  if (r.affectedRows === 0) throw new AppError(404, 'Categoría no encontrada');
  res.json({ ok: true });
}

async function listarUnidades(req, res) {
  res.json(await db.query(`SELECT * FROM unidad_medida ORDER BY nombre`));
}
async function crearUnidad(req, res) {
  const { nombre, abreviatura } = req.body || {};
  if (!nombre || !abreviatura) throw new AppError(400, 'nombre y abreviatura son obligatorios');
  const r = await db.query(`INSERT INTO unidad_medida (nombre, abreviatura) VALUES (?, ?)`, [nombre, abreviatura]);
  res.status(201).json({ id_unidad: r.insertId });
}

async function listarProveedores(req, res) {
  res.json(await db.query(`SELECT * FROM proveedor ORDER BY nombre`));
}
async function crearProveedor(req, res) {
  const { nombre, telefono } = req.body || {};
  if (!nombre) throw new AppError(400, 'El nombre es obligatorio');
  const r = await db.query(`INSERT INTO proveedor (nombre, telefono) VALUES (?, ?)`, [nombre, telefono || null]);
  res.status(201).json({ id_proveedor: r.insertId });
}
async function eliminarProveedor(req, res) {
  const r = await db.query(`DELETE FROM proveedor WHERE id_proveedor = ?`, [req.params.id]);
  if (r.affectedRows === 0) throw new AppError(404, 'Proveedor no encontrado');
  res.json({ ok: true });
}

// ---- Insumos ----
async function listarInsumos(req, res) {
  res.json(await db.query(
    `SELECT i.*, ci.nombre AS categoria, um.abreviatura AS unidad
       FROM insumo i JOIN categoria_insumo ci ON ci.id_categoria=i.id_categoria
       JOIN unidad_medida um ON um.id_unidad=i.id_unidad ORDER BY i.nombre`));
}
async function crearInsumo(req, res) {
  const { nombre, id_categoria, id_unidad, stock_minimo, costo_unitario } = req.body || {};
  if (!nombre || !id_categoria || !id_unidad) {
    throw new AppError(400, 'nombre, id_categoria e id_unidad son obligatorios');
  }
  const r = await db.query(
    `INSERT INTO insumo (nombre, id_categoria, id_unidad, stock_actual, stock_minimo, costo_unitario)
     VALUES (?, ?, ?, 0, ?, ?)`,
    [nombre, id_categoria, id_unidad, stock_minimo || 0, costo_unitario || 0]);
  res.status(201).json({ id_insumo: r.insertId });
}
async function actualizarInsumo(req, res) {
  const { nombre, id_categoria, id_unidad, stock_minimo, costo_unitario, activo } = req.body || {};
  const sets = [], vals = [];
  for (const [k, v] of Object.entries({ nombre, id_categoria, id_unidad, stock_minimo, costo_unitario })) {
    if (v !== undefined) { sets.push(`${k} = ?`); vals.push(v); }
  }
  if (activo !== undefined) { sets.push('activo = ?'); vals.push(activo ? 1 : 0); }
  if (!sets.length) throw new AppError(400, 'Nada que actualizar');
  vals.push(req.params.id);
  const r = await db.query(`UPDATE insumo SET ${sets.join(', ')} WHERE id_insumo = ?`, vals);
  if (r.affectedRows === 0) throw new AppError(404, 'Insumo no encontrado');
  res.json({ ok: true });
}

// ---- Compras (procedimiento transaccional) ----
async function registrarCompra(req, res) {
  const { id_proveedor, renglones } = req.body || {};
  if (!id_proveedor || !Array.isArray(renglones) || renglones.length === 0) {
    throw new AppError(400, 'id_proveedor y al menos un renglón son obligatorios');
  }
  const id = await db.callProcReturningId('sp_registrar_compra',
    [id_proveedor, req.user.id_usuario, JSON.stringify(renglones)]);
  res.status(201).json({ id_compra: id });
}

// ---- Ajustes de inventario ----
async function registrarAjuste(req, res) {
  const { id_insumo, cantidad, signo, motivo } = req.body || {};
  if (!id_insumo || !cantidad || !['+', '-'].includes(signo)) {
    throw new AppError(400, 'id_insumo, cantidad y signo (+/-) son obligatorios');
  }
  await db.query(
    `INSERT INTO movimiento_inventario (id_insumo, tipo, signo, cantidad, id_usuario, motivo)
     VALUES (?, 'AJUSTE', ?, ?, ?, ?)`,
    [id_insumo, signo, cantidad, req.user.id_usuario, motivo || 'Ajuste']);
  res.status(201).json({ ok: true });
}

// ---- Consultas (vistas) ----
async function inventarioActual(req, res) {
  res.json(await db.query(`SELECT * FROM v_inventario_actual ORDER BY necesita_reposicion DESC, nombre`));
}
// Kardex paginado y con filtros, resueltos en SQL (LIMIT/OFFSET, LIKE, WHERE).
// Parámetros: ?buscar=&tipo=&pagina=&porPagina=
async function kardex(req, res) {
  const { buscar, tipo } = req.query;
  const pagina = Math.max(1, Number(req.query.pagina) || 1);
  const porPagina = Math.min(100, Math.max(5, Number(req.query.porPagina) || 15));
  const offset = (pagina - 1) * porPagina;

  const filtros = [];
  const params = [];
  if (buscar) { filtros.push('(i.nombre LIKE ? OR u.nombre LIKE ? OR m.motivo LIKE ?)');
    const like = `%${buscar}%`; params.push(like, like, like); }
  if (tipo && ['ENTRADA', 'SALIDA', 'AJUSTE'].includes(tipo)) { filtros.push('m.tipo = ?'); params.push(tipo); }
  const where = filtros.length ? 'WHERE ' + filtros.join(' AND ') : '';

  const sqlBase =
    `FROM movimiento_inventario m
       JOIN insumo i ON i.id_insumo = m.id_insumo
       JOIN usuario u ON u.id_usuario = m.id_usuario
     ${where}`;

  const [[{ total }]] = [await db.query(`SELECT COUNT(*) AS total ${sqlBase}`, params)];
  const filas = await db.query(
    `SELECT m.id_movimiento, i.nombre AS insumo, m.tipo, m.signo, m.cantidad,
            m.stock_resultante, u.nombre AS usuario, m.fecha, m.motivo
       ${sqlBase}
      ORDER BY m.fecha DESC, m.id_movimiento DESC
      LIMIT ? OFFSET ?`,
    [...params, porPagina, offset]);

  res.json({ filas, total, pagina, porPagina, totalPaginas: Math.ceil(total / porPagina) });
}

module.exports = {
  listarCategorias, crearCategoria, eliminarCategoria,
  listarUnidades, crearUnidad,
  listarProveedores, crearProveedor, eliminarProveedor,
  listarInsumos, crearInsumo, actualizarInsumo,
  registrarCompra, registrarAjuste,
  inventarioActual, kardex,
};