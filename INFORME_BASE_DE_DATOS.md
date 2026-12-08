# Informe Técnico — Base de Datos de GastroStock

**Sistema Integral de Inventario + Punto de Venta para Restaurante**
Enfoque: diseño, normalización, código SQL y programación almacenada (PL/SQL de MySQL)

Motor: **MySQL 8.0** · Codificación: **utf8mb4** · Motor de almacenamiento: **InnoDB**

---

## Índice

1. Objetivo del informe
2. Abstracción del problema y entidades
3. Diseño del esquema y decisiones de tipos de datos
4. Proceso de normalización (1FN → 2FN → 3FN) con errores corregidos
5. Restricciones de integridad (constraints)
6. Triggers
7. Procedimientos almacenados
8. Funciones
9. Vistas
10. Consultas básicas y avanzadas
11. Administración: usuarios, roles y privilegios
12. Problemas encontrados durante el desarrollo y su solución
13. Conclusiones

---

## 1. Objetivo del informe

Este documento describe el diseño y la implementación de la base de datos del sistema GastroStock, con énfasis en el código SQL. Se documenta el esquema relacional, el proceso de normalización (incluyendo fallos de diseño iniciales y cómo se corrigieron aplicando las formas normales), y los objetos programados: restricciones, triggers, procedimientos y funciones.

La idea central del proyecto es que **la lógica de negocio crítica reside dentro de la base de datos**, no en la aplicación. Esto significa que, sin importar qué programa se conecte (la aplicación web, un script, o un cliente como MySQL Workbench), las reglas del negocio se cumplen siempre.

---

## 2. Abstracción del problema y entidades

Un restaurante necesita controlar dos cosas que normalmente van separadas: **el inventario de insumos** (harina, queso, carne…) y **las ventas** a clientes. El reto es conectarlas: cada plato vendido consume insumos según una **receta**, y ese consumo debe reflejarse en el inventario automáticamente.

De esa abstracción surgen tres grupos de entidades:

| Grupo | Tablas | Rol en el problema |
|---|---|---|
| Seguridad | `rol`, `usuario` | Quién usa el sistema y con qué permisos |
| Inventario | `categoria_insumo`, `unidad_medida`, `insumo`, `proveedor`, `compra`, `movimiento_inventario` | Qué insumos hay, cuánto hay y cómo cambió el stock |
| Ventas | `categoria_producto`, `producto`, `receta`, `receta_detalle`, `cliente`, `mesa`, `venta`, `venta_detalle` | Qué se vende, de qué se compone y qué se vendió |

La tabla **`movimiento_inventario`** es el corazón del diseño: funciona como un *libro mayor* (kardex) donde cada entrada, salida o ajuste queda registrado. El stock de un insumo no se "edita" directamente, sino que es el resultado de todos sus movimientos.

---

## 3. Diseño del esquema y decisiones de tipos de datos

Las tablas se definen en `db/01_schema.sql` (lenguaje DDL: `CREATE TABLE`). Decisiones de tipos relevantes:

| Decisión | Razón |
|---|---|
| `DECIMAL(12,2)` para dinero | Evita los errores de redondeo de `FLOAT`/`DOUBLE`; dos decimales para pesos/centavos |
| `DECIMAL(12,3)` para cantidades de insumo | Permite fracciones (0,250 kg de harina); tres decimales dan precisión de gramos/mililitros |
| `ENUM('ENTRADA','SALIDA','AJUSTE')` en movimientos | Restringe los valores posibles a un conjunto cerrado y legible |
| `BOOLEAN` para `activo`/`disponible` | Banderas de estado sin crear tablas extra |
| `DATETIME DEFAULT CURRENT_TIMESTAMP` | Registra automáticamente la fecha/hora del movimiento o venta |
| Motor **InnoDB** | Soporta transacciones y claves foráneas (indispensable para la integridad) |
| Charset **utf8mb4** | Soporta tildes y ñ correctamente (ver sección 12) |

Ejemplo de definición de la tabla maestra de inventario:

```sql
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
```

---

## 4. Proceso de normalización (1FN → 2FN → 3FN)

La normalización es el proceso de organizar las tablas para **evitar datos repetidos (redundancia) y anomalías** al insertar, actualizar o borrar. A continuación se muestran los diseños ingenuos iniciales y cómo se corrigieron. *Estos son ejemplos didácticos del razonamiento de diseño; el esquema final ya cumple 3FN.*

### 4.1 Primera Forma Normal (1FN): no columnas multivaluadas

**Diseño inicial incorrecto.** Una primera idea fue guardar la receta de un producto como una lista de insumos dentro de una sola columna:

```
producto(id_producto, nombre, precio, insumos)
-- insumos = "Harina:250, Queso:150, Tomate:100"   ← VIOLA 1FN
```

**Problema:** la columna `insumos` contiene varios valores en un solo campo. No se puede consultar "¿cuántos productos usan tomate?" ni descontar el stock por insumo. Una celda debe contener un único valor atómico.

**Corrección (1FN).** Se separa la receta en una tabla propia, con una fila por cada insumo:

```sql
receta_detalle(id_receta_detalle, id_receta, id_insumo, cantidad)
-- Una fila: (…, receta=1, insumo=Harina, cantidad=250)
-- Otra fila: (…, receta=1, insumo=Queso,  cantidad=150)
```

Ahora cada valor es atómico y la receta es consultable.

### 4.2 Segunda Forma Normal (2FN): sin dependencias parciales

**Diseño inicial incorrecto.** Un intento de registrar el detalle de ventas fue:

```
venta_detalle(id_venta, id_producto, cantidad, nombre_producto, precio_venta)
-- PK compuesta (id_venta, id_producto)
```

**Problema:** `nombre_producto` depende **solo** de `id_producto`, no de la clave completa `(id_venta, id_producto)`. Eso es una **dependencia parcial**: el nombre del producto se repetiría en cada venta donde aparezca, y si cambia el nombre habría que actualizarlo en miles de filas.

**Corrección (2FN).** El nombre del producto vive únicamente en la tabla `producto`. En `venta_detalle` solo se guarda `precio_unitario` (el precio *en el momento de la venta*, que sí es un dato propio de esa venta y debe conservarse aunque el precio cambie después):

```sql
producto(id_producto PK, nombre, precio_venta, ...)
venta_detalle(id_venta_detalle PK, id_venta FK, id_producto FK,
              cantidad, precio_unitario, subtotal)
```

El nombre se obtiene con un `JOIN` cuando se necesita, sin duplicarlo.

### 4.3 Tercera Forma Normal (3FN): sin dependencias transitivas

**Diseño inicial incorrecto.** Un intento de la tabla `insumo` fue:

```
insumo(id_insumo, nombre, id_categoria, nombre_categoria, costo_unitario, stock)
```

**Problema:** `nombre_categoria` depende de `id_categoria`, que a su vez depende de `id_insumo`. Es una **dependencia transitiva** (`id_insumo → id_categoria → nombre_categoria`). Si se renombra una categoría ("Lácteos" → "Lácteos y derivados"), habría que corregir el nombre en todos los insumos de esa categoría.

**Corrección (3FN).** El nombre de la categoría vive solo en su propia tabla; el insumo guarda únicamente la clave foránea:

```sql
categoria_insumo(id_categoria PK, nombre)
insumo(id_insumo PK, nombre, id_categoria FK→categoria_insumo, costo_unitario, ...)
```

El mismo criterio se aplicó a `unidad_medida`, `categoria_producto`, `proveedor` y `rol`: cada "catálogo" es una tabla aparte referenciada por clave foránea. Así, un cambio de nombre se hace **en un solo lugar**.

### 4.4 Resumen del efecto de la normalización

| Anomalía que se evita | Ejemplo en el proyecto |
|---|---|
| **De inserción** | No se puede registrar una receta sin crear un producto "falso" |
| **De actualización** | Renombrar una categoría o un producto se hace en una sola fila |
| **De borrado** | Borrar la última venta de un producto no borra el producto |

---

## 5. Restricciones de integridad (constraints)

Las constraints son reglas que la base de datos **hace cumplir siempre**, sin depender del programa que inserte los datos.

### 5.1 Claves primarias y foráneas
Toda tabla tiene una PK `AUTO_INCREMENT`. Las relaciones usan FK con **`ON DELETE RESTRICT`**, que impide borrar una fila si otra la referencia (por ejemplo, no se puede borrar un proveedor que tiene compras registradas). Esto protege la integridad referencial.

### 5.2 CHECK (validación de valores)
```sql
CHECK (stock_actual   >= 0)   -- el stock nunca es negativo
CHECK (stock_minimo   >= 0)
CHECK (costo_unitario >= 0)
CHECK (precio_venta   >  0)   -- un producto no puede valer 0 o menos
CHECK (cantidad       >  0)   -- no tiene sentido mover 0 unidades
```

### 5.3 UNIQUE (unicidad)
```sql
usuario.usuario           UNIQUE   -- no dos usuarios con el mismo login
receta.id_producto        UNIQUE   -- un producto tiene a lo sumo una receta
UNIQUE (id_receta, id_insumo)      -- un insumo no se repite dentro de una receta
```

### 5.4 CHECK condicional (regla de negocio en el esquema)
El tipo de movimiento `AJUSTE` requiere un signo (`+` o `-`), mientras que `ENTRADA`/`SALIDA` no lo usan. Esto se garantiza con un CHECK condicional:

```sql
CONSTRAINT chk_mov_signo CHECK (
  (tipo = 'AJUSTE'  AND signo IS NOT NULL) OR
  (tipo <> 'AJUSTE' AND signo IS NULL)
)
```

---

## 6. Triggers

Un **trigger** es código que la base de datos ejecuta **automáticamente** cuando ocurre un evento (INSERT, UPDATE, DELETE) sobre una tabla. Aquí mantienen el stock siempre consistente.

### 6.1 Por qué hay dos triggers
En MySQL, un trigger `AFTER INSERT` **no puede modificar la fila que acaba de insertarse**. Por eso el trabajo se divide en dos:

- **`trg_mov_before_insert`** (BEFORE): calcula el `stock_resultante` y valida que no quede negativo.
- **`trg_mov_after_insert`** (AFTER): aplica ese resultado a la tabla `insumo`.

### 6.2 Código del trigger BEFORE

```sql
CREATE TRIGGER trg_mov_before_insert
BEFORE INSERT ON movimiento_inventario
FOR EACH ROW
BEGIN
  DECLARE v_stock DECIMAL(12,3);
  DECLARE v_delta DECIMAL(12,3);

  SELECT stock_actual INTO v_stock FROM insumo
   WHERE id_insumo = NEW.id_insumo FOR UPDATE;   -- bloquea la fila (concurrencia)

  IF v_stock IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El insumo no existe';
  END IF;

  IF NEW.tipo = 'ENTRADA' THEN      SET v_delta = NEW.cantidad;
  ELSEIF NEW.tipo = 'SALIDA' THEN   SET v_delta = -NEW.cantidad;
  ELSE -- AJUSTE
    IF NEW.signo = '+' THEN SET v_delta = NEW.cantidad;
    ELSE                    SET v_delta = -NEW.cantidad; END IF;
  END IF;

  SET NEW.stock_resultante = v_stock + v_delta;

  IF NEW.stock_resultante < 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Stock insuficiente: el movimiento dejaría el inventario en negativo';
  END IF;
END
```

**Conceptos demostrados:** variables locales (`DECLARE`), lógica condicional (`IF/ELSEIF`), lectura con bloqueo (`FOR UPDATE`), y manejo de errores con `SIGNAL SQLSTATE '45000'` (la forma estándar de lanzar un error de negocio desde MySQL).

### 6.3 Código del trigger AFTER
```sql
CREATE TRIGGER trg_mov_after_insert
AFTER INSERT ON movimiento_inventario
FOR EACH ROW
BEGIN
  UPDATE insumo SET stock_actual = NEW.stock_resultante
   WHERE id_insumo = NEW.id_insumo;
END
```

**Resultado:** cualquier inserción en el kardex (sea una compra, una venta o un ajuste) actualiza el stock del insumo de forma automática y coherente.

---

## 7. Procedimientos almacenados

Un **procedimiento** (`PROCEDURE`) es un bloque de código SQL con nombre que agrupa varias operaciones y puede recibir parámetros. Se ejecuta con `CALL`. Aquí se usan para operaciones **transaccionales** (que deben completarse por entero o no hacerse).

### 7.1 `sp_registrar_venta` — la pieza central

Registra una venta y, en la misma transacción, descuenta los insumos según la receta. Puntos clave del código:

```sql
CREATE PROCEDURE sp_registrar_venta(
  IN p_id_usuario INT, IN p_id_mesa INT, IN p_id_cliente INT,
  IN p_descuento DECIMAL(12,2), IN p_renglones JSON, OUT p_id_venta INT)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN ROLLBACK; RESIGNAL; END;   -- si algo falla, se revierte TODO

  START TRANSACTION;
    -- 1) cabecera de la venta
    INSERT INTO venta (...) VALUES (...);
    SET p_id_venta = LAST_INSERT_ID();

    -- 2) renglones; el precio se LEE de producto (no se confía en el cliente)
    INSERT INTO venta_detalle (...)
    SELECT p_id_venta, r.id_producto, r.cantidad, p.precio_venta, p.precio_venta*r.cantidad
      FROM JSON_TABLE(p_renglones, '$[*]' COLUMNS(
             id_producto INT PATH '$.id_producto',
             cantidad    INT PATH '$.cantidad')) AS r
      JOIN producto p ON p.id_producto = r.id_producto;

    -- 3) consumo de insumos según la receta (dispara los triggers de stock)
    INSERT INTO movimiento_inventario (id_insumo, tipo, cantidad, ...)
    SELECT rd.id_insumo, 'SALIDA', rd.cantidad * vd.cantidad, ...
      FROM venta_detalle vd
      JOIN receta rc        ON rc.id_producto = vd.id_producto
      JOIN receta_detalle rd ON rd.id_receta  = rc.id_receta
     WHERE vd.id_venta = p_id_venta;

    -- 4) cálculo de montos: subtotal -> descuento -> IVA
    SELECT CAST(valor AS DECIMAL(6,4)) INTO v_tasa FROM configuracion WHERE clave='tasa_iva';
    SET v_base = v_subtotal - p_descuento;
    SET v_iva  = ROUND(v_base * v_tasa, 2);
    UPDATE venta SET subtotal=v_subtotal, iva=v_iva, total=v_base+v_iva WHERE id_venta=p_id_venta;
  COMMIT;
END
```

**Conceptos demostrados:**
- **Transacción (`START TRANSACTION` … `COMMIT`):** garantiza *atomicidad*. Si al descontar insumos uno quedaría negativo, el trigger lanza error, el `EXIT HANDLER` hace `ROLLBACK` y **no queda ninguna venta a medias**.
- **Parámetro `JSON` + `JSON_TABLE`:** MySQL no tiene arreglos, así que los renglones de la venta llegan como un documento JSON que `JSON_TABLE` convierte en filas. Esto mantiene toda la lógica dentro de la base de datos.
- **Seguridad:** el `precio_venta` se toma de la tabla `producto`, nunca del dato que envía el cliente (previene manipulación de precios).
- **Parámetro `OUT`:** devuelve el `id_venta` generado.

### 7.2 `sp_registrar_compra`
Análogo, pero genera movimientos de tipo `ENTRADA` (suben el stock) y calcula el total de la compra. También es transaccional con `ROLLBACK` ante errores.

---

## 8. Funciones

Una **función** (`FUNCTION`) se parece a un procedimiento, pero **retorna un único valor** y se puede usar dentro de un `SELECT`. Las funciones del proyecto encapsulan cálculos reutilizables (`db/04_functions.sql`).

| Función | Qué retorna | Concepto que demuestra |
|---|---|---|
| `fn_costo_receta(id_producto)` | Costo total de los insumos de la receta | JOIN + agregación `SUM` |
| `fn_margen_producto(id_producto)` | `precio_venta − costo_receta` | Reutiliza otra función |
| `fn_total_vendido_producto(id_producto)` | Ingreso acumulado del producto | Subconsulta con filtro |
| `fn_estado_stock(id_insumo)` | Texto del estado del stock | **Concatenación** (`CONCAT`, `FORMAT`) + `CASE` |
| `fn_usuario_rol(id_usuario)` | "Nombre (Rol)" | Concatenación con JOIN |

Ejemplo (demuestra concatenación y lógica condicional):

```sql
CREATE FUNCTION fn_estado_stock(p_id_insumo INT)
RETURNS VARCHAR(120)
DETERMINISTIC READS SQL DATA
BEGIN
  DECLARE v_stock DECIMAL(12,3); DECLARE v_min DECIMAL(12,3); DECLARE v_nombre VARCHAR(120);
  SELECT nombre, stock_actual, stock_minimo INTO v_nombre, v_stock, v_min
    FROM insumo WHERE id_insumo = p_id_insumo;
  RETURN CONCAT(v_nombre, ': ',
    CASE WHEN v_stock <= v_min THEN 'REPONER (bajo mínimo)' ELSE 'OK' END,
    ' [', FORMAT(v_stock, 2), ' / mín ', FORMAT(v_min, 2), ']');
END
```

Y una función que **reutiliza** a otra:

```sql
CREATE FUNCTION fn_margen_producto(p_id_producto INT)
RETURNS DECIMAL(12,2)
DETERMINISTIC READS SQL DATA
BEGIN
  DECLARE v_precio DECIMAL(12,2);
  SELECT precio_venta INTO v_precio FROM producto WHERE id_producto = p_id_producto;
  RETURN COALESCE(v_precio, 0) - fn_costo_receta(p_id_producto);
END
```

---

## 9. Vistas

Una **vista** (`VIEW`) es una consulta guardada con nombre, que se usa como si fuera una tabla. Simplifican los reportes y encapsulan JOINs complejos.

| Vista | Para qué sirve | Técnica |
|---|---|---|
| `v_inventario_actual` | Inventario con bandera `necesita_reposicion` | JOIN + expresión booleana |
| `v_kardex` | Historial de movimientos legible | JOIN de 3 tablas + `ORDER BY` |
| `v_ventas_dia` | Ventas del día actual | Filtro `DATE(fecha)=CURDATE()` |
| `v_productos_mas_vendidos` | Ranking de productos | `GROUP BY` + `SUM` + `ORDER BY` |
| `v_rentabilidad_producto` | Costo, margen e ingreso por producto | **Usa las funciones** del punto 8 |

Ejemplo (la bandera se calcula con una comparación):

```sql
CREATE OR REPLACE VIEW v_inventario_actual AS
SELECT i.id_insumo, i.nombre, ci.nombre AS categoria, um.abreviatura AS unidad,
       i.stock_actual, i.stock_minimo,
       (i.stock_actual <= i.stock_minimo) AS necesita_reposicion
  FROM insumo i
  JOIN categoria_insumo ci ON ci.id_categoria = i.id_categoria
  JOIN unidad_medida um    ON um.id_unidad    = i.id_unidad
 WHERE i.activo = TRUE;
```

---

## 10. Consultas básicas y avanzadas

En `db/06_consultas_ejemplo.sql` hay ejemplos ejecutables de cada tipo exigido:

- **Básica** — `SELECT … WHERE … ORDER BY`: insumos bajo el mínimo.
- **JOIN de varias tablas** — detalle de ventas con cajero y producto.
- **GROUP BY + agregación** — ingreso por categoría de producto.
- **Subconsulta** — productos por encima del precio promedio:
  ```sql
  SELECT nombre, precio_venta FROM producto
   WHERE precio_venta > (SELECT AVG(precio_venta) FROM producto);
  ```
- **Tabla derivada (tabla flotante)** — top 3 de insumos más consumidos:
  ```sql
  SELECT d.id_insumo, i.nombre, d.total_consumido
    FROM (SELECT id_insumo, SUM(cantidad) AS total_consumido
            FROM movimiento_inventario WHERE tipo='SALIDA'
           GROUP BY id_insumo) AS d
    JOIN insumo i ON i.id_insumo = d.id_insumo
   ORDER BY d.total_consumido DESC LIMIT 3;
  ```
- **Subconsulta correlacionada** — productos nunca vendidos (`NOT EXISTS`).
- **HAVING** — filtro sobre grupos de compras por proveedor.

---

## 11. Administración: usuarios, roles y privilegios

En `db/05_admin.sql` se usa el sistema de **roles nativo de MySQL 8.0** (distinto de la tabla `rol` de la aplicación):

```sql
CREATE ROLE IF NOT EXISTS 'rol_admin', 'rol_gerente', 'rol_cajero';

-- El cajero solo lee productos/reportes e inserta ventas:
GRANT SELECT ON inventario_pos.producto TO 'rol_cajero';
GRANT INSERT ON inventario_pos.venta    TO 'rol_cajero';
GRANT EXECUTE ON PROCEDURE inventario_pos.sp_registrar_venta TO 'rol_cajero';

CREATE USER 'gs_cajero'@'%' IDENTIFIED BY 'Cajero#2024';
GRANT 'rol_cajero' TO 'gs_cajero'@'%';
SET DEFAULT ROLE ALL TO 'gs_cajero'@'%';
```

Se probó que los privilegios se aplican: el usuario `gs_cajero` recibe `INSERT command denied` al intentar modificar la tabla `insumo`, pero sí puede consultar productos. Esto demuestra la **gestión de permisos a nivel de base de datos**, complementaria al control por rol que hace la aplicación.

---

## 12. Problemas encontrados durante el desarrollo y su solución

### 12.1 Caracteres con tilde mal almacenados (mojibake)
**Síntoma:** "Lácteos" se guardaba como "LÃ¡cteos".
**Causa:** al cargar los scripts en el contenedor, MySQL interpretaba el archivo (que estaba en UTF-8) como si fuera `latin1`, produciendo una doble codificación. Se comprobó revisando los bytes: aparecía `C383C2A1` en lugar del correcto `C3A1` (la "á" en UTF-8).
**Solución:** forzar `utf8mb4` en el servidor y añadir `SET NAMES utf8mb4;` al inicio de cada script. Tras recrear la base, "Lácteos" se almacena con los bytes correctos `4C C3A1 6374656F73`.

### 12.2 Trigger que no podía modificar su propia fila
**Síntoma:** no se podía calcular `stock_resultante` y actualizar el stock en un solo trigger `AFTER`.
**Causa:** MySQL no permite que un trigger `AFTER INSERT` modifique la fila recién insertada.
**Solución:** dividir en dos triggers — `BEFORE` calcula y valida `stock_resultante`; `AFTER` actualiza el maestro `insumo` (sección 6).

### 12.3 Paso de listas a un procedimiento
**Síntoma:** una venta tiene varios renglones, pero SQL no tiene tipo "arreglo".
**Solución:** pasar los renglones como un documento **JSON** y expandirlos a filas con `JSON_TABLE`, manteniendo toda la lógica transaccional dentro del procedimiento (sección 7.1).

### 12.4 Riesgo de stock negativo por concurrencia
**Prevención:** el trigger lee el stock con `SELECT … FOR UPDATE` (bloqueo de fila) y valida `stock_resultante >= 0` antes de confirmar, además del `CHECK` de la tabla. Doble defensa contra inconsistencias.

---

## 13. Conclusiones

- La **normalización hasta 3FN** eliminó redundancias y anomalías: cada dato vive en un único lugar y los catálogos se referencian por clave foránea.
- Las **restricciones** (`PK`, `FK ON DELETE RESTRICT`, `CHECK`, `UNIQUE`) garantizan la integridad independientemente de la aplicación que use la base.
- Los **triggers** mantienen el stock siempre coherente de forma automática ante cualquier movimiento.
- Los **procedimientos transaccionales** aseguran que una venta y el descuento de sus insumos ocurran de forma atómica (todo o nada).
- Las **funciones y vistas** encapsulan cálculos y consultas complejas, haciendo el sistema más legible y mantenible.
- La **administración de usuarios y privilegios** implementa seguridad a nivel de base de datos.

El resultado es una base de datos donde la lógica de negocio crítica reside en el propio motor, cumpliendo el objetivo central del proyecto: que los datos sean **consistentes y confiables** sin depender de la aplicación cliente.

---

## Anexo: ubicación de los scripts

| Archivo | Contenido |
|---|---|
| `db/01_schema.sql` | Tablas, PK, FK, CHECK, UNIQUE (DDL) |
| `db/02_views_procs_triggers.sql` | Triggers, procedimientos y vistas |
| `db/03_seed.sql` | Datos de ejemplo (DML) |
| `db/04_functions.sql` | Funciones y vista de rentabilidad |
| `db/05_admin.sql` | Usuarios, roles y privilegios de MySQL |
| `db/06_consultas_ejemplo.sql` | Consultas básicas y avanzadas |
