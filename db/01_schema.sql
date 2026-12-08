-- =====================================================================
-- 01_schema.sql
-- Esquema de la base de datos: tablas, claves, restricciones.
-- Sistema Integral de Inventario + POS para Restaurante.
-- Motor InnoDB, charset utf8mb4. MySQL 8.0.
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------- Catálogos y seguridad -------------------------

CREATE TABLE rol (
  id_rol INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE usuario (
  id_usuario INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(100) NOT NULL,
  usuario VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  id_rol INT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_usuario_rol FOREIGN KEY (id_rol)
    REFERENCES rol(id_rol) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE categoria_insumo (
  id_categoria INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE unidad_medida (
  id_unidad INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(40) NOT NULL,
  abreviatura VARCHAR(10) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------- Inventario -------------------------

CREATE TABLE insumo (
  id_insumo INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  id_categoria INT NOT NULL,
  id_unidad INT NOT NULL,
  stock_actual   DECIMAL(12,3) NOT NULL DEFAULT 0,
  stock_minimo   DECIMAL(12,3) NOT NULL DEFAULT 0,
  costo_unitario DECIMAL(12,2) NOT NULL DEFAULT 0,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_insumo_categoria FOREIGN KEY (id_categoria)
    REFERENCES categoria_insumo(id_categoria) ON DELETE RESTRICT,
  CONSTRAINT fk_insumo_unidad FOREIGN KEY (id_unidad)
    REFERENCES unidad_medida(id_unidad) ON DELETE RESTRICT,
  CONSTRAINT chk_insumo_stock_actual   CHECK (stock_actual   >= 0),
  CONSTRAINT chk_insumo_stock_minimo   CHECK (stock_minimo   >= 0),
  CONSTRAINT chk_insumo_costo_unitario CHECK (costo_unitario >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE proveedor (
  id_proveedor INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  telefono VARCHAR(30)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE compra (
  id_compra INT PRIMARY KEY AUTO_INCREMENT,
  id_proveedor INT NOT NULL,
  id_usuario INT NOT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total DECIMAL(12,2) NOT NULL DEFAULT 0,
  CONSTRAINT fk_compra_proveedor FOREIGN KEY (id_proveedor)
    REFERENCES proveedor(id_proveedor) ON DELETE RESTRICT,
  CONSTRAINT fk_compra_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario(id_usuario) ON DELETE RESTRICT,
  CONSTRAINT chk_compra_total CHECK (total >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Nota: movimiento_inventario referencia venta y compra; venta se crea
-- más abajo, por lo que la FK a venta se añade con ALTER al final.
CREATE TABLE movimiento_inventario (
  id_movimiento INT PRIMARY KEY AUTO_INCREMENT,
  id_insumo INT NOT NULL,
  tipo ENUM('ENTRADA','SALIDA','AJUSTE') NOT NULL,
  signo ENUM('+','-') NULL,
  cantidad DECIMAL(12,3) NOT NULL,
  stock_resultante DECIMAL(12,3) NOT NULL,
  id_usuario INT NOT NULL,
  id_venta INT NULL,
  id_compra INT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  motivo VARCHAR(200),
  CONSTRAINT fk_mov_insumo FOREIGN KEY (id_insumo)
    REFERENCES insumo(id_insumo) ON DELETE RESTRICT,
  CONSTRAINT fk_mov_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario(id_usuario) ON DELETE RESTRICT,
  CONSTRAINT fk_mov_compra FOREIGN KEY (id_compra)
    REFERENCES compra(id_compra) ON DELETE RESTRICT,
  CONSTRAINT chk_mov_cantidad CHECK (cantidad > 0),
  -- signo obligatorio sólo para AJUSTE, nulo en los demás tipos
  CONSTRAINT chk_mov_signo CHECK (
    (tipo = 'AJUSTE' AND signo IS NOT NULL) OR
    (tipo <> 'AJUSTE' AND signo IS NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------- Productos, recetas, ventas -------------------------

CREATE TABLE categoria_producto (
  id_categoria INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE producto (
  id_producto INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  id_categoria INT NOT NULL,
  precio_venta DECIMAL(12,2) NOT NULL,
  disponible BOOLEAN NOT NULL DEFAULT TRUE,
  descripcion VARCHAR(255) NULL,
  imagen_url VARCHAR(255) NULL,
  CONSTRAINT fk_producto_categoria FOREIGN KEY (id_categoria)
    REFERENCES categoria_producto(id_categoria) ON DELETE RESTRICT,
  CONSTRAINT chk_producto_precio CHECK (precio_venta > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE receta (
  id_receta INT PRIMARY KEY AUTO_INCREMENT,
  id_producto INT NOT NULL UNIQUE,
  CONSTRAINT fk_receta_producto FOREIGN KEY (id_producto)
    REFERENCES producto(id_producto) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE receta_detalle (
  id_receta_detalle INT PRIMARY KEY AUTO_INCREMENT,
  id_receta INT NOT NULL,
  id_insumo INT NOT NULL,
  cantidad DECIMAL(12,3) NOT NULL,
  CONSTRAINT fk_rd_receta FOREIGN KEY (id_receta)
    REFERENCES receta(id_receta) ON DELETE RESTRICT,
  CONSTRAINT fk_rd_insumo FOREIGN KEY (id_insumo)
    REFERENCES insumo(id_insumo) ON DELETE RESTRICT,
  CONSTRAINT chk_rd_cantidad CHECK (cantidad > 0),
  CONSTRAINT uq_rd_receta_insumo UNIQUE (id_receta, id_insumo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE cliente (
  id_cliente INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  telefono VARCHAR(30)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE mesa (
  id_mesa INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE venta (
  id_venta INT PRIMARY KEY AUTO_INCREMENT,
  id_usuario INT NOT NULL,
  id_mesa INT NULL,
  id_cliente INT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  subtotal  DECIMAL(12,2) NOT NULL DEFAULT 0,
  descuento DECIMAL(12,2) NOT NULL DEFAULT 0,
  iva   DECIMAL(12,2) NOT NULL DEFAULT 0,
  total DECIMAL(12,2) NOT NULL DEFAULT 0,
  estado ENUM('REGISTRADA','ANULADA') NOT NULL DEFAULT 'REGISTRADA',
  CONSTRAINT fk_venta_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario(id_usuario) ON DELETE RESTRICT,
  CONSTRAINT fk_venta_mesa FOREIGN KEY (id_mesa)
    REFERENCES mesa(id_mesa) ON DELETE RESTRICT,
  CONSTRAINT fk_venta_cliente FOREIGN KEY (id_cliente)
    REFERENCES cliente(id_cliente) ON DELETE RESTRICT,
  CONSTRAINT chk_venta_subtotal  CHECK (subtotal  >= 0),
  CONSTRAINT chk_venta_descuento CHECK (descuento >= 0),
  CONSTRAINT chk_venta_iva   CHECK (iva   >= 0),
  CONSTRAINT chk_venta_total CHECK (total >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE venta_detalle (
  id_venta_detalle INT PRIMARY KEY AUTO_INCREMENT,
  id_venta INT NOT NULL,
  id_producto INT NOT NULL,
  cantidad INT NOT NULL,
  precio_unitario DECIMAL(12,2) NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  CONSTRAINT fk_vd_venta FOREIGN KEY (id_venta)
    REFERENCES venta(id_venta) ON DELETE RESTRICT,
  CONSTRAINT fk_vd_producto FOREIGN KEY (id_producto)
    REFERENCES producto(id_producto) ON DELETE RESTRICT,
  CONSTRAINT chk_vd_cantidad CHECK (cantidad > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- FK diferida de movimiento_inventario hacia venta (creada después de venta)
ALTER TABLE movimiento_inventario
  ADD CONSTRAINT fk_mov_venta FOREIGN KEY (id_venta)
    REFERENCES venta(id_venta) ON DELETE RESTRICT;

-- ------------------------- Configuración -------------------------

-- Tabla de configuración clave-valor (tasa de IVA configurable, etc.)
CREATE TABLE configuracion (
  clave VARCHAR(50) PRIMARY KEY,
  valor VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;