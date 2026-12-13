-- =====================================================================
-- 04_functions.sql
-- Funciones almacenadas (PL): operan sobre la BD y retornan valores.
-- =====================================================================

SET NAMES utf8mb4;

DELIMITER $$

-- Costo estimado de producir un producto, sumando (cantidad_receta * costo_unitario)
-- de cada insumo de su receta. Demuestra: función, JOIN interno, agregación.
DROP FUNCTION IF EXISTS fn_costo_receta $$
CREATE FUNCTION fn_costo_receta(p_id_producto INT)
RETURNS DECIMAL(12,2)
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_costo DECIMAL(12,2);
  SELECT COALESCE(SUM(rd.cantidad * i.costo_unitario), 0)
    INTO v_costo
    FROM receta rc
    JOIN receta_detalle rd ON rd.id_receta = rc.id_receta
    JOIN insumo i ON i.id_insumo = rd.id_insumo
   WHERE rc.id_producto = p_id_producto;
  RETURN v_costo;
END $$

-- Margen de utilidad de un producto = precio_venta - costo de su receta.
-- Demuestra: función que reutiliza otra función.
DROP FUNCTION IF EXISTS fn_margen_producto $$
CREATE FUNCTION fn_margen_producto(p_id_producto INT)
RETURNS DECIMAL(12,2)
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_precio DECIMAL(12,2);
  SELECT precio_venta INTO v_precio FROM producto WHERE id_producto = p_id_producto;
  RETURN COALESCE(v_precio, 0) - fn_costo_receta(p_id_producto);
END $$

-- Total vendido (ingreso) de un producto en todas las ventas registradas.
-- Demuestra: función con subconsulta/agregación.
DROP FUNCTION IF EXISTS fn_total_vendido_producto $$
CREATE FUNCTION fn_total_vendido_producto(p_id_producto INT)
RETURNS DECIMAL(12,2)
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_total DECIMAL(12,2);
  SELECT COALESCE(SUM(vd.subtotal), 0)
    INTO v_total
    FROM venta_detalle vd
    JOIN venta v ON v.id_venta = vd.id_venta
   WHERE vd.id_producto = p_id_producto
     AND v.estado = 'REGISTRADA';
  RETURN v_total;
END $$

-- Etiqueta de estado de stock de un insumo (concatenación de texto).
-- Demuestra: función con CONCAT y lógica condicional.
DROP FUNCTION IF EXISTS fn_estado_stock $$
CREATE FUNCTION fn_estado_stock(p_id_insumo INT)
RETURNS VARCHAR(120)
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_stock DECIMAL(12,3);
  DECLARE v_min DECIMAL(12,3);
  DECLARE v_nombre VARCHAR(120);
  SELECT nombre, stock_actual, stock_minimo
    INTO v_nombre, v_stock, v_min
    FROM insumo WHERE id_insumo = p_id_insumo;
  RETURN CONCAT(v_nombre, ': ',
    CASE WHEN v_stock <= v_min THEN 'REPONER (bajo mínimo)' ELSE 'OK' END,
    ' [', FORMAT(v_stock, 2), ' / mín ', FORMAT(v_min, 2), ']');
END $$

-- Nombre completo del rol de un usuario (concatenación con JOIN).
DROP FUNCTION IF EXISTS fn_usuario_rol $$
CREATE FUNCTION fn_usuario_rol(p_id_usuario INT)
RETURNS VARCHAR(160)
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_txt VARCHAR(160);
  SELECT CONCAT(u.nombre, ' (', r.nombre, ')')
    INTO v_txt
    FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
   WHERE u.id_usuario = p_id_usuario;
  RETURN v_txt;
END $$

DELIMITER ;

-- Función: unidades vendidas de un producto (en ventas registradas).
DROP FUNCTION IF EXISTS fn_unidades_vendidas;
DELIMITER $$
CREATE FUNCTION fn_unidades_vendidas(p_id_producto INT)
RETURNS INT
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_u INT;
  SELECT COALESCE(SUM(vd.cantidad), 0) INTO v_u
    FROM venta_detalle vd
    JOIN venta v ON v.id_venta = vd.id_venta
   WHERE vd.id_producto = p_id_producto AND v.estado = 'REGISTRADA';
  RETURN v_u;
END $$
DELIMITER ;

-- Vista que usa las funciones: rentabilidad por producto.
--   costo_receta   = costo de insumos por 1 unidad
--   margen         = precio_venta - costo_receta (ganancia por unidad)
--   unidades       = cuántas unidades se han vendido (histórico)
--   ingreso_ventas = facturación histórica del producto (suma de subtotales, sin IVA)
--   ganancia_estimada = margen * unidades vendidas
CREATE OR REPLACE VIEW v_rentabilidad_producto AS
SELECT p.id_producto,
       p.nombre,
       p.precio_venta,
       fn_costo_receta(p.id_producto)           AS costo_receta,
       fn_margen_producto(p.id_producto)        AS margen,
       fn_unidades_vendidas(p.id_producto)      AS unidades_vendidas,
       fn_total_vendido_producto(p.id_producto) AS ingreso_ventas,
       fn_margen_producto(p.id_producto) * fn_unidades_vendidas(p.id_producto) AS ganancia_estimada
  FROM producto p
 ORDER BY ganancia_estimada DESC;