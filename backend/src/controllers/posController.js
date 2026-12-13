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

// POST /api/ventas/:id/anular -> sp_anular_venta (devuelve insumos al stock)
async function anularVenta(req, res) {
  const conn = await db.pool.getConnection();
  try {
    await conn.query(`CALL sp_anular_venta(?, ?)`, [req.params.id, req.user.id_usuario]);
    res.json({ ok: true, mensaje: 'Venta anulada y stock restituido' });
  } finally {
    conn.release();
  }
}

// GET /api/ventas?desde=&hasta=&pagina=&porPagina=  -> ventas paginadas y filtradas por rango (SQL)
async function listarVentas(req, res) {
  const { desde, hasta } = req.query;
  const pagina = Math.max(1, Number(req.query.pagina) || 1);
  const porPagina = Math.min(100, Math.max(5, Number(req.query.porPagina) || 15));
  const offset = (pagina - 1) * porPagina;

  const filtros = [];
  const params = [];
  if (desde) { filtros.push('DATE(v.fecha) >= ?'); params.push(desde); }
  if (hasta) { filtros.push('DATE(v.fecha) <= ?'); params.push(hasta); }
  const where = filtros.length ? 'WHERE ' + filtros.join(' AND ') : '';

  const [[{ total }]] = [await db.query(`SELECT COUNT(*) AS total FROM venta v ${where}`, params)];
  const filas = await db.query(
    `SELECT v.id_venta, v.fecha, u.nombre AS cajero, v.subtotal, v.descuento, v.iva, v.total, v.estado
       FROM venta v JOIN usuario u ON u.id_usuario = v.id_usuario
       ${where}
      ORDER BY v.fecha DESC
      LIMIT ? OFFSET ?`,
    [...params, porPagina, offset]);
  res.json({ filas, total, pagina, porPagina, totalPaginas: Math.ceil(total / porPagina) });
}

// ---- Datos para gráficas (agregaciones hechas en SQL con GROUP BY) ----

// Ventas agrupadas por día o por mes, con rango flexible.
// Parámetros: ?desde=YYYY-MM-DD&hasta=YYYY-MM-DD  (o ?dias=N para los últimos N días)
// Si el rango abarca más de ~70 días, agrupa por MES; si no, por DÍA.
async function graficaVentasPorDia(req, res) {
  const { desde, hasta, dias } = req.query;
  const filtros = ["estado='REGISTRADA'"];
  const params = [];

  if (desde) { filtros.push('fecha >= ?'); params.push(desde + ' 00:00:00'); }
  if (hasta) { filtros.push('fecha <= ?'); params.push(hasta + ' 23:59:59'); }
  if (!desde && !hasta) {
    const n = Math.min(730, Math.max(1, Number(dias) || 14));
    filtros.push('fecha >= DATE_SUB(CURDATE(), INTERVAL ? DAY)'); params.push(n);
  }
  const where = 'WHERE ' + filtros.join(' AND ');

  // Decide la granularidad según la amplitud del rango.
  const [[{ dias_rango }]] = [await db.query(
    `SELECT DATEDIFF(COALESCE(?, CURDATE()), COALESCE(?, DATE_SUB(CURDATE(), INTERVAL ? DAY))) AS dias_rango`,
    [hasta || null, desde || null, Number(dias) || 14])];
  const porMes = Number(dias_rango) > 70;

  const etiqueta = porMes
    ? "DATE_FORMAT(fecha, '%Y-%m')"
    : "DATE(fecha)";

  const filas = await db.query(
    `SELECT ${etiqueta} AS periodo, COUNT(*) AS num_ventas, COALESCE(SUM(total),0) AS total
       FROM venta ${where}
      GROUP BY periodo
      ORDER BY periodo`, params);
  res.json({ agrupacion: porMes ? 'mes' : 'dia', filas });
}

// Ingreso por categoría de producto (para torta).
async function graficaIngresoPorCategoria(req, res) {
  const filas = await db.query(
    `SELECT cp.nombre AS categoria, COALESCE(SUM(vd.subtotal),0) AS ingreso
       FROM categoria_producto cp
       LEFT JOIN producto p ON p.id_categoria = cp.id_categoria
       LEFT JOIN venta_detalle vd ON vd.id_producto = p.id_producto
       LEFT JOIN venta v ON v.id_venta = vd.id_venta AND v.estado='REGISTRADA'
      GROUP BY cp.id_categoria, cp.nombre
      HAVING ingreso > 0
      ORDER BY ingreso DESC`);
  res.json(filas);
}

// Top productos más vendidos (para barras).
async function graficaTopProductos(req, res) {
  const filas = await db.query(`SELECT nombre, total_vendido, ingreso_total FROM v_productos_mas_vendidos LIMIT 7`);
  res.json(filas);
}

// Rentabilidad por producto (usa la vista con funciones).
async function rentabilidad(req, res) {
  res.json(await db.query(`SELECT * FROM v_rentabilidad_producto`));
}

// GET /api/reportes/ventas.csv -> exporta ventas (opcionalmente por rango) a CSV
async function exportarVentasCsv(req, res) {
  const { desde, hasta } = req.query;
  const filtros = [], params = [];
  if (desde) { filtros.push('DATE(v.fecha) >= ?'); params.push(desde); }
  if (hasta) { filtros.push('DATE(v.fecha) <= ?'); params.push(hasta); }
  const where = filtros.length ? 'WHERE ' + filtros.join(' AND ') : '';
  const filas = await db.query(
    `SELECT v.id_venta, v.fecha, u.nombre AS cajero, v.subtotal, v.descuento, v.iva, v.total, v.estado
       FROM venta v JOIN usuario u ON u.id_usuario = v.id_usuario
       ${where} ORDER BY v.fecha DESC`, params);
  const cabecera = ['id_venta', 'fecha', 'cajero', 'subtotal', 'descuento', 'iva', 'total', 'estado'];
  const esc = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const lineas = [cabecera.join(',')];
  for (const f of filas) lineas.push(cabecera.map((k) => esc(f[k])).join(','));
  // BOM para que Excel reconozca utf-8 (tildes)
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="ventas.csv"');
  res.send('\uFEFF' + lineas.join('\r\n'));
}

// ---- Clientes ----
// ?buscar=texto filtra por nombre o teléfono (en SQL con LIKE); limita resultados.
async function listarClientes(req, res) {
  const { buscar } = req.query;
  if (buscar && buscar.trim()) {
    const like = `%${buscar.trim()}%`;
    return res.json(await db.query(
      `SELECT * FROM cliente WHERE nombre LIKE ? OR telefono LIKE ? ORDER BY nombre LIMIT 20`,
      [like, like]));
  }
  // sin término de búsqueda: solo los primeros 20 (evita traer miles)
  res.json(await db.query(`SELECT * FROM cliente ORDER BY nombre LIMIT 20`));
}
async function crearCliente(req, res) {
  const { nombre, telefono } = req.body || {};
  if (!nombre) throw new AppError(400, 'El nombre del cliente es obligatorio');
  const r = await db.query(`INSERT INTO cliente (nombre, telefono) VALUES (?, ?)`, [nombre, telefono || null]);
  res.status(201).json({ id_cliente: r.insertId });
}

// Clientes más fieles: los que más han comprado (por total y por número de visitas).
// Demuestra JOIN + GROUP BY + agregación + ORDER BY.
async function clientesFieles(req, res) {
  res.json(await db.query(
    `SELECT c.id_cliente, c.nombre, c.telefono,
            COUNT(v.id_venta)          AS num_compras,
            COALESCE(SUM(v.total), 0)  AS total_gastado
       FROM cliente c
       JOIN venta v ON v.id_cliente = c.id_cliente AND v.estado = 'REGISTRADA'
      GROUP BY c.id_cliente, c.nombre, c.telefono
      ORDER BY total_gastado DESC, num_compras DESC
      LIMIT 10`));
}

// Menú con imágenes (público para roles autenticados).
async function menu(req, res) {
  res.json(await db.query(
    `SELECT p.id_producto, p.nombre, p.descripcion, p.imagen_url, p.precio_venta, p.disponible,
            cp.nombre AS categoria
       FROM producto p JOIN categoria_producto cp ON cp.id_categoria = p.id_categoria
      ORDER BY cp.nombre, p.nombre`));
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
  anularVenta, listarVentas,
  graficaVentasPorDia, graficaIngresoPorCategoria, graficaTopProductos, rentabilidad,
  exportarVentasCsv, listarClientes, crearCliente, clientesFieles, menu,
};