-- =====================================================================
-- 06_consultas_ejemplo.sql
-- Consultas SQL básicas y avanzadas de ejemplo (no se ejecutan en el init;
-- son material de demostración y documentación para la materia).
-- Ejecutar manualmente: mysql -uroot -proot inventario_pos < db/06_consultas_ejemplo.sql
-- =====================================================================

SET NAMES utf8mb4;

-- 1) BÁSICA: SELECT + WHERE + ORDER BY
--    Insumos bajo el mínimo, ordenados por el más crítico.
SELECT nombre, stock_actual, stock_minimo
  FROM insumo
 WHERE stock_actual <= stock_minimo
 ORDER BY (stock_actual - stock_minimo) ASC;

-- 2) JOIN de varias tablas: detalle de ventas con producto y cajero.
SELECT v.id_venta, u.nombre AS cajero, p.nombre AS producto,
       vd.cantidad, vd.precio_unitario, vd.subtotal
  FROM venta v
  JOIN usuario u       ON u.id_usuario = v.id_usuario
  JOIN venta_detalle vd ON vd.id_venta = v.id_venta
  JOIN producto p      ON p.id_producto = vd.id_producto
 ORDER BY v.id_venta;

-- 3) GROUP BY con agregación: total vendido e ítems por categoría de producto.
SELECT cp.nombre AS categoria,
       COUNT(DISTINCT p.id_producto) AS num_productos,
       COALESCE(SUM(vd.subtotal), 0) AS ingreso_total
  FROM categoria_producto cp
  LEFT JOIN producto p       ON p.id_categoria = cp.id_categoria
  LEFT JOIN venta_detalle vd ON vd.id_producto = p.id_producto
 GROUP BY cp.id_categoria, cp.nombre
 ORDER BY ingreso_total DESC;

-- 4) SUBCONSULTA (subselect): productos cuyo precio supera el precio promedio.
SELECT nombre, precio_venta
  FROM producto
 WHERE precio_venta > (SELECT AVG(precio_venta) FROM producto)
 ORDER BY precio_venta DESC;

-- 5) TABLA FLOTANTE / DERIVADA (derived table): top 3 insumos más consumidos.
SELECT d.id_insumo, i.nombre, d.total_consumido
  FROM (
    SELECT m.id_insumo, SUM(m.cantidad) AS total_consumido
      FROM movimiento_inventario m
     WHERE m.tipo = 'SALIDA'
     GROUP BY m.id_insumo
  ) AS d
  JOIN insumo i ON i.id_insumo = d.id_insumo
 ORDER BY d.total_consumido DESC
 LIMIT 3;

-- 6) SUBCONSULTA CORRELACIONADA: productos que nunca se han vendido.
SELECT p.nombre
  FROM producto p
 WHERE NOT EXISTS (
   SELECT 1 FROM venta_detalle vd WHERE vd.id_producto = p.id_producto
 );

-- 7) USO DE FUNCIONES almacenadas (PL): rentabilidad por producto.
SELECT nombre, precio_venta, costo_receta, margen, ingreso_total
  FROM v_rentabilidad_producto;

-- 8) CONCATENACIÓN + CASE: reporte legible del estado de inventario.
SELECT fn_estado_stock(id_insumo) AS reporte_stock
  FROM insumo
 ORDER BY nombre;

-- 9) HAVING: proveedores con compras acumuladas mayores a 0 (ejemplo de filtro de grupo).
SELECT pr.nombre AS proveedor, COUNT(c.id_compra) AS num_compras, SUM(c.total) AS total_comprado
  FROM proveedor pr
  LEFT JOIN compra c ON c.id_proveedor = pr.id_proveedor
 GROUP BY pr.id_proveedor, pr.nombre
HAVING SUM(c.total) > 0 OR COUNT(c.id_compra) = 0
 ORDER BY total_comprado DESC;