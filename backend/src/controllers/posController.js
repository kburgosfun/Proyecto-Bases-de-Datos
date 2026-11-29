const db = require('../db');
const AppError = require('../middleware/AppError');

// POST /api/ventas  -> sp_registrar_venta (transaccional)
async function registrarVenta(req, res) {
  const { id_mesa, id_cliente, descuento, renglones } = req.body || {};
  if (!Array.isArray(renglones) || renglones.length === 0) {
    throw new AppError(400, 'Debe incluir al menos un renglón de venta');
  }
  const id = await db.callProcReturningId('sp_registrar_venta', [
    req.user.id_usuario,
    id_mesa || null,
    id_cliente || null,
    descuento || 0,
    JSON.stringify(renglones),
  ]);
  const [venta] = await db.query(`SELECT * FROM venta WHERE id_venta = ?`, [id]);
  res.status(201).json(venta);
}

async function detalleVenta(req, res) {
  const [venta] = await db.query(`SELECT * FROM venta WHERE id_venta = ?`, [req.params.id]);
  if (!venta) throw new AppError(404, 'Venta no encontrada');
  const renglones = await db.query(
    `SELECT vd.*, p.nombre AS producto FROM venta_detalle vd
       JOIN producto p ON p.id_producto = vd.id_producto WHERE vd.id_venta = ?`, [req.params.id]);
  res.json({ ...venta, renglones });
}

async function ventasDia(req, res) {
  res.json(await db.query(`SELECT * FROM v_ventas_dia ORDER BY fecha DESC`));
}
async function productosMasVendidos(req, res) {
  res.json(await db.query(`SELECT * FROM v_productos_mas_vendidos`));
}
async function listarMesas(req, res) {
  res.json(await db.query(`SELECT * FROM mesa ORDER BY id_mesa`));
}


// GET /api/reportes/resumen -> métricas para el panel de control
async function resumenDashboard(req, res) {
  const [[ventas]] = [await db.query(
    `SELECT COUNT(*) AS num_ventas, COALESCE(SUM(total),0) AS total
       FROM venta WHERE DATE(fecha)=CURDATE() AND estado='REGISTRADA'`)];
  const [[insumos]] = [await db.query(`SELECT COUNT(*) AS total FROM insumo WHERE activo=TRUE`)];
  const [[bajos]] = [await db.query(
    `SELECT COUNT(*) AS total FROM insumo WHERE activo=TRUE AND stock_actual <= stock_minimo`)];
  const [[productos]] = [await db.query(`SELECT COUNT(*) AS total FROM producto`)];
  const topVendidos = await db.query(`SELECT nombre, total_vendido FROM v_productos_mas_vendidos LIMIT 5`);
  const reposicion = await db.query(
    `SELECT nombre, stock_actual, stock_minimo, unidad FROM v_inventario_actual
      WHERE necesita_reposicion = 1 ORDER BY (stock_actual - stock_minimo) ASC LIMIT 6`);
  res.json({
    ventas_hoy: { cantidad: ventas.num_ventas, total: Number(ventas.total) },
    insumos_total: insumos.total,
    insumos_bajos: bajos.total,
    productos_total: productos.total,
    top_vendidos: topVendidos,
    reposicion,
  });
}
module.exports = {
  resumenDashboard,
  registrarVenta, detalleVenta, ventasDia, productosMasVendidos, listarMesas,
};