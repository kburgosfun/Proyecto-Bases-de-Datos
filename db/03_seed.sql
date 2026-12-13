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
-- costo_unitario en pesos colombianos por unidad base (gramo, ml o unidad),
-- con valores realistas de mercado para que los márgenes sean creíbles.
INSERT INTO insumo (id_insumo, nombre, id_categoria, id_unidad, stock_actual, stock_minimo, costo_unitario) VALUES
  (1, 'Harina de trigo',    1, 1, 20000, 5000, 3.00),   -- ~$3.000/kg
  (2, 'Arroz',              1, 1, 15000, 4000, 4.00),   -- ~$4.000/kg
  (3, 'Queso mozzarella',   2, 1, 8000,  2000, 22.00),  -- ~$22.000/kg
  (4, 'Leche',              2, 2, 12000, 3000, 3.50),   -- ~$3.500/litro
  (5, 'Carne de res molida',3, 1, 10000, 2500, 28.00),  -- ~$28.000/kg
  (6, 'Pechuga de pollo',   3, 1, 9000,  2500, 18.00),  -- ~$18.000/kg
  (7, 'Tomate',             4, 1, 6000,  1500, 4.50),   -- ~$4.500/kg
  (8, 'Lechuga',            4, 3, 40,    10,   1800.00),-- ~$1.800/unidad
  (9, 'Gaseosa (lata)',     5, 3, 120,   30,   1800.00),-- ~$1.800/lata
  (10,'Aceite',             1, 2, 10000, 2000, 9.00);   -- ~$9.000/litro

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
  (1, 'Juan Pérez',      '3010001122'),
  (2, 'Laura Martínez',  '3115550011'),
  (3, 'Andrés Gómez',    '3124448899');

-- Categorías de producto
INSERT INTO categoria_producto (id_categoria, nombre) VALUES
  (1, 'Platos fuertes'),
  (2, 'Entradas'),
  (3, 'Bebidas');

-- Productos del menú (con descripción e imagen)
INSERT INTO producto (id_producto, nombre, id_categoria, precio_venta, disponible, descripcion, imagen_url) VALUES
  (1, 'Pizza Margarita',      1, 25000, TRUE, 'Masa artesanal, salsa de tomate, mozzarella y albahaca fresca.', '/platos/pizza-margarita.png'),
  (2, 'Hamburguesa Clásica',  1, 18000, TRUE, 'Carne de res, pan con sésamo, queso, tomate y lechuga.',        '/platos/hamburguesa-clasica.png'),
  (3, 'Pollo a la plancha',   1, 22000, TRUE, 'Pechuga de pollo a la parrilla con verduras salteadas.',         '/platos/pollo-plancha.png'),
  (4, 'Ensalada César',       2, 14000, TRUE, 'Lechuga fresca, pollo a la parrilla, queso y aderezo César.',    '/platos/ensalada-cesar.png'),
  (5, 'Arroz con pollo',      1, 16000, TRUE, 'Arroz especiado con pollo y verduras.',                          '/platos/arroz-con-pollo.png'),
  (6, 'Gaseosa',              3, 4000,  TRUE, 'Refresco de cola bien frío.',                                    '/platos/gaseosa.png');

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

-- =====================================================================
-- Ventas históricas de ejemplo (para poblar reportes y gráficas).
-- Nota didáctica: estas ventas se insertan como registros históricos con
-- fechas pasadas para tener datos en los reportes. No generan movimientos
-- de inventario (el stock inicial de los insumos ya está fijado arriba);
-- las ventas NUEVAS hechas desde la aplicación sí descuentan insumos vía
-- el procedimiento sp_registrar_venta y los triggers.
-- Montos calculados con IVA 19%: total = (subtotal - descuento) * 1.19
-- =====================================================================

-- Cabeceras de venta repartidas en los últimos días (id_usuario 3 = cajero).
-- Algunas se asocian a clientes registrados (1,2,3) y otras son anónimas (NULL),
-- para poblar el reporte de "clientes más fieles".
INSERT INTO venta (id_usuario, id_mesa, id_cliente, fecha, subtotal, descuento, iva, total, estado) VALUES
  (3, 1, 1,    DATE_SUB(NOW(), INTERVAL 12 DAY), 25000, 0,    4750.00, 29750.00, 'REGISTRADA'),
  (3, 2, 2,    DATE_SUB(NOW(), INTERVAL 12 DAY), 22000, 0,    4180.00, 26180.00, 'REGISTRADA'),
  (3, 3, 1,    DATE_SUB(NOW(), INTERVAL 10 DAY), 36000, 2000, 6460.00, 40460.00, 'REGISTRADA'),
  (3, 1, NULL, DATE_SUB(NOW(), INTERVAL 9  DAY), 18000, 0,    3420.00, 21420.00, 'REGISTRADA'),
  (3, 4, 3,    DATE_SUB(NOW(), INTERVAL 8  DAY), 50000, 5000, 8550.00, 53550.00, 'REGISTRADA'),
  (3, 2, 2,    DATE_SUB(NOW(), INTERVAL 7  DAY), 14000, 0,    2660.00, 16660.00, 'REGISTRADA'),
  (3, 5, NULL, DATE_SUB(NOW(), INTERVAL 6  DAY), 8000,  0,    1520.00, 9520.00,  'REGISTRADA'),
  (3, 1, 1,    DATE_SUB(NOW(), INTERVAL 5  DAY), 41000, 0,    7790.00, 48790.00, 'REGISTRADA'),
  (3, 3, 3,    DATE_SUB(NOW(), INTERVAL 4  DAY), 22000, 0,    4180.00, 26180.00, 'REGISTRADA'),
  (3, 2, 2,    DATE_SUB(NOW(), INTERVAL 3  DAY), 30000, 0,    5700.00, 35700.00, 'REGISTRADA'),
  (3, 4, NULL, DATE_SUB(NOW(), INTERVAL 2  DAY), 16000, 0,    3040.00, 19040.00, 'REGISTRADA'),
  (3, 1, 1,    DATE_SUB(NOW(), INTERVAL 1  DAY), 47000, 2000, 8550.00, 53550.00, 'REGISTRADA'),
  (3, 5, NULL, NOW(),                             25000, 0,    4750.00, 29750.00, 'REGISTRADA');

-- Renglones de esas ventas (producto y cantidad; precio_unitario del seed).
-- id_venta 1..13 corresponden a las cabeceras anteriores (BD recién creada).
-- (los subtotales de los renglones suman exactamente el subtotal de su venta)
INSERT INTO venta_detalle (id_venta, id_producto, cantidad, precio_unitario, subtotal) VALUES
  (1, 1, 1, 25000, 25000),                                             -- 25000
  (2, 3, 1, 22000, 22000),                                             -- 22000
  (3, 2, 2, 18000, 36000),                                             -- 36000
  (4, 2, 1, 18000, 18000),                                             -- 18000
  (5, 1, 2, 25000, 50000),                                             -- 50000
  (6, 4, 1, 14000, 14000),                                             -- 14000
  (7, 6, 2, 4000, 8000),                                               -- 8000
  (8, 1, 1, 25000, 25000), (8, 6, 4, 4000, 16000),                     -- 41000
  (9, 3, 1, 22000, 22000),                                             -- 22000
  (10, 2, 1, 18000, 18000), (10, 6, 3, 4000, 12000),                   -- 30000
  (11, 5, 1, 16000, 16000),                                            -- 16000
  (12, 1, 1, 25000, 25000), (12, 3, 1, 22000, 22000),                  -- 47000
  (13, 1, 1, 25000, 25000);                                            -- 25000
