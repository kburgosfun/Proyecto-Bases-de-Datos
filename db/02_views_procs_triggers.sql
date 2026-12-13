-- =====================================================================
-- 02_views_procs_triggers.sql
-- Objetos programados: configuración de IVA, triggers, procedimientos y vistas.
-- La lógica de negocio crítica vive aquí (MySQL 8.0).
-- =====================================================================

SET NAMES utf8mb4;

-- ------------------------- Configuración de IVA -------------------------
-- Tasa de IVA configurable (ej. 0.19 = 19%). Semilla por si el seed no la define.
INSERT INTO configuracion (clave, valor) VALUES ('tasa_iva', '0.19')
  ON DUPLICATE KEY UPDATE valor = valor;

DELIMITER $$

-- =====================================================================
-- TRIGGERS DE MOVIMIENTO DE INVENTARIO
-- BEFORE INSERT: calcula stock_resultante (no puede modificar la fila en AFTER).
-- AFTER  INSERT: aplica el nuevo stock al maestro insumo.
-- =====================================================================

CREATE TRIGGER trg_mov_before_insert
BEFORE INSERT ON movimiento_inventario
FOR EACH ROW
BEGIN
  DECLARE v_stock DECIMAL(12,3);
  DECLARE v_delta DECIMAL(12,3);

  -- Bloquea lógicamente la fila del insumo leyendo su stock vigente.
  SELECT stock_actual INTO v_stock FROM insumo WHERE id_insumo = NEW.id_insumo FOR UPDATE;

  IF v_stock IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El insumo no existe';
  END IF;

  -- Determina el signo del movimiento sobre el stock.
  IF NEW.tipo = 'ENTRADA' THEN
    SET v_delta = NEW.cantidad;
  ELSEIF NEW.tipo = 'SALIDA' THEN
    SET v_delta = -NEW.cantidad;
  ELSE -- AJUSTE
    IF NEW.signo = '+' THEN
      SET v_delta = NEW.cantidad;
    ELSE
      SET v_delta = -NEW.cantidad;
    END IF;
  END IF;

  SET NEW.stock_resultante = v_stock + v_delta;

  IF NEW.stock_resultante < 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Stock insuficiente: el movimiento dejaría el inventario en negativo';
  END IF;
END$$

CREATE TRIGGER trg_mov_after_insert
AFTER INSERT ON movimiento_inventario
FOR EACH ROW
BEGIN
  UPDATE insumo SET stock_actual = NEW.stock_resultante WHERE id_insumo = NEW.id_insumo;
END$$

-- =====================================================================
-- PROCEDIMIENTO: sp_registrar_compra
-- Transaccional. Inserta compra, genera movimientos ENTRADA por cada renglón
-- (los triggers suben el stock) y actualiza el total de la compra.
-- p_renglones: JSON array [{ "id_insumo":1, "cantidad":10, "costo_unitario":2.0 }, ...]
-- =====================================================================

CREATE PROCEDURE sp_registrar_compra(
  IN  p_id_proveedor INT,
  IN  p_id_usuario   INT,
  IN  p_renglones    JSON,
  OUT p_id_compra    INT
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

    INSERT INTO compra (id_proveedor, id_usuario, total)
    VALUES (p_id_proveedor, p_id_usuario, 0);
    SET p_id_compra = LAST_INSERT_ID();

    INSERT INTO movimiento_inventario (id_insumo, tipo, cantidad, id_usuario, id_compra, motivo)
    SELECT r.id_insumo, 'ENTRADA', r.cantidad, p_id_usuario, p_id_compra, 'Compra'
      FROM JSON_TABLE(p_renglones, '$[*]'
             COLUMNS (
               id_insumo      INT           PATH '$.id_insumo',
               cantidad       DECIMAL(12,3) PATH '$.cantidad',
               costo_unitario DECIMAL(12,2) PATH '$.costo_unitario'
             )) AS r;

    UPDATE compra
       SET total = (
         SELECT COALESCE(SUM(r.cantidad * r.costo_unitario), 0)
           FROM JSON_TABLE(p_renglones, '$[*]'
                  COLUMNS (
                    cantidad       DECIMAL(12,3) PATH '$.cantidad',
                    costo_unitario DECIMAL(12,2) PATH '$.costo_unitario'
                  )) AS r
       )
     WHERE id_compra = p_id_compra;

  COMMIT;
END$$

-- =====================================================================
-- PROCEDIMIENTO: sp_registrar_venta
-- Transaccional. Inserta venta y detalle (precio leído de producto),
-- genera movimientos SALIDA según receta (los triggers bajan el stock y
-- rechazan si quedaría negativo), y calcula subtotal -> descuento -> IVA.
-- p_renglones: JSON array [{ "id_producto":7, "cantidad":2 }, ...]
-- =====================================================================

CREATE PROCEDURE sp_registrar_venta(
  IN  p_id_usuario INT,
  IN  p_id_mesa    INT,
  IN  p_id_cliente INT,
  IN  p_descuento  DECIMAL(12,2),
  IN  p_renglones  JSON,
  OUT p_id_venta   INT
)
BEGIN
  DECLARE v_subtotal DECIMAL(12,2);
  DECLARE v_base     DECIMAL(12,2);
  DECLARE v_iva      DECIMAL(12,2);
  DECLARE v_tasa     DECIMAL(6,4);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

    -- Cabecera provisional
    INSERT INTO venta (id_usuario, id_mesa, id_cliente, subtotal, descuento, iva, total)
    VALUES (p_id_usuario, p_id_mesa, p_id_cliente, 0, p_descuento, 0, 0);
    SET p_id_venta = LAST_INSERT_ID();

    -- Renglones de venta con precio leído de producto (no se confía en el cliente)
    INSERT INTO venta_detalle (id_venta, id_producto, cantidad, precio_unitario, subtotal)
    SELECT p_id_venta, r.id_producto, r.cantidad, p.precio_venta, p.precio_venta * r.cantidad
      FROM JSON_TABLE(p_renglones, '$[*]'
             COLUMNS (
               id_producto INT PATH '$.id_producto',
               cantidad    INT PATH '$.cantidad'
             )) AS r
      JOIN producto p ON p.id_producto = r.id_producto;

    -- Consumo de insumos según la receta de cada producto vendido.
    INSERT INTO movimiento_inventario (id_insumo, tipo, cantidad, id_usuario, id_venta, motivo)
    SELECT rd.id_insumo, 'SALIDA', rd.cantidad * vd.cantidad, p_id_usuario, p_id_venta, 'Venta'
      FROM venta_detalle vd
      JOIN receta rc ON rc.id_producto = vd.id_producto
      JOIN receta_detalle rd ON rd.id_receta = rc.id_receta
     WHERE vd.id_venta = p_id_venta;

    -- Cálculo de montos: subtotal -> descuento -> IVA.
    SELECT CAST(valor AS DECIMAL(6,4)) INTO v_tasa FROM configuracion WHERE clave = 'tasa_iva';
    IF v_tasa IS NULL THEN SET v_tasa = 0; END IF;

    SELECT COALESCE(SUM(subtotal), 0) INTO v_subtotal
      FROM venta_detalle WHERE id_venta = p_id_venta;

    IF p_descuento > v_subtotal THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El descuento no puede superar el subtotal';
    END IF;

    SET v_base = v_subtotal - p_descuento;
    SET v_iva  = ROUND(v_base * v_tasa, 2);

    UPDATE venta
       SET subtotal = v_subtotal, iva = v_iva, total = v_base + v_iva
     WHERE id_venta = p_id_venta;

  COMMIT;
END$$

-- =====================================================================
-- PROCEDIMIENTO: sp_anular_venta
-- Transaccional. Marca una venta como ANULADA y DEVUELVE al inventario los
-- insumos que había consumido, generando movimientos de ENTRADA inversos.
-- Demuestra: procedimiento con validación de estado y reversa de inventario.
-- =====================================================================

CREATE PROCEDURE sp_anular_venta(
  IN p_id_venta   INT,
  IN p_id_usuario INT
)
BEGIN
  DECLARE v_estado VARCHAR(20);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

    SELECT estado INTO v_estado FROM venta WHERE id_venta = p_id_venta FOR UPDATE;

    IF v_estado IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La venta no existe';
    END IF;
    IF v_estado = 'ANULADA' THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La venta ya estaba anulada';
    END IF;

    -- Devuelve al stock los insumos que consumió la venta (ENTRADA inversa).
    INSERT INTO movimiento_inventario (id_insumo, tipo, cantidad, id_usuario, id_venta, motivo)
    SELECT m.id_insumo, 'ENTRADA', m.cantidad, p_id_usuario, p_id_venta, 'Anulación de venta'
      FROM movimiento_inventario m
     WHERE m.id_venta = p_id_venta AND m.tipo = 'SALIDA';

    UPDATE venta SET estado = 'ANULADA' WHERE id_venta = p_id_venta;

  COMMIT;
END$$

-- =====================================================================
-- PROCEDIMIENTO: sp_eliminar_producto
-- Elimina un producto de forma segura:
--  - Si NO tiene ventas asociadas: borra su receta (detalle + cabecera) y el
--    producto físicamente.
--  - Si SÍ tiene ventas: no se puede borrar (rompería el historial), así que
--    lo marca como no disponible (borrado lógico).
-- Devuelve en p_accion: 'ELIMINADO' o 'DESACTIVADO'.
-- =====================================================================
CREATE PROCEDURE sp_eliminar_producto(
  IN  p_id_producto INT,
  OUT p_accion      VARCHAR(20)
)
BEGIN
  DECLARE v_existe INT;
  DECLARE v_ventas INT;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

    SELECT COUNT(*) INTO v_existe FROM producto WHERE id_producto = p_id_producto;
    IF v_existe = 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El producto no existe';
    END IF;

    SELECT COUNT(*) INTO v_ventas
      FROM venta_detalle WHERE id_producto = p_id_producto;

    IF v_ventas > 0 THEN
      -- Tiene historial de ventas: no se borra, se desactiva.
      UPDATE producto SET disponible = FALSE WHERE id_producto = p_id_producto;
      SET p_accion = 'DESACTIVADO';
    ELSE
      -- Sin ventas: se elimina junto con su receta.
      DELETE rd FROM receta_detalle rd
        JOIN receta r ON r.id_receta = rd.id_receta
       WHERE r.id_producto = p_id_producto;
      DELETE FROM receta WHERE id_producto = p_id_producto;
      DELETE FROM producto WHERE id_producto = p_id_producto;
      SET p_accion = 'ELIMINADO';
    END IF;

  COMMIT;
END$$

DELIMITER ;

-- =====================================================================
-- VISTAS DE REPORTE
-- =====================================================================

CREATE OR REPLACE VIEW v_inventario_actual AS
SELECT i.id_insumo,
       i.nombre,
       ci.nombre AS categoria,
       um.abreviatura AS unidad,
       i.stock_actual,
       i.stock_minimo,
       (i.stock_actual <= i.stock_minimo) AS necesita_reposicion
  FROM insumo i
  JOIN categoria_insumo ci ON ci.id_categoria = i.id_categoria
  JOIN unidad_medida um ON um.id_unidad = i.id_unidad
 WHERE i.activo = TRUE;

CREATE OR REPLACE VIEW v_kardex AS
SELECT m.id_movimiento,
       i.nombre AS insumo,
       m.tipo,
       m.signo,
       m.cantidad,
       m.stock_resultante,
       u.nombre AS usuario,
       m.fecha,
       m.motivo
  FROM movimiento_inventario m
  JOIN insumo i ON i.id_insumo = m.id_insumo
  JOIN usuario u ON u.id_usuario = m.id_usuario
 ORDER BY m.fecha, m.id_movimiento;

CREATE OR REPLACE VIEW v_ventas_dia AS
SELECT v.id_venta,
       v.fecha,
       u.nombre AS cajero,
       v.subtotal,
       v.descuento,
       v.iva,
       v.total,
       v.estado
  FROM venta v
  JOIN usuario u ON u.id_usuario = v.id_usuario
 WHERE DATE(v.fecha) = CURDATE();

CREATE OR REPLACE VIEW v_productos_mas_vendidos AS
SELECT p.id_producto,
       p.nombre,
       SUM(vd.cantidad) AS total_vendido,
       SUM(vd.subtotal) AS ingreso_total
  FROM venta_detalle vd
  JOIN producto p ON p.id_producto = vd.id_producto
  JOIN venta v ON v.id_venta = vd.id_venta
 WHERE v.estado = 'REGISTRADA'
 GROUP BY p.id_producto, p.nombre
 ORDER BY total_vendido DESC;