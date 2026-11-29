-- =====================================================================
-- 03_seed.sql
-- Datos de ejemplo en español para la demostración.
-- Credenciales (usuario / contraseña):
--   admin   / admin123    (Administrador)
--   gerente / gerente123  (Gerente de inventario)
--   cajero  / cajero123    (Cajero/Mesero)
-- =====================================================================

SET NAMES utf8mb4;

-- Tasa de IVA (19%)
INSERT INTO configuracion (clave, valor) VALUES ('tasa_iva', '0.19')
  ON DUPLICATE KEY UPDATE valor = VALUES(valor);

-- Roles
INSERT INTO rol (id_rol, nombre) VALUES
  (1, 'Administrador'),
  (2, 'Gerente_De_Inventario'),
  (3, 'Cajero_Mesero');

-- Usuarios (hashes bcrypt de las contraseñas indicadas arriba)
INSERT INTO usuario (nombre, usuario, password_hash, id_rol, activo) VALUES
  ('Ana Administradora', 'admin',   '$2a$10$ecWmtNAVpEQK1/y6oHkkAOTgsNnoURvklX5mEztUwMCq/gYzYWkJO', 1, TRUE),
  ('Gerardo Gerente',    'gerente', '$2a$10$v8XQb4PQ6G38xc8mOXcqNORWOGWzIZKCySCRCalftd9/3MWJJE/2G', 2, TRUE),
  ('Carla Cajera',       'cajero',  '$2a$10$yRv9cVNCRPDhYxk0khY5EeKV4wIuKA8saZ2uqhLsaotyQ4.c7uYd.', 3, TRUE);

-- Unidades de medida
INSERT INTO unidad_medida (id_unidad, nombre, abreviatura) VALUES
  (1, 'Gramo', 'g'),
  (2, 'Mililitro', 'ml'),
  (3, 'Unidad', 'u');

-- Categorías de insumo
INSERT INTO categoria_insumo (id_categoria, nombre) VALUES
  (1, 'Abarrotes'),
  (2, 'Lácteos'),
  (3, 'Carnes'),
  (4, 'Verduras'),
  (5, 'Bebidas');

-- Insumos (stock_actual, stock_minimo en la unidad indicada)
INSERT INTO insumo (id_insumo, nombre, id_categoria, id_unidad, stock_actual, stock_minimo, costo_unitario) VALUES
  (1, 'Harina de trigo',    1, 1, 20000, 5000, 0.004),
  (2, 'Arroz',              1, 1, 15000, 4000, 0.003),
  (3, 'Queso mozzarella',   2, 1, 8000,  2000, 0.030),
  (4, 'Leche',              2, 2, 12000, 3000, 0.002),
  (5, 'Carne de res molida',3, 1, 10000, 2500, 0.045),
  (6, 'Pechuga de pollo',   3, 1, 9000,  2500, 0.038),
  (7, 'Tomate',             4, 1, 6000,  1500, 0.006),
  (8, 'Lechuga',            4, 3, 40,    10,   0.800),
  (9, 'Gaseosa (lata)',     5, 3, 120,   30,   1.200),
  (10,'Aceite',             1, 2, 10000, 2000, 0.005);

-- Proveedores
INSERT INTO proveedor (id_proveedor, nombre, telefono) VALUES
  (1, 'Distribuidora La Despensa', '3001112233'),
  (2, 'Lácteos del Valle',          '3004445566'),
  (3, 'Carnes Premium',             '3007778899');

-- Mesas
INSERT INTO mesa (id_mesa, nombre) VALUES
  (1, 'Mesa 1'), (2, 'Mesa 2'), (3, 'Mesa 3'), (4, 'Mesa 4'), (5, 'Barra');

-- Clientes de ejemplo
INSERT INTO cliente (id_cliente, nombre, telefono) VALUES
  (1, 'Cliente Ocasional', NULL),
  (2, 'Juan Pérez', '3010001122');

-- Categorías de producto
INSERT INTO categoria_producto (id_categoria, nombre) VALUES
  (1, 'Platos fuertes'),
  (2, 'Entradas'),
  (3, 'Bebidas');

-- Productos del menú
INSERT INTO producto (id_producto, nombre, id_categoria, precio_venta, disponible) VALUES
  (1, 'Pizza Margarita',      1, 25000, TRUE),
  (2, 'Hamburguesa Clásica',  1, 18000, TRUE),
  (3, 'Pollo a la plancha',   1, 22000, TRUE),
  (4, 'Ensalada César',       2, 14000, TRUE),
  (5, 'Arroz con pollo',      1, 16000, TRUE),
  (6, 'Gaseosa',              3, 4000,  TRUE);

-- Recetas (una por producto)
INSERT INTO receta (id_receta, id_producto) VALUES
  (1, 1), (2, 2), (3, 3), (4, 4), (5, 5), (6, 6);

-- Detalle de recetas (insumo y cantidad consumida por unidad de producto)
-- Pizza Margarita: harina, queso, tomate
INSERT INTO receta_detalle (id_receta, id_insumo, cantidad) VALUES
  (1, 1, 250), (1, 3, 150), (1, 7, 100);
-- Hamburguesa Clásica: carne, harina (pan), tomate, lechuga
INSERT INTO receta_detalle (id_receta, id_insumo, cantidad) VALUES
  (2, 5, 180), (2, 1, 120), (2, 7, 50), (2, 8, 1);
-- Pollo a la plancha: pollo, aceite
INSERT INTO receta_detalle (id_receta, id_insumo, cantidad) VALUES
  (3, 6, 250), (3, 10, 20);
-- Ensalada César: lechuga, queso, pollo
INSERT INTO receta_detalle (id_receta, id_insumo, cantidad) VALUES
  (4, 8, 1), (4, 3, 60), (4, 6, 120);
-- Arroz con pollo: arroz, pollo, aceite
INSERT INTO receta_detalle (id_receta, id_insumo, cantidad) VALUES
  (5, 2, 200), (5, 6, 150), (5, 10, 15);
-- Gaseosa: 1 lata
INSERT INTO receta_detalle (id_receta, id_insumo, cantidad) VALUES
  (6, 9, 1);