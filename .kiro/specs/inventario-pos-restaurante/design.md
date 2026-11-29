# Design Document

## Overview

Este documento describe el diseño técnico del **Sistema Integral de Inventario + POS para Restaurante**, una aplicación web local cuya lógica de negocio crítica reside en la base de datos MySQL 8.0 (triggers, procedimientos almacenados, vistas y restricciones), orquestada por un backend Node.js + Express y consumida por un frontend React (SPA).

El diseño se alinea con los 15 requisitos de `requirements.md`. Las decisiones principales son:

- **Separación en capas**: React SPA → API REST Express (autenticación JWT + autorización por rol) → MySQL. La integridad y la lógica transaccional viven en la base de datos; el backend valida la entrada y orquesta llamando a procedimientos (`CALL sp_*`) y consultando vistas (`SELECT * FROM v_*`). _(R15)_
- **Autenticación JWT** con rol embebido y contraseñas con hash **bcrypt**. _(R1, R3)_
- **Autorización por rol** mediante un middleware `requireRole(...)` aplicado por endpoint. _(R2)_
- **Entorno local reproducible** con `docker-compose` (MySQL 8.0 con volumen persistente, backend, frontend). Los scripts SQL se ejecutan automáticamente al inicializar el contenedor de MySQL. _(R14)_
- **Integridad en la base de datos**: claves foráneas con `ON DELETE RESTRICT` en entidades transaccionales, restricciones `CHECK` para valores no negativos/positivos, triggers para mantener el stock y procedimientos transaccionales con `SIGNAL` + `ROLLBACK`. _(R15)_

### Decisiones de diseño destacadas

| Decisión | Alternativas consideradas | Elección y motivo |
| --- | --- | --- |
| Signo de los ajustes de inventario | (a) columna `signo`; (b) tipos `AJUSTE_POSITIVO`/`AJUSTE_NEGATIVO`; (c) interpretar en el trigger | **Columna `signo ENUM('+','-')`** sobre el tipo `AJUSTE`, con `cantidad > 0` siempre. Preserva el `CHECK cantidad > 0` y mantiene un tipo `AJUSTE` único y legible en el kardex. |
| Momento del trigger para `stock_resultante` | AFTER puro; BEFORE puro; BEFORE + AFTER | **BEFORE INSERT** calcula `stock_resultante` y **AFTER INSERT** actualiza `insumo.stock_actual`. Un trigger AFTER no puede modificar la fila recién insertada en MySQL 8.0; dividir responsabilidades es técnicamente correcto y auditable. |
| Paso de renglones a los procedimientos | Tabla staging por sesión; un `CALL` por renglón; parámetro JSON | **Parámetro JSON + `JSON_TABLE`** (MySQL 8.0). Mantiene toda la lógica y la atomicidad dentro del procedimiento, sin estado por sesión ni múltiples viajes de red. |

## Architecture

El sistema sigue una arquitectura cliente-servidor en tres capas. La capa de presentación (React) nunca habla directamente con MySQL; toda operación pasa por la API REST, que es el único punto donde se aplican autenticación y autorización antes de delegar en la base de datos.

```mermaid
graph TD
    subgraph Cliente
        FE[React SPA<br/>Login, Inventario, POS, Reportes]
    end
    subgraph Servidor
        API[API REST Express]
        MW1[Middleware auth JWT]
        MW2[Middleware requireRole]
        CTRL[Controladores por modulo]
    end
    subgraph BaseDeDatos["MySQL 8.0"]
        TAB[Tablas + Constraints]
        TRG[Trigger trg_mov_*]
        SP[Procedimientos sp_registrar_*]
        VW[Vistas v_*]
    end

    FE -->|HTTPS/JSON + Bearer JWT| API
    API --> MW1 --> MW2 --> CTRL
    CTRL -->|CALL sp_*| SP
    CTRL -->|SELECT * FROM v_*| VW
    CTRL -->|CRUD parametrizado| TAB
    SP --> TAB
    TAB --> TRG
    TRG --> TAB
```

### Flujo de una venta (ejemplo de integración inventario-ventas, R11/R12)

```mermaid
sequenceDiagram
    participant FE as React POS
    participant API as Express /api/ventas
    participant DB as MySQL sp_registrar_venta
    participant TRG as trg_mov_inventario

    FE->>API: POST /api/ventas (JWT Cajero) { renglones JSON }
    API->>API: Verifica JWT + requireRole(Admin, Cajero)
    API->>API: Valida entrada (cantidades > 0, IDs presentes)
    API->>DB: CALL sp_registrar_venta(?, ?, @id_venta)
    DB->>DB: START TRANSACTION; INSERT venta; INSERT venta_detalle
    DB->>DB: Expande receta con JSON_TABLE; INSERT movimientos SALIDA
    DB->>TRG: por cada movimiento
    TRG->>TRG: BEFORE: stock_resultante; AFTER: UPDATE stock_actual
    alt stock insuficiente / error
        DB-->>API: SIGNAL SQLSTATE 45000 (ROLLBACK)
        API-->>FE: 409/422 mensaje legible
    else exito
        DB->>DB: COMMIT
        DB-->>API: id_venta, totales
        API-->>FE: 201 Created
    end
```

### Backend por capas

- **Capa de rutas** (`routes/`): define los endpoints y el middleware aplicable (`requireAuth`, `requireRole`).
- **Capa de controladores** (`controllers/`): valida la entrada, invoca procedimientos/vistas/consultas y traduce resultados o errores a HTTP.
- **Capa de acceso a datos** (`db/`): un pool de conexiones `mysql2/promise`, con consultas parametrizadas y utilidades para `CALL`.
- **Middleware transversal**: autenticación JWT, autorización por rol, y un manejador de errores central que mapea los `SIGNAL SQLSTATE '45000'` a códigos HTTP.

## Components and Interfaces

### Componentes del backend

- **`authController`**: `login` compara la contraseña con el hash bcrypt y, si el usuario está activo, emite un JWT con `{ id_usuario, rol }`. _(R1.1, R1.3, R3.4)_
- **`authMiddleware.requireAuth`**: verifica firma y expiración del JWT; rechaza ausentes/inválidos/expirados. _(R1.4, R1.5)_
- **`authMiddleware.requireRole(...roles)`**: autoriza sólo si el rol del JWT está en la lista permitida. _(R2)_
- **`usuariosController`**: CRUD de usuarios, hash bcrypt al crear/actualizar contraseña. _(R3)_
- **`inventarioController`**: CRUD de insumos, categorías, unidades, proveedores; registro de compras y ajustes; consulta de inventario y kardex. _(R4–R8)_
- **`productosController`**: CRUD de productos y recetas. _(R9, R10)_
- **`ventasController`**: registro de ventas vía `sp_registrar_venta`. _(R11, R12)_
- **`reportesController`**: consulta de vistas de reporte. _(R13)_
- **`errorHandler`**: middleware final que traduce errores de MySQL a respuestas HTTP. _(Manejo de Errores)_

### API REST

Todos los endpoints bajo `/api/*` (excepto `login`) exigen JWT válido. La columna "Rol" indica los roles autorizados por `requireRole`.

| Módulo | Método y ruta | Rol | Mecanismo en BD | Requisitos |
| --- | --- | --- | --- | --- |
| Auth | `POST /api/auth/login` | Público | `SELECT usuario` + bcrypt compare | R1.1, R1.2, R3.4 |
| Usuarios | `GET/POST/PUT/DELETE /api/usuarios` | Admin | CRUD parametrizado | R3.1–R3.3, R2.6 |
| Categorías insumo | `GET/POST/PUT/DELETE /api/categorias-insumo` | Admin, Gerente | CRUD + FK RESTRICT | R4.1, R4.3 |
| Unidades | `GET/POST/PUT/DELETE /api/unidades` | Admin, Gerente | CRUD + FK RESTRICT | R4.2, R4.4 |
| Insumos | `GET/POST/PUT /api/insumos` | Admin, Gerente | CRUD + CHECK | R5 |
| Proveedores | `GET/POST/PUT/DELETE /api/proveedores` | Admin, Gerente | CRUD + FK RESTRICT | R7.1, R7.4 |
| Compras | `POST /api/compras` | Admin, Gerente | `CALL sp_registrar_compra` | R7.2, R7.3, R7.5 |
| Ajustes | `POST /api/ajustes` | Admin, Gerente | `INSERT movimiento_inventario` | R8 |
| Inventario | `GET /api/inventario` | Admin, Gerente | `SELECT * FROM v_inventario_actual` | R5.5, R13.1 |
| Kardex | `GET /api/kardex` | Admin, Gerente | `SELECT * FROM v_kardex` | R6.5, R13.2 |
| Productos (gestión) | `GET/POST/PUT/DELETE /api/productos` | Admin, Gerente | CRUD + CHECK + FK RESTRICT | R9 |
| Recetas | `GET/POST/PUT /api/recetas` | Admin, Gerente | CRUD + CHECK + UNIQUE | R10 |
| Productos (POS) | `GET /api/productos?disponible=1` | Admin, Cajero | `SELECT` filtrado | R11 |
| Ventas | `POST /api/ventas` | Admin, Cajero | `CALL sp_registrar_venta` | R11, R12 |
| Reporte ventas día | `GET /api/reportes/ventas-dia` | Admin, Gerente, Cajero | `SELECT * FROM v_ventas_dia` | R13.3 |
| Reporte más vendidos | `GET /api/reportes/productos-mas-vendidos` | Admin, Gerente, Cajero | `SELECT * FROM v_productos_mas_vendidos` | R13.4 |

Notas de autorización (R2): el Gerente_De_Inventario no accede a `POST /api/ventas` (R2.3); el Cajero_Mesero no accede a gestión de inventario/productos/recetas (R2.5); la gestión de usuarios es exclusiva de Admin (R2.6).

### Contratos de los endpoints transaccionales

**`POST /api/compras`** — cuerpo:
```json
{
  "id_proveedor": 3,
  "renglones": [
    { "id_insumo": 1, "cantidad": 10.5, "costo_unitario": 2.00 },
    { "id_insumo": 2, "cantidad": 5.0,  "costo_unitario": 1.25 }
  ]
}
```
El backend serializa `renglones` como JSON y llama `CALL sp_registrar_compra(:id_proveedor, :id_usuario, :renglones_json, @id_compra)`.

**`POST /api/ventas`** — cuerpo:
```json
{
  "id_mesa": 4,
  "id_cliente": null,
  "descuento": 0,
  "renglones": [
    { "id_producto": 7, "cantidad": 2 },
    { "id_producto": 9, "cantidad": 1 }
  ]
}
```
El backend llama `CALL sp_registrar_venta(:id_usuario, :id_mesa, :id_cliente, :descuento, :renglones_json, @id_venta)`. Los precios se leen en la base de datos desde `producto.precio_venta` (no se confía en el cliente).

### Frontend (React SPA)

- **Login**: formulario que obtiene el JWT y lo guarda para enviarlo como `Authorization: Bearer`.
- **Inventario**: tablas de insumos, categorías, unidades, proveedores; formularios de compra y ajuste; vista de kardex y de inventario actual con resaltado de `necesita_reposicion`.
- **Productos/Recetas**: gestión del menú y de las recetas (BOM).
- **POS**: selección de productos disponibles, carrito, descuento, y confirmación de venta.
- **Reportes**: ventas del día y productos más vendidos.
- El menú lateral se renderiza según el rol contenido en el JWT, pero la autorización real siempre la aplica el backend.

## Data Models

### Diagrama entidad-relación

```mermaid
erDiagram
    rol ||--o{ usuario : tiene
    usuario ||--o{ compra : registra
    usuario ||--o{ venta : registra
    usuario ||--o{ movimiento_inventario : registra
    categoria_insumo ||--o{ insumo : clasifica
    unidad_medida ||--o{ insumo : mide
    insumo ||--o{ movimiento_inventario : afecta
    insumo ||--o{ receta_detalle : compone
    proveedor ||--o{ compra : suministra
    compra ||--o{ movimiento_inventario : genera
    categoria_producto ||--o{ producto : clasifica
    producto ||--|| receta : define
    receta ||--o{ receta_detalle : contiene
    producto ||--o{ venta_detalle : vendido_en
    cliente ||--o{ venta : asociada
    mesa ||--o{ venta : ocupa
    venta ||--o{ venta_detalle : contiene
    venta ||--o{ movimiento_inventario : genera
```

### DDL conceptual

El DDL definitivo vivirá en `01_schema.sql`. Tipo monetario y de cantidad: `DECIMAL(12,2)` para dinero y `DECIMAL(12,3)` para cantidades de insumo (admiten unidades fraccionarias como kilos/litros). Motor InnoDB con `utf8mb4`.

**Catálogos y seguridad**
```sql
rol(
  id_rol INT PK AUTO_INCREMENT,
  nombre VARCHAR(50) NOT NULL UNIQUE          -- R3.5
)

usuario(
  id_usuario INT PK AUTO_INCREMENT,
  nombre VARCHAR(100) NOT NULL,
  usuario VARCHAR(50) NOT NULL UNIQUE,         -- R3.2
  password_hash VARCHAR(255) NOT NULL,         -- R1.3 bcrypt
  id_rol INT NOT NULL REFERENCES rol(id_rol) ON DELETE RESTRICT,
  activo BOOLEAN NOT NULL DEFAULT TRUE          -- R3.4
)

categoria_insumo(
  id_categoria INT PK AUTO_INCREMENT,
  nombre VARCHAR(80) NOT NULL
)

unidad_medida(
  id_unidad INT PK AUTO_INCREMENT,
  nombre VARCHAR(40) NOT NULL,
  abreviatura VARCHAR(10) NOT NULL
)
```

**Inventario**
```sql
insumo(
  id_insumo INT PK AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  id_categoria INT NOT NULL REFERENCES categoria_insumo(id_categoria) ON DELETE RESTRICT,  -- R4.3
  id_unidad INT NOT NULL REFERENCES unidad_medida(id_unidad) ON DELETE RESTRICT,           -- R4.4
  stock_actual  DECIMAL(12,3) NOT NULL DEFAULT 0 CHECK (stock_actual  >= 0),  -- R5.4, R8.3, R12.3
  stock_minimo  DECIMAL(12,3) NOT NULL DEFAULT 0 CHECK (stock_minimo  >= 0),  -- R5.2
  costo_unitario DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (costo_unitario >= 0), -- R5.2
  activo BOOLEAN NOT NULL DEFAULT TRUE
)

proveedor(
  id_proveedor INT PK AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  telefono VARCHAR(30)
)

compra(
  id_compra INT PK AUTO_INCREMENT,
  id_proveedor INT NOT NULL REFERENCES proveedor(id_proveedor) ON DELETE RESTRICT,  -- R7.4
  id_usuario   INT NOT NULL REFERENCES usuario(id_usuario)   ON DELETE RESTRICT,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total DECIMAL(12,2) NOT NULL DEFAULT 0
)

movimiento_inventario(
  id_movimiento INT PK AUTO_INCREMENT,
  id_insumo INT NOT NULL REFERENCES insumo(id_insumo) ON DELETE RESTRICT,
  tipo ENUM('ENTRADA','SALIDA','AJUSTE') NOT NULL,
  signo ENUM('+','-') NULL,                 -- obligatorio sólo para AJUSTE (ver nota)
  cantidad DECIMAL(12,3) NOT NULL CHECK (cantidad > 0),    -- R15.4; signo se maneja aparte
  stock_resultante DECIMAL(12,3) NOT NULL,  -- fijado por trigger BEFORE (R6.3)
  id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE RESTRICT,
  id_venta  INT NULL REFERENCES venta(id_venta)   ON DELETE RESTRICT,
  id_compra INT NULL REFERENCES compra(id_compra) ON DELETE RESTRICT,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  motivo VARCHAR(200)
)
```

**Nota sobre el signo de los ajustes (R8).** La restricción `cantidad > 0` obliga a que la cantidad siempre sea positiva. Para que un `AJUSTE` pueda subir o bajar el stock se añade la columna `signo ENUM('+','-')`, usada únicamente cuando `tipo = 'AJUSTE'`. El delta aplicado al stock es:
- `ENTRADA`: `+cantidad`
- `SALIDA`: `-cantidad`
- `AJUSTE`: `+cantidad` si `signo = '+'`, `-cantidad` si `signo = '-'`

Un `CHECK` complementario exige `signo` no nulo cuando `tipo = 'AJUSTE'` y nulo en los demás tipos. Así se conserva `cantidad > 0` y un ajuste a la baja que dejaría el stock negativo es rechazado por el `CHECK (stock_actual >= 0)` (R8.3).

**Productos, recetas y ventas**
```sql
categoria_producto(
  id_categoria INT PK AUTO_INCREMENT,
  nombre VARCHAR(80) NOT NULL
)

producto(
  id_producto INT PK AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  id_categoria INT NOT NULL REFERENCES categoria_producto(id_categoria) ON DELETE RESTRICT,  -- R9.4
  precio_venta DECIMAL(12,2) NOT NULL CHECK (precio_venta > 0),   -- R9.2
  disponible BOOLEAN NOT NULL DEFAULT TRUE
)

receta(
  id_receta INT PK AUTO_INCREMENT,
  id_producto INT NOT NULL UNIQUE REFERENCES producto(id_producto) ON DELETE RESTRICT  -- una receta por producto
)

receta_detalle(
  id_receta_detalle INT PK AUTO_INCREMENT,
  id_receta INT NOT NULL REFERENCES receta(id_receta) ON DELETE RESTRICT,
  id_insumo INT NOT NULL REFERENCES insumo(id_insumo) ON DELETE RESTRICT,   -- R10.4
  cantidad DECIMAL(12,3) NOT NULL CHECK (cantidad > 0),                      -- R10.2
  UNIQUE (id_receta, id_insumo)                                             -- R10.3
)

cliente(
  id_cliente INT PK AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  telefono VARCHAR(30)
)

mesa(
  id_mesa INT PK AUTO_INCREMENT,
  nombre VARCHAR(40) NOT NULL
)

venta(
  id_venta INT PK AUTO_INCREMENT,
  id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE RESTRICT,
  id_mesa   INT NULL REFERENCES mesa(id_mesa)       ON DELETE RESTRICT,
  id_cliente INT NULL REFERENCES cliente(id_cliente) ON DELETE RESTRICT,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  subtotal  DECIMAL(12,2) NOT NULL CHECK (subtotal  >= 0),
  descuento DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (descuento >= 0),  -- R11.4
  iva   DECIMAL(12,2) NOT NULL CHECK (iva   >= 0),
  total DECIMAL(12,2) NOT NULL CHECK (total >= 0),
  estado ENUM('REGISTRADA','ANULADA') NOT NULL DEFAULT 'REGISTRADA'
)

venta_detalle(
  id_venta_detalle INT PK AUTO_INCREMENT,
  id_venta INT NOT NULL REFERENCES venta(id_venta) ON DELETE RESTRICT,
  id_producto INT NOT NULL REFERENCES producto(id_producto) ON DELETE RESTRICT,
  cantidad INT NOT NULL CHECK (cantidad > 0),               -- R11, R12.1
  precio_unitario DECIMAL(12,2) NOT NULL,                   -- copiado de producto al vender
  subtotal DECIMAL(12,2) NOT NULL
)
```

Todas las claves foráneas entre entidades transaccionales usan `ON DELETE RESTRICT` (R15.5). No existe `DELETE` físico sobre `movimiento_inventario`, `venta` ni `venta_detalle`; las correcciones se hacen por ajustes/estado (R6.4, R11.6, R11.7).

### Objetos programados de la base de datos (`02_views_procs_triggers.sql`)

**Triggers de movimiento (R6, R15.1).** Se dividen en dos para respetar las reglas de MySQL 8.0:

- `trg_mov_before_insert` (**BEFORE INSERT** en `movimiento_inventario`): lee `insumo.stock_actual` vigente, calcula el delta según `tipo`/`signo` y fija `NEW.stock_resultante = stock_actual + delta`. Si `stock_resultante < 0`, hace `SIGNAL SQLSTATE '45000'` con mensaje "stock insuficiente" (defensa adicional al `CHECK`).
- `trg_mov_after_insert` (**AFTER INSERT** en `movimiento_inventario`): ejecuta `UPDATE insumo SET stock_actual = NEW.stock_resultante WHERE id_insumo = NEW.id_insumo`. El `CHECK (stock_actual >= 0)` vuelve a validar el resultado.

Motivo: un trigger AFTER no puede modificar la fila recién insertada, así que el cálculo del `stock_resultante` se hace en el BEFORE y la actualización del maestro en el AFTER. La combinación es consistente y deja ambos valores coherentes dentro de la misma sentencia `INSERT`.

**Estrategia de paso de renglones: JSON + `JSON_TABLE`.** El backend pasa los renglones como un documento JSON; el procedimiento los expande a filas con `JSON_TABLE`, manteniendo toda la lógica dentro de la base de datos y en una sola transacción.

**`sp_registrar_compra(IN p_id_proveedor, IN p_id_usuario, IN p_renglones JSON, OUT p_id_compra)` (R7).**
```
DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;
START TRANSACTION;
  INSERT INTO compra(...) VALUES(p_id_proveedor, p_id_usuario, NOW(), 0);
  SET p_id_compra = LAST_INSERT_ID();
  -- por cada renglon de JSON_TABLE(p_renglones ...):
  INSERT INTO movimiento_inventario(id_insumo, tipo, cantidad, id_usuario, id_compra, motivo)
         SELECT id_insumo, 'ENTRADA', cantidad, p_id_usuario, p_id_compra, 'Compra'
           FROM JSON_TABLE(p_renglones, '$[*]' COLUMNS(...)) AS r;
  UPDATE compra SET total = (SELECT SUM(cantidad*costo_unitario) FROM JSON_TABLE(...)) WHERE id_compra = p_id_compra;
COMMIT;
```
Los triggers incrementan el stock por cada `ENTRADA` (R7.5). Cualquier error dispara `ROLLBACK` + `RESIGNAL` (R7.3).

**`sp_registrar_venta(IN p_id_usuario, IN p_id_mesa, IN p_id_cliente, IN p_descuento, IN p_renglones JSON, OUT p_id_venta)` (R11, R12).**
```
DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;
START TRANSACTION;
  INSERT INTO venta(id_usuario, id_mesa, id_cliente, subtotal, descuento, iva, total)
         VALUES (p_id_usuario, p_id_mesa, p_id_cliente, 0, p_descuento, 0, 0);
  SET p_id_venta = LAST_INSERT_ID();
  -- 1) insertar renglones con precio leido de producto (R11.2)
  INSERT INTO venta_detalle(id_venta, id_producto, cantidad, precio_unitario, subtotal)
         SELECT p_id_venta, r.id_producto, r.cantidad, p.precio_venta, p.precio_venta*r.cantidad
           FROM JSON_TABLE(p_renglones, '$[*]' COLUMNS(id_producto INT PATH '$.id_producto',
                                                        cantidad   INT PATH '$.cantidad')) r
           JOIN producto p ON p.id_producto = r.id_producto;
  -- 2) generar movimientos SALIDA segun receta (R12.1); el trigger descuenta stock (R12.2)
  INSERT INTO movimiento_inventario(id_insumo, tipo, cantidad, id_usuario, id_venta, motivo)
         SELECT rd.id_insumo, 'SALIDA', rd.cantidad * vd.cantidad, p_id_usuario, p_id_venta, 'Venta'
           FROM venta_detalle vd
           JOIN receta rc ON rc.id_producto = vd.id_producto
           JOIN receta_detalle rd ON rd.id_receta = rc.id_receta
          WHERE vd.id_venta = p_id_venta;
  -- 3) calcular montos: subtotal, luego descuento, luego IVA (R11.2, R11.3, R11.4)
  SET @subtotal = (SELECT SUM(subtotal) FROM venta_detalle WHERE id_venta = p_id_venta);
  SET @base = @subtotal - p_descuento;                 -- descuento antes de IVA
  SET @iva  = @base * @tasa_iva;                        -- tasa IVA configurable
  UPDATE venta SET subtotal=@subtotal, iva=@iva, total=@base+@iva WHERE id_venta=p_id_venta;
COMMIT;
```
Si cualquier `SALIDA` dejara `stock_actual < 0`, el `trg_mov_before_insert`/`CHECK` dispara error y el `EXIT HANDLER` hace `ROLLBACK` + `RESIGNAL` (R12.3), garantizando atomicidad total: venta y movimientos existen juntos o no existen (R12.4). La tasa de IVA se lee de una tabla/variable de configuración para mantenerla configurable (R11.3).

**Vistas (R13, R15.3).**
- `v_inventario_actual`: `id_insumo, nombre, stock_actual, stock_minimo, (stock_actual <= stock_minimo) AS necesita_reposicion`. _(R5.5, R5.6, R13.1)_
- `v_kardex`: join `movimiento_inventario` + `insumo` + `usuario`, columnas `insumo, tipo, cantidad, stock_resultante, fecha, usuario`, `ORDER BY fecha, id_movimiento`. _(R6.5, R13.2)_
- `v_ventas_dia`: ventas con `DATE(fecha) = CURDATE()`, con subtotal, descuento, iva, total. _(R13.3)_
- `v_productos_mas_vendidos`: join `venta_detalle` + `producto`, `SUM(cantidad)` agrupado por producto, `ORDER BY total_vendido DESC`. _(R13.4)_

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Estas propiedades se validan con pruebas basadas en propiedades (property-based testing) ejecutadas contra una base de datos MySQL de prueba, generando entradas aleatorias (insumos, recetas, cantidades, descuentos) y verificando que la propiedad se cumple para todas ellas.

### Property 1: El movimiento de inventario mantiene el stock coherente

*Para todo* insumo con un `stock_actual` inicial y todo movimiento de `ENTRADA`, `SALIDA` o `AJUSTE` cuya aplicación no produzca un valor negativo, tras insertar el movimiento el `stock_actual` del insumo es igual al `stock_actual` inicial más el delta con signo del movimiento, y ese valor coincide con el `stock_resultante` registrado en el movimiento.

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 2: El stock nunca es negativo

*Para toda* secuencia de movimientos de inventario aplicada sobre un insumo, en todo momento `stock_actual >= 0`; cualquier movimiento que dejaría el stock negativo es rechazado y no altera el `stock_actual`.

**Validates: Requirements 5.4, 8.3, 12.3**

### Property 3: La bandera de reposición refleja el umbral

*Para todo* insumo, la bandera `necesita_reposicion` de `v_inventario_actual` es verdadera si y sólo si `stock_actual <= stock_minimo`.

**Validates: Requirements 5.6, 13.1**

### Property 4: El total de la venta aplica descuento antes del IVA

*Para toda* venta con renglones de producto, un descuento y una tasa de IVA, el `subtotal` es la suma de `precio_venta * cantidad` de cada renglón, y el `total` es `(subtotal - descuento) * (1 + tasa_iva)`.

**Validates: Requirements 11.2, 11.3, 11.4**

### Property 5: La venta descuenta los insumos según la receta

*Para toda* venta registrada correctamente, por cada insumo consumido el stock disminuye exactamente en la suma, sobre todos los renglones, de `cantidad_receta * cantidad_vendida` de ese insumo.

**Validates: Requirements 12.1, 12.2**

### Property 6: Atomicidad de la venta ante stock insuficiente

*Para toda* venta cuyo consumo dejaría el `stock_actual` de algún insumo en valor negativo, tras el intento no existe ninguna fila de `venta`, `venta_detalle` ni `movimiento_inventario` asociada a esa venta, y el `stock_actual` de todos los insumos permanece igual que antes del intento.

**Validates: Requirements 12.3, 12.4, 11.5**

### Property 7: Atomicidad de la compra ante error

*Para toda* compra cuyo registro falla en cualquier renglón, tras el intento no existe ninguna fila de `compra` ni `movimiento_inventario` asociada, y el `stock_actual` de todos los insumos permanece sin cambios.

**Validates: Requirements 7.2, 7.3**

### Property 8: La autorización por rol es consistente con el rol del usuario

*Para toda* combinación de rol de usuario y endpoint protegido, la solicitud es autorizada si y sólo si el rol pertenece al conjunto de roles permitidos de ese endpoint; en caso contrario se responde con error de autorización.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6**

## Error Handling

El backend valida la entrada antes de llamar a la base de datos, pero la base de datos es la última línea de defensa mediante constraints, triggers y `SIGNAL`. El middleware `errorHandler` centraliza la traducción de errores a HTTP.

| Situación | Origen | Respuesta HTTP | Requisitos |
| --- | --- | --- | --- |
| Credenciales inválidas | `authController` | `401 Unauthorized` | R1.2 |
| JWT ausente, inválido o expirado | `requireAuth` | `401 Unauthorized` | R1.4, R1.5 |
| Rol no autorizado para el endpoint | `requireRole` | `403 Forbidden` | R2.3, R2.5, R2.6 |
| Entrada mal formada (campos faltantes, tipos) | validación en controlador | `400 Bad Request` | R5, R9, R10, R11 |
| Violación de regla de negocio `SIGNAL SQLSTATE '45000'` (p. ej. stock insuficiente) | procedimientos/triggers | `409 Conflict` | R7.3, R11.5, R12.3 |
| Violación de `CHECK` (valores negativos/no positivos) | constraints | `422 Unprocessable Entity` | R5.2, R5.4, R9.2, R10.2, R8.3 |
| Violación de unicidad (usuario, receta duplicada) | constraints `UNIQUE` | `409 Conflict` | R3.2, R10.3 |
| Violación de FK `ON DELETE RESTRICT` | constraints FK | `409 Conflict` | R4.3, R4.4, R7.4, R9.4, R10.4 |
| Recurso inexistente | consulta/controlador | `404 Not Found` | R3, R5, R9 |

El manejador extrae el mensaje del `SIGNAL` (`MESSAGE_TEXT`) o el código `errno` de `mysql2` (p. ej. `1062` unicidad, `1451`/`1452` FK, `3819` `CHECK`) y devuelve un cuerpo JSON `{ "error": "<mensaje legible en español>" }`. Nunca se expone el detalle interno del motor al cliente.

## Testing Strategy

El sistema combina pruebas de ejemplo (unitarias/integración) para casos concretos y pruebas basadas en propiedades para las invariantes universales. Como la lógica crítica vive en la base de datos, el eje de las pruebas es la integración contra un **MySQL 8.0 de prueba** (contenedor efímero levantado y destruido por la suite).

### Niveles de prueba

1. **Pruebas de base de datos (integración)**: validan el esquema, el `CHECK` de no negatividad, los triggers, los procedimientos y las vistas directamente con SQL sobre la BD de prueba. Cubren Property 1–7.
2. **Pruebas de API (integración con `supertest`)**: levantan Express contra la BD de prueba y verifican endpoints, códigos HTTP y, sobre todo, la autorización por rol (Property 8). Cubren el mapeo de errores de la sección anterior.
3. **Pruebas de componente del frontend (React Testing Library)**: validan el renderizado del POS, el carrito, el cálculo visual de totales y el menú según rol; usan mocks del backend.

### Pruebas basadas en propiedades (PBT)

- Librería: `fast-check` (ecosistema Node/TypeScript), integrada con el runner de pruebas (`jest` o `vitest`).
- Cada prueba de propiedad ejecuta **mínimo 100 iteraciones** con entradas generadas aleatoriamente (insumos, recetas, cantidades, descuentos, tasas de IVA, secuencias de movimientos).
- Cada prueba se etiqueta con un comentario que referencia su propiedad de diseño, con el formato: **Feature: inventario-pos-restaurante, Property {número}: {texto}**.
- Cada propiedad de la sección Correctness Properties se implementa con **una** prueba basada en propiedades.
- Para Property 1–7 los generadores producen datos y la aserción consulta la BD real de prueba. Para Property 8 se genera la matriz rol × endpoint y se comprueba contra la tabla de autorización.

### Casos de ejemplo clave (unitarios / integración)

- Descuento de insumos por venta de un producto con receta de varios insumos (ejemplo concreto de Property 5).
- Rollback cuando falta stock: una venta que consume más de lo disponible no deja rastro (ejemplo de Property 6).
- Autorización: Gerente no puede `POST /api/ventas` (R2.3); Cajero no puede `POST /api/insumos` (R2.5); sólo Admin gestiona usuarios (R2.6).
- Cálculo de total con IVA y descuento sobre un ejemplo numérico verificable a mano (R11.3, R11.4).
- Login con usuario desactivado no emite JWT (R3.4).

### Pruebas de configuración (smoke)

- El entorno `docker-compose` levanta MySQL, backend y frontend, y los scripts de `/docker-entrypoint-initdb.d` (`01_schema.sql`, `02_views_procs_triggers.sql`, `03_seed.sql`) se ejecutan en orden y dejan la BD con el seed en español (R14.2, R14.4). Se verifica con una comprobación única tras el arranque, no con PBT.
