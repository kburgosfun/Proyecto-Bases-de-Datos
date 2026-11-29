-- =====================================================================
-- 05_admin.sql
-- Administración de la base de datos: usuarios, roles y privilegios
-- NATIVOS de MySQL 8.0 (distintos de la tabla de aplicación `usuario`/`rol`).
-- Demuestra: CREATE ROLE, CREATE USER, GRANT, gestión de privilegios.
-- =====================================================================

-- --------------------------- ROLES (MySQL) ---------------------------
CREATE ROLE IF NOT EXISTS 'rol_admin', 'rol_gerente', 'rol_cajero';

-- rol_admin: control total sobre el esquema de la aplicación.
GRANT ALL PRIVILEGES ON inventario_pos.* TO 'rol_admin';

-- rol_gerente: gestiona inventario, compras, productos y recetas; consulta todo.
-- Puede leer todo y escribir en las tablas de inventario/catálogo; ejecuta procedimientos/funciones.
GRANT SELECT ON inventario_pos.* TO 'rol_gerente';
GRANT INSERT, UPDATE, DELETE ON inventario_pos.insumo            TO 'rol_gerente';
GRANT INSERT, UPDATE, DELETE ON inventario_pos.categoria_insumo  TO 'rol_gerente';
GRANT INSERT, UPDATE, DELETE ON inventario_pos.unidad_medida     TO 'rol_gerente';
GRANT INSERT, UPDATE, DELETE ON inventario_pos.proveedor         TO 'rol_gerente';
GRANT INSERT, UPDATE, DELETE ON inventario_pos.producto          TO 'rol_gerente';
GRANT INSERT, UPDATE, DELETE ON inventario_pos.categoria_producto TO 'rol_gerente';
GRANT INSERT, UPDATE, DELETE ON inventario_pos.receta            TO 'rol_gerente';
GRANT INSERT, UPDATE, DELETE ON inventario_pos.receta_detalle    TO 'rol_gerente';
GRANT INSERT              ON inventario_pos.compra               TO 'rol_gerente';
GRANT INSERT              ON inventario_pos.movimiento_inventario TO 'rol_gerente';
GRANT EXECUTE ON inventario_pos.* TO 'rol_gerente';

-- rol_cajero: registra ventas y consulta productos/reportes. No toca inventario maestro.
GRANT SELECT ON inventario_pos.producto        TO 'rol_cajero';
GRANT SELECT ON inventario_pos.v_inventario_actual TO 'rol_cajero';
GRANT SELECT ON inventario_pos.v_ventas_dia    TO 'rol_cajero';
GRANT SELECT ON inventario_pos.v_productos_mas_vendidos TO 'rol_cajero';
GRANT SELECT ON inventario_pos.mesa            TO 'rol_cajero';
GRANT SELECT ON inventario_pos.cliente         TO 'rol_cajero';
GRANT INSERT ON inventario_pos.venta           TO 'rol_cajero';
GRANT INSERT ON inventario_pos.venta_detalle   TO 'rol_cajero';
GRANT INSERT ON inventario_pos.movimiento_inventario TO 'rol_cajero';
GRANT EXECUTE ON PROCEDURE inventario_pos.sp_registrar_venta TO 'rol_cajero';

-- --------------------------- USUARIOS (MySQL) ---------------------------
-- Usuarios nativos de MySQL para demostrar autenticación y privilegios a nivel BD.
-- (La aplicación usa su propio pool con el usuario root; estos usuarios muestran
--  el modelo de seguridad de la base de datos para la evaluación de la materia.)
CREATE USER IF NOT EXISTS 'gs_admin'@'%'   IDENTIFIED BY 'Admin#2024';
CREATE USER IF NOT EXISTS 'gs_gerente'@'%' IDENTIFIED BY 'Gerente#2024';
CREATE USER IF NOT EXISTS 'gs_cajero'@'%'  IDENTIFIED BY 'Cajero#2024';

-- Asignación de roles a usuarios.
GRANT 'rol_admin'   TO 'gs_admin'@'%';
GRANT 'rol_gerente' TO 'gs_gerente'@'%';
GRANT 'rol_cajero'  TO 'gs_cajero'@'%';

-- Activar el rol por defecto al conectarse.
SET DEFAULT ROLE ALL TO 'gs_admin'@'%', 'gs_gerente'@'%', 'gs_cajero'@'%';

FLUSH PRIVILEGES;

-- Consulta de verificación (útil en la demo):
-- SHOW GRANTS FOR 'gs_gerente'@'%' USING 'rol_gerente';