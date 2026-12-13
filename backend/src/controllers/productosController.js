const db = require('../db');
const AppError = require('../middleware/AppError');

async function listarCategoriasProducto(req, res) {
  res.json(await db.query(`SELECT * FROM categoria_producto ORDER BY nombre`));
}

async function listarProductos(req, res) {
  // ?disponible=1 filtra los disponibles (uso del POS)
  const soloDisponibles = req.query.disponible === '1';
  const where = soloDisponibles ? 'WHERE p.disponible = TRUE' : '';
  res.json(await db.query(
    `SELECT p.*, cp.nombre AS categoria
       FROM producto p JOIN categoria_producto cp ON cp.id_categoria = p.id_categoria
       ${where} ORDER BY p.nombre`));
}

async function crearProducto(req, res) {
  const { nombre, id_categoria, precio_venta, disponible, descripcion, imagen_url } = req.body || {};
  if (!nombre || !id_categoria || precio_venta === undefined) {
    throw new AppError(400, 'nombre, id_categoria y precio_venta son obligatorios');
  }
  const r = await db.query(
    `INSERT INTO producto (nombre, id_categoria, precio_venta, disponible, descripcion, imagen_url)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [nombre, id_categoria, precio_venta,
     disponible === undefined ? 1 : (disponible ? 1 : 0),
     descripcion || null, imagen_url || null]);
  res.status(201).json({ id_producto: r.insertId });
}

async function actualizarProducto(req, res) {
  const { nombre, id_categoria, precio_venta, disponible, descripcion, imagen_url } = req.body || {};
  const sets = [], vals = [];
  for (const [k, v] of Object.entries({ nombre, id_categoria, precio_venta, descripcion, imagen_url })) {
    if (v !== undefined) { sets.push(`${k} = ?`); vals.push(v); }
  }
  if (disponible !== undefined) { sets.push('disponible = ?'); vals.push(disponible ? 1 : 0); }
  if (!sets.length) throw new AppError(400, 'Nada que actualizar');
  vals.push(req.params.id);
  const r = await db.query(`UPDATE producto SET ${sets.join(', ')} WHERE id_producto = ?`, vals);
  if (r.affectedRows === 0) throw new AppError(404, 'Producto no encontrado');
  res.json({ ok: true });
}

// Elimina un producto vía sp_eliminar_producto: lo borra si no tiene ventas,
// o lo desactiva (conservando el historial) si ya fue vendido.
async function eliminarProducto(req, res) {
  const conn = await db.pool.getConnection();
  try {
    await conn.query(`CALL sp_eliminar_producto(?, @accion)`, [req.params.id]);
    const [[row]] = await conn.query(`SELECT @accion AS accion`);
    const mensaje = row.accion === 'ELIMINADO'
      ? 'Producto eliminado correctamente.'
      : 'El producto tiene ventas registradas, por lo que se desactivó (ya no aparece en el POS) para conservar el historial.';
    res.json({ ok: true, accion: row.accion, mensaje });
  } finally {
    conn.release();
  }
}

// ---- Recetas ----
// Obtiene la receta (con sus renglones) de un producto.
async function obtenerReceta(req, res) {
  const idProducto = req.params.idProducto;
  const receta = await db.query(`SELECT * FROM receta WHERE id_producto = ?`, [idProducto]);
  if (!receta.length) return res.json({ id_producto: Number(idProducto), renglones: [] });
  const renglones = await db.query(
    `SELECT rd.id_insumo, i.nombre AS insumo, um.abreviatura AS unidad, rd.cantidad
       FROM receta_detalle rd
       JOIN insumo i ON i.id_insumo = rd.id_insumo
       JOIN unidad_medida um ON um.id_unidad = i.id_unidad
      WHERE rd.id_receta = ?`, [receta[0].id_receta]);
  res.json({ id_producto: Number(idProducto), id_receta: receta[0].id_receta, renglones });
}

// Define/reemplaza la receta de un producto con una lista de renglones.
async function guardarReceta(req, res) {
  const idProducto = req.params.idProducto;
  const { renglones } = req.body || {};
  if (!Array.isArray(renglones) || renglones.length === 0) {
    throw new AppError(400, 'Debe enviar al menos un renglón de receta');
  }
  const conn = await db.pool.getConnection();
  try {
    await conn.beginTransaction();
    let [recetaRows] = await conn.query(`SELECT id_receta FROM receta WHERE id_producto = ?`, [idProducto]);
    let idReceta;
    if (recetaRows.length) {
      idReceta = recetaRows[0].id_receta;
      await conn.query(`DELETE FROM receta_detalle WHERE id_receta = ?`, [idReceta]);
    } else {
      const [r] = await conn.query(`INSERT INTO receta (id_producto) VALUES (?)`, [idProducto]);
      idReceta = r.insertId;
    }
    for (const linea of renglones) {
      await conn.query(
        `INSERT INTO receta_detalle (id_receta, id_insumo, cantidad) VALUES (?, ?, ?)`,
        [idReceta, linea.id_insumo, linea.cantidad]);
    }
    await conn.commit();
    res.json({ id_receta: idReceta });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

module.exports = {
  listarCategoriasProducto,
  listarProductos, crearProducto, actualizarProducto, eliminarProducto,
  obtenerReceta, guardarReceta,
};