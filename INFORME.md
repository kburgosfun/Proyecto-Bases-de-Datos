# Informe del Proyecto — GastroStock

**Sistema Integral de Inventario + Punto de Venta (POS) para Restaurante**
Proyecto de la materia de Bases de Datos Relacionales

---

## 1. Introducción

GastroStock es una aplicación web que integra la gestión de inventario de un restaurante con un punto de venta (POS). El sistema permite administrar insumos, compras a proveedores, productos del menú y sus recetas, y registrar ventas que descuentan automáticamente los insumos consumidos según la receta de cada producto.

El proyecto pone el énfasis en la base de datos: la lógica de negocio crítica (actualización de stock, registro transaccional de ventas y compras, cálculo de totales) reside dentro de la base de datos MySQL 8.0 mediante **triggers, procedimientos almacenados, funciones, vistas y restricciones de integridad**. La aplicación (backend Node.js + Express, frontend React) actúa como capa de servicio que consume esos objetos.

**Tecnologías utilizadas**

| Componente | Tecnología |
|---|---|
| Base de datos | MySQL 8.0 |
| Backend (capa de servicio) | Node.js + Express |
| Conector a la BD | mysql2 (driver nativo de MySQL para Node.js) |
| Frontend | React + Vite |
| Autenticación | JWT + bcrypt |
| Entorno de ejecución | Docker Compose (reproducible) |

La conexión con la base de datos se realiza mediante el conector **mysql2**, equivalente en el ecosistema JavaScript a JDBC/ODBC: abre conexiones, ejecuta sentencias parametrizadas y llama a procedimientos almacenados.

---

## 2. Descripción de la problemática

En un restaurante, el inventario de insumos y el registro de ventas suelen gestionarse por separado. Esto provoca que no se conozca en tiempo real cuánto insumo queda tras cada venta, que falten insumos en plena operación, y que no exista trazabilidad entre lo que se vende y lo que se consume.

La problemática concreta que resuelve GastroStock es:

- **Descontrol del stock:** cada plato vendido consume insumos, pero sin un sistema integrado el inventario no refleja ese consumo.
- **Falta de alertas de reposición:** no se sabe cuándo un insumo está por agotarse.
- **Ausencia de trazabilidad:** no hay un historial auditable de entradas y salidas de inventario (kardex).
- **Separación entre ventas e inventario:** el POS y el control de insumos no se comunican.

La solución integra ambos módulos: **cada venta descuenta automáticamente los insumos según la receta del producto**, mantiene el stock siempre consistente y genera alertas y reportes.

---

## 3. Objetivos

### Objetivo general

Diseñar e implementar una base de datos relacional, con su aplicación de servicio, que gestione de forma integral el inventario y las ventas de un restaurante, garantizando la consistencia del stock mediante lógica almacenada en la propia base de datos.

### Objetivos específicos

1. Modelar el dominio del restaurante mediante un Modelo Entidad-Relación y su correspondiente Modelo Relacional.
2. Implementar el esquema con restricciones de integridad (claves primarias y foráneas, CHECK, UNIQUE).
3. Programar la lógica de negocio dentro de la base de datos usando triggers, procedimientos y funciones.
4. Descontar automáticamente los insumos de inventario al registrar una venta, según la receta del producto.
5. Implementar control de acceso por roles tanto en la aplicación como a nivel de usuarios y privilegios de MySQL.
6. Desarrollar consultas SQL básicas y avanzadas (JOIN, GROUP BY, subconsultas, tablas derivadas).
7. Construir una aplicación web que permita interactuar con la base de datos de forma visual.

---

## 4. Modelo Entidad-Relación (MER)

El dominio se compone de las siguientes entidades y relaciones principales:

**Entidades de seguridad y administración**
- `rol` — perfiles de usuario de la aplicación (Administrador, Gerente de inventario, Cajero/Mesero).
- `usuario` — personas que acceden al sistema; cada usuario *pertenece a* un rol.

**Entidades de inventario**
- `categoria_insumo`, `unidad_medida` — catálogos que *clasifican* y *miden* los insumos.
- `insumo` — materia prima; *se clasifica en* una categoría y *se mide en* una unidad.
- `proveedor` — abastece insumos.
- `compra` — adquisición a un proveedor; *genera* movimientos de entrada.
- `movimiento_inventario` — libro mayor (kardex) de entradas, salidas y ajustes; *afecta* a un insumo.

**Entidades de productos y ventas**
- `categoria_producto`, `producto` — menú del restaurante.
- `receta` y `receta_detalle` — lista de materiales (BOM): qué insumos y cantidades *consume* cada producto.
- `cliente`, `mesa` — datos opcionales de la venta.
- `venta` y `venta_detalle` — transacción de venta y sus renglones.

**Relaciones clave**
- Un `producto` *tiene una* `receta` (1:1); una `receta` *se compone de* varios `receta_detalle` (1:N).
- Una `venta` *contiene* varios `venta_detalle` (1:N); cada renglón *referencia* un `producto`.
- Una `venta` *genera* `movimiento_inventario` de salida (uno por insumo consumido).
- Una `compra` *genera* `movimiento_inventario` de entrada.

*(El diagrama entidad-relación completo está en `.kiro/specs/inventario-pos-restaurante/design.md`, sección Data Models, en notación Mermaid.)*

---

## 5. Modelo Relacional (MR)

Esquema relacional resultante (PK = clave primaria, FK = clave foránea):

```
rol(id_rol PK, nombre)
usuario(id_usuario PK, nombre, usuario, password_hash, id_rol FK→rol, activo)
categoria_insumo(id_categoria PK, nombre)
unidad_medida(id_unidad PK, nombre, abreviatura)
insumo(id_insumo PK, nombre, id_categoria FK→categoria_insumo,
       id_unidad FK→unidad_medida, stock_actual, stock_minimo, costo_unitario, activo)
proveedor(id_proveedor PK, nombre, telefono)
compra(id_compra PK, id_proveedor FK→proveedor, id_usuario FK→usuario, fecha, total)
movimiento_inventario(id_movimiento PK, id_insumo FK→insumo, tipo, signo, cantidad,
       stock_resultante, id_usuario FK→usuario, id_venta FK→venta, id_compra FK→compra, fecha, motivo)
categoria_producto(id_categoria PK, nombre)
producto(id_producto PK, nombre, id_categoria FK→categoria_producto, precio_venta, disponible)
receta(id_receta PK, id_producto FK→producto UNIQUE)
receta_detalle(id_receta_detalle PK, id_receta FK→receta, id_insumo FK→insumo, cantidad,
       UNIQUE(id_receta, id_insumo))
cliente(id_cliente PK, nombre, telefono)
mesa(id_mesa PK, nombre)
venta(id_venta PK, id_usuario FK→usuario, id_mesa FK→mesa, id_cliente FK→cliente,
       fecha, subtotal, descuento, iva, total, estado)
venta_detalle(id_venta_detalle PK, id_venta FK→venta, id_producto FK→producto,
       cantidad, precio_unitario, subtotal)
configuracion(clave PK, valor)
```

Todas las claves foráneas entre entidades transaccionales usan `ON DELETE RESTRICT` para impedir la eliminación de datos referenciados.

---

## 6. Diseño e implementación de la base de datos

La implementación está organizada en scripts SQL ejecutados en orden, ubicados en la carpeta `db/`:

| Script | Contenido | Requisito cubierto |
|---|---|---|
| `01_schema.sql` | Creación de tablas, PK, FK, CHECK, UNIQUE (DDL) | DDL, constraints |
| `02_views_procs_triggers.sql` | Triggers, procedimientos, vistas, config IVA | PL (triggers, procedures) |
| `03_seed.sql` | Inserción de datos de ejemplo (DML) | DML (INSERT) |
| `04_functions.sql` | Funciones almacenadas y vista de rentabilidad | PL (funciones, concatenación) |
| `05_admin.sql` | Usuarios, roles y privilegios de MySQL | Administración de la BD |
| `06_consultas_ejemplo.sql` | Consultas básicas y avanzadas de demostración | SQL básico y avanzado |

**Tipos de datos destacados:** `DECIMAL(12,2)` para montos monetarios, `DECIMAL(12,3)` para cantidades de insumo (admite fracciones como kilos/litros), `ENUM` para el tipo de movimiento y el estado de la venta, `BOOLEAN` para banderas, `DATETIME` con valor por defecto `CURRENT_TIMESTAMP`. Motor **InnoDB** (soporta transacciones y claves foráneas) y codificación **utf8mb4** (soporta tildes y caracteres en español).
---

## 7. Consultas SQL básicas y avanzadas

Ejemplos implementados en `db/06_consultas_ejemplo.sql`. Resumen por tipo:

**SQL básico**
- `SELECT ... WHERE ... ORDER BY`: insumos bajo el mínimo, ordenados por criticidad.

**SQL avanzado**
- **JOIN de varias tablas:** detalle de ventas uniendo `venta`, `usuario`, `venta_detalle` y `producto`.
- **GROUP BY con agregación:** ingreso y número de productos por categoría (con `LEFT JOIN`).
- **Subconsulta (subselect):** productos cuyo precio supera el promedio del menú.
- **Tabla derivada / flotante:** top 3 de insumos más consumidos, a partir de una subconsulta en el `FROM`.
- **Subconsulta correlacionada:** productos que nunca se han vendido (`NOT EXISTS`).
- **HAVING:** filtro sobre grupos de compras por proveedor.

Ejemplo (subconsulta):

```sql
SELECT nombre, precio_venta
  FROM producto
 WHERE precio_venta > (SELECT AVG(precio_venta) FROM producto)
 ORDER BY precio_venta DESC;
```

Ejemplo (tabla derivada):

```sql
SELECT d.id_insumo, i.nombre, d.total_consumido
  FROM (SELECT id_insumo, SUM(cantidad) AS total_consumido
          FROM movimiento_inventario WHERE tipo='SALIDA'
         GROUP BY id_insumo) AS d
  JOIN insumo i ON i.id_insumo = d.id_insumo
 ORDER BY d.total_consumido DESC LIMIT 3;
```

---

## 8. Funciones, procedimientos y triggers (PL)

### Triggers

- **`trg_mov_before_insert`** (BEFORE INSERT en `movimiento_inventario`): calcula el `stock_resultante` a partir del stock vigente y el tipo/signo del movimiento, y rechaza con `SIGNAL` si el resultado sería negativo.
- **`trg_mov_after_insert`** (AFTER INSERT): actualiza `insumo.stock_actual` con el valor calculado.

Se dividen en dos porque en MySQL un trigger AFTER no puede modificar la fila recién insertada. Juntos mantienen el stock siempre consistente ante cualquier entrada, salida o ajuste.

### Procedimientos almacenados

- **`sp_registrar_compra(id_proveedor, id_usuario, renglones JSON, OUT id_compra)`**: transacción que inserta la compra y genera un movimiento de entrada por cada renglón; ante error ejecuta `ROLLBACK` y `RESIGNAL`.
- **`sp_registrar_venta(id_usuario, id_mesa, id_cliente, descuento, renglones JSON, OUT id_venta)`**: transacción que inserta la venta y su detalle (con el precio leído de la propia BD), genera los movimientos de salida según la receta de cada producto, y calcula `subtotal → descuento → IVA → total`. Si algún insumo quedaría en negativo, revierte toda la operación (atomicidad).

Ambos reciben los renglones como un documento **JSON** que expanden a filas con `JSON_TABLE`, manteniendo toda la lógica dentro del procedimiento.

### Funciones (retornan un valor)

| Función | Qué calcula |
|---|---|
| `fn_costo_receta(id_producto)` | Costo de insumos de la receta de un producto |
| `fn_margen_producto(id_producto)` | Precio de venta menos costo de receta |
| `fn_total_vendido_producto(id_producto)` | Ingreso acumulado por ese producto |
| `fn_estado_stock(id_insumo)` | Texto con el estado del stock (usa **CONCAT** y `CASE`) |
| `fn_usuario_rol(id_usuario)` | Nombre del usuario y su rol concatenados |

La función `fn_estado_stock` demuestra **concatenación de cadenas** con `CONCAT` y `FORMAT`.

### Restricciones (constraints)

- **CHECK:** `stock_actual >= 0`, `stock_minimo >= 0`, `costo_unitario >= 0`, `precio_venta > 0`, `cantidad > 0`, y un CHECK condicional que exige `signo` sólo cuando el tipo de movimiento es `AJUSTE`.
- **UNIQUE:** nombre de usuario, una receta por producto, un insumo por receta.
- **FK con ON DELETE RESTRICT:** integridad referencial entre todas las entidades transaccionales.

---

## 9. Administración de usuarios, roles y permisos

Implementado en `db/05_admin.sql`, usando el sistema de **roles nativo de MySQL 8.0**.

**Roles de MySQL**
- `rol_admin` — todos los privilegios sobre el esquema.
- `rol_gerente` — lectura total; escritura en inventario, catálogos, productos y recetas; ejecución de procedimientos/funciones.
- `rol_cajero` — lectura de productos y reportes; inserción de ventas; ejecución de `sp_registrar_venta`.

**Usuarios de MySQL**
- `gs_admin`, `gs_gerente`, `gs_cajero`, cada uno con su rol asignado y activado por defecto.

Ejemplo de concesión de privilegios:

```sql
CREATE ROLE IF NOT EXISTS 'rol_cajero';
GRANT SELECT ON inventario_pos.producto TO 'rol_cajero';
GRANT INSERT ON inventario_pos.venta TO 'rol_cajero';
GRANT EXECUTE ON PROCEDURE inventario_pos.sp_registrar_venta TO 'rol_cajero';
CREATE USER 'gs_cajero'@'%' IDENTIFIED BY 'Cajero#2024';
GRANT 'rol_cajero' TO 'gs_cajero'@'%';
```

Además, la **aplicación** implementa su propio control de acceso por rol: autenticación con JWT y un middleware `requireRole` que autoriza cada endpoint según el rol (Administrador, Gerente, Cajero).

---

## 10. Desarrollo y conexión de la aplicación

**Arquitectura en capas:**

```
React (SPA)  →  API REST (Express + JWT)  →  MySQL 8.0
                                             (tablas, triggers, procedures, functions, views)
```

- El **frontend** (React) nunca habla directamente con MySQL; todas las operaciones pasan por la API.
- El **backend** se conecta con el conector **mysql2** mediante un *pool* de conexiones, ejecuta consultas parametrizadas (previene inyección SQL) y llama a los procedimientos con `CALL`.
- La **autorización** se aplica en el backend por rol, y la integridad final la garantiza la base de datos.

**Endpoints principales:** `/api/auth/login`, `/api/insumos`, `/api/compras`, `/api/ajustes`, `/api/inventario`, `/api/kardex`, `/api/productos`, `/api/ventas`, `/api/reportes/*`.

**Interfaz:** aplicación de marca **GastroStock**, con panel de control (métricas), módulos de inventario, productos/recetas, punto de venta y reportes, con menús adaptados al rol del usuario.

---

## 11. Pruebas de funcionamiento

El proyecto incluye una suite de pruebas automatizadas que se ejecuta contra una base de datos MySQL de prueba:

- **Pruebas de base de datos:** verifican el esquema, los triggers (entrada/salida/ajuste), los procedimientos y las vistas.
- **Pruebas de API:** verifican autenticación, autorización por rol y los flujos de inventario y ventas.
- **Pruebas de componente (frontend):** verifican el menú por rol y el cálculo de totales del POS.
- **Pruebas basadas en propiedades:** 8 propiedades verificadas con 100 casos aleatorios cada una (coherencia del stock, no negatividad, atomicidad de venta y compra, descuento por receta, cálculo del total, autorización).

**Resultado:** 58 pruebas en total (52 backend + 6 frontend), todas exitosas.

**Prueba de integración destacada:** vender 2 pizzas descuenta exactamente harina 500 g, queso 300 g y tomate 200 g (según la receta), y la venta aparece en los reportes del día — confirmando la integración inventario↔ventas de extremo a extremo.

---

## 12. Conclusiones

- Se logró centralizar la lógica de negocio crítica dentro de la base de datos, lo que garantiza la **consistencia del inventario** independientemente de la aplicación cliente.
- El uso de **triggers y procedimientos transaccionales** asegura que una venta y el descuento de sus insumos ocurran de forma atómica: o se registran ambos, o ninguno.
- Las **funciones almacenadas** permiten encapsular cálculos reutilizables (costo de receta, margen) y mantener las consultas legibles.
- El modelo de **roles y privilegios de MySQL**, combinado con la autorización de la aplicación, implementa defensa en profundidad.
- La aplicación demuestra que una base de datos bien diseñada, con integridad referencial y lógica almacenada, es la pieza central de un sistema confiable.

---

## 13. Anexos y scripts SQL

Todos los scripts están en la carpeta `db/`:

| Archivo | Descripción |
|---|---|
| `db/01_schema.sql` | Definición de tablas y restricciones (DDL) |
| `db/02_views_procs_triggers.sql` | Triggers, procedimientos y vistas |
| `db/03_seed.sql` | Datos de ejemplo (DML) |
| `db/04_functions.sql` | Funciones almacenadas y vista de rentabilidad |
| `db/05_admin.sql` | Usuarios, roles y privilegios de MySQL |
| `db/06_consultas_ejemplo.sql` | Consultas básicas y avanzadas de demostración |

**Documentación de diseño adicional** (en `.kiro/specs/inventario-pos-restaurante/`):
- `requirements.md` — requisitos del sistema.
- `design.md` — diseño técnico, diagrama entidad-relación y modelo de datos.
- `tasks.md` — plan de implementación.

**Cómo ejecutar el proyecto:** ver `README.md` (instrucciones con Docker y sin Docker).

**Credenciales de demostración (aplicación):**
- admin / admin123 — Administrador
- gerente / gerente123 — Gerente de inventario
- cajero / cajero123 — Cajero/Mesero

**Usuarios de MySQL (administración de la BD):**
- gs_admin / Admin#2024, gs_gerente / Gerente#2024, gs_cajero / Cajero#2024