# Implementation Plan: Inventario + POS Restaurante

## Overview

Plan de implementación incremental y orientado a codificación para el Sistema Integral de Inventario + POS. La secuencia va de abajo hacia arriba: primero el entorno reproducible y la base de datos (esquema, objetos programados y seed), luego la capa de acceso a datos y el backend por módulos (auth, usuarios, inventario, productos/recetas, POS/reportes) y, finalmente, el frontend React y una prueba de integración de extremo a extremo.

La lógica crítica vive en MySQL 8.0 (triggers, procedimientos, vistas, constraints), por lo que la mayoría de las pruebas son de integración contra una base de datos de prueba. Las 8 propiedades de correctitud del diseño se implementan con `fast-check` (mínimo 100 iteraciones cada una): Property 1–7 como pruebas de base de datos (tarea 3) y Property 8 como prueba de API (tarea 10).

Convenciones de las tareas:
- Las tareas marcadas con `*` son pruebas opcionales y pueden omitirse para un MVP más rápido.
- Cada prueba basada en propiedades se etiqueta con un comentario `Feature: inventario-pos-restaurante, Property N: ...`.
- Cada tarea referencia los requisitos que implementa y, cuando aplica, la propiedad de correctitud del diseño.

## Tasks

- [x] 1. Base del proyecto y entorno reproducible
  - Crear la estructura de carpetas `backend/`, `frontend/` y `db/` en la raíz del repositorio.
  - Inicializar `backend/` con Express mínimo y un endpoint `GET /api/health` que responda `{ "status": "ok" }`.
  - Configurar el runner de pruebas (`jest` o `vitest`) y añadir `fast-check`, `supertest` y `mysql2` como dependencias de desarrollo/ejecución del backend.
  - Crear `docker-compose.yml` con un servicio `mysql:8.0` (volumen persistente para los datos y montaje de `db/` en `/docker-entrypoint-initdb.d` para auto-ejecución de scripts), el servicio `backend` y el servicio `frontend`.
  - Escribir `README.md` con los pasos para levantar el entorno con Docker y sin Docker (MySQL local + variables de entorno).
  - [x]* 1.1 Escribir prueba de integración de `/api/health`
    - Verificar que `GET /api/health` responde `200` con el cuerpo esperado usando `supertest`.
    - _Requisitos: R14.1, R14.3_

- [x] 2. Esquema de base de datos (`db/01_schema.sql`)
  - Definir todas las tablas del DDL del diseño con motor InnoDB y `utf8mb4`: `rol`, `usuario`, `categoria_insumo`, `unidad_medida`, `insumo`, `proveedor`, `compra`, `movimiento_inventario`, `categoria_producto`, `producto`, `receta`, `receta_detalle`, `cliente`, `mesa`, `venta`, `venta_detalle`.
  - Declarar PK AUTO_INCREMENT y claves foráneas entre entidades transaccionales con `ON DELETE RESTRICT`.
  - Añadir restricciones `CHECK`: `insumo.stock_actual >= 0`, `insumo.stock_minimo >= 0`, `insumo.costo_unitario >= 0`, `producto.precio_venta > 0`, `receta_detalle.cantidad > 0`, `venta_detalle.cantidad > 0`, `movimiento_inventario.cantidad > 0`, `venta.subtotal/descuento/iva/total >= 0`.
  - Añadir restricciones `UNIQUE`: `usuario.usuario`, `rol.nombre`, `receta.id_producto`, `receta_detalle(id_receta, id_insumo)`.
  - Añadir la columna `movimiento_inventario.signo ENUM('+','-')` con `CHECK` condicional: no nula cuando `tipo = 'AJUSTE'` y nula en los demás tipos.
  - [x]* 2.1 Escribir prueba de BD del esquema
    - Levantar la BD de prueba, ejecutar `01_schema.sql` y verificar vía `information_schema` la existencia de tablas, claves foráneas con regla RESTRICT, `CHECK` y `UNIQUE` declarados.
    - _Requisitos: R4.3, R4.4, R5.2, R5.4, R9.2, R9.4, R10.2, R10.3, R10.4, R15.4, R15.5_

- [x] 3. Objetos programados de BD (`db/02_views_procs_triggers.sql`)
  - [x] 3.1 Implementar la configuración de tasa de IVA y los triggers de movimiento
    - Crear tabla/variable de configuración para la tasa de IVA (configurable).
    - Implementar `trg_mov_before_insert` (BEFORE INSERT): calcular el delta según `tipo`/`signo`, fijar `NEW.stock_resultante = stock_actual + delta` y `SIGNAL SQLSTATE '45000'` si el resultado sería negativo.
    - Implementar `trg_mov_after_insert` (AFTER INSERT): `UPDATE insumo SET stock_actual = NEW.stock_resultante`.
    - _Requisitos: R6.1, R6.2, R6.3, R15.1_
  - [x] 3.2 Implementar `sp_registrar_compra`
    - Procedimiento transaccional con `EXIT HANDLER FOR SQLEXCEPTION` (ROLLBACK + RESIGNAL); insertar `compra`, expandir renglones con `JSON_TABLE`, insertar movimientos `ENTRADA` y actualizar `compra.total`.
    - _Requisitos: R7.2, R7.3, R7.5, R15.2_
  - [x] 3.3 Implementar `sp_registrar_venta`
    - Procedimiento transaccional con `EXIT HANDLER` (ROLLBACK + RESIGNAL); insertar `venta` y `venta_detalle` con precio leído de `producto`, generar movimientos `SALIDA` por receta vía `JSON_TABLE`, calcular `subtotal` → restar `descuento` → aplicar IVA configurable → fijar `total`.
    - _Requisitos: R11.1, R11.2, R11.3, R11.4, R11.5, R12.1, R12.3, R12.4, R15.2_
  - [x] 3.4 Implementar las vistas de reporte
    - `v_inventario_actual` (con bandera `necesita_reposicion`), `v_kardex` (ordenada cronológicamente), `v_ventas_dia` (fecha actual), `v_productos_mas_vendidos` (orden descendente por cantidad).
    - _Requisitos: R5.5, R5.6, R6.5, R13.1, R13.2, R13.3, R13.4, R15.3_
  - [x]* 3.5 Prueba de propiedad: stock coherente tras movimiento (Property 1)
    - **Feature: inventario-pos-restaurante, Property 1: El movimiento de inventario mantiene el stock coherente**
    - Generar insumo y movimientos ENTRADA/SALIDA/AJUSTE válidos; verificar `stock_actual == inicial + delta` y que coincide con `stock_resultante`. Mínimo 100 iteraciones con `fast-check`.
    - _Requisitos: R6.1, R6.2, R6.3_
  - [x]* 3.6 Prueba de propiedad: el stock nunca es negativo (Property 2)
    - **Feature: inventario-pos-restaurante, Property 2: El stock nunca es negativo**
    - Generar secuencias de movimientos; verificar `stock_actual >= 0` y que un movimiento que lo dejaría negativo es rechazado sin alterar el stock. Mínimo 100 iteraciones.
    - _Requisitos: R5.4, R8.3, R12.3_
  - [x]* 3.7 Prueba de propiedad: bandera de reposición (Property 3)
    - **Feature: inventario-pos-restaurante, Property 3: La bandera de reposición refleja el umbral**
    - Generar insumos con stock y stock mínimo variados; verificar que `necesita_reposicion` en `v_inventario_actual` es verdadera si y sólo si `stock_actual <= stock_minimo`. Mínimo 100 iteraciones.
    - _Requisitos: R5.6, R13.1_
  - [x]* 3.8 Prueba de propiedad: total de venta con descuento antes de IVA (Property 4)
    - **Feature: inventario-pos-restaurante, Property 4: El total de la venta aplica descuento antes del IVA**
    - Generar renglones, descuento y tasa IVA; verificar `subtotal = Σ(precio*cantidad)` y `total = (subtotal - descuento) * (1 + tasa_iva)`. Mínimo 100 iteraciones.
    - _Requisitos: R11.2, R11.3, R11.4_
  - [x]* 3.9 Prueba de propiedad: venta descuenta insumos según receta (Property 5)
    - **Feature: inventario-pos-restaurante, Property 5: La venta descuenta los insumos según la receta**
    - Generar productos con recetas y ventas; verificar que cada insumo baja exactamente en Σ(cantidad_receta * cantidad_vendida). Mínimo 100 iteraciones.
    - _Requisitos: R12.1, R12.2_
  - [x]* 3.10 Prueba de propiedad: atomicidad de la venta ante stock insuficiente (Property 6)
    - **Feature: inventario-pos-restaurante, Property 6: Atomicidad de la venta ante stock insuficiente**
    - Generar ventas que exceden el stock; verificar que no queda rastro de `venta`/`venta_detalle`/`movimiento_inventario` y que los stocks no cambian. Mínimo 100 iteraciones.
    - _Requisitos: R12.3, R12.4, R11.5_
  - [x]* 3.11 Prueba de propiedad: atomicidad de la compra ante error (Property 7)
    - **Feature: inventario-pos-restaurante, Property 7: Atomicidad de la compra ante error**
    - Generar compras con un renglón inválido; verificar que no queda rastro de `compra`/`movimiento_inventario` y que los stocks no cambian. Mínimo 100 iteraciones.
    - _Requisitos: R7.2, R7.3_

- [x] 4. Seed en español (`db/03_seed.sql`)
  - Insertar roles (Administrador, Gerente_De_Inventario, Cajero_Mesero) y un usuario por rol con `password_hash` bcrypt.
  - Insertar unidades de medida, categorías de insumo, ~10 insumos con stock y stock mínimo, proveedores, ~6 productos con sus recetas, mesas y la tasa de IVA inicial.
  - [x]* 4.1 Prueba de BD del seed
    - Ejecutar en orden `01_schema.sql`, `02_views_procs_triggers.sql` y `03_seed.sql`; verificar conteos mínimos (3 roles, ≥3 usuarios, ~10 insumos, ~6 productos con receta, tasa IVA presente).
    - _Requisitos: R3.5, R14.4_

- [x] 5. Checkpoint - Verificar capa de base de datos
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Capa de acceso a datos y configuración del backend
  - Implementar el pool `mysql2/promise` y utilidades para `CALL` con parámetros `OUT` y serialización/deserialización de JSON de renglones.
  - Cargar configuración desde variables de entorno (secreto JWT, credenciales de BD, tasa de IVA si aplica a nivel app).
  - Implementar el middleware `errorHandler` que mapea `errno`/`SIGNAL` a HTTP: `1062` → 409, `1451`/`1452` → 409, `3819` → 422, `45000` → 409, devolviendo `{ "error": "<mensaje en español>" }`.
  - [x]* 6.1 Escribir prueba unitaria del `errorHandler`
    - Verificar el mapeo de cada código de error a su estado HTTP y cuerpo JSON.
    - _Requisitos: Error Handling del diseño (R7.3, R11.5, R12.3, R3.2, R10.3, R4.3, R4.4)_

- [x] 7. Autenticación y autorización
  - Implementar `POST /api/auth/login`: comparar contraseña con bcrypt, rechazar si el usuario está inactivo y emitir un JWT con `{ id_usuario, rol }`.
  - Implementar `requireAuth` (verifica firma y expiración del JWT) y `requireRole(...roles)`.
  - [x]* 7.1 Escribir pruebas de API de autenticación
    - Login válido (200 + JWT), credenciales inválidas (401), usuario inactivo (sin JWT), JWT ausente/expirado en recurso protegido (401) con `supertest`.
    - _Requisitos: R1.1, R1.2, R1.3, R1.4, R1.5, R3.4_

- [x] 8. API de Usuarios (Admin)
  - Implementar CRUD `GET/POST/PUT/DELETE /api/usuarios` con hash bcrypt al crear/actualizar contraseña y manejo de unicidad de `usuario`, protegido con `requireRole(Admin)`.
  - [x]* 8.1 Escribir pruebas de API de usuarios
    - Crear/actualizar usuario, usuario duplicado → 409, y 403 para roles no administradores.
    - _Requisitos: R3.1, R3.2, R3.3, R2.6_

- [x] 9. API de Inventario
  - [x] 9.1 Implementar CRUD de catálogos de inventario
    - `GET/POST/PUT/DELETE` de insumos, `categorias-insumo`, `unidades` y `proveedores` con `requireRole(Admin, Gerente)`; respetar CHECK y FK RESTRICT.
    - _Requisitos: R4.1, R4.2, R4.3, R4.4, R5.1, R5.2, R5.3, R7.1, R7.4_
  - [x] 9.2 Implementar compras, ajustes y consultas de inventario
    - `POST /api/compras` (`CALL sp_registrar_compra`), `POST /api/ajustes` (INSERT de movimiento AJUSTE con signo), `GET /api/inventario` (`v_inventario_actual`), `GET /api/kardex` (`v_kardex`), con `requireRole(Admin, Gerente)`.
    - _Requisitos: R6.5, R7.2, R7.5, R8.1, R8.2, R8.3, R13.1, R13.2_
  - [x]* 9.3 Escribir pruebas de API de inventario
    - Compra actualiza stock y kardex; ajuste positivo y negativo; FK RESTRICT al eliminar referenciado → 409; Cajero recibe 403 en endpoints de inventario.
    - _Requisitos: R5.5, R6.5, R7.2, R7.4, R8.1, R13.1, R13.2, R2.5_

- [x] 10. API de Productos y Recetas (Admin/Gerente)
  - Implementar CRUD `GET/POST/PUT/DELETE /api/productos` y `GET/POST/PUT /api/recetas` con `requireRole(Admin, Gerente)`, respetando `CHECK (precio_venta > 0)`, `CHECK (cantidad > 0)` y `UNIQUE (id_receta, id_insumo)`.
  - [x]* 10.1 Escribir pruebas de API de productos y recetas
    - Precio ≤ 0 → 422; insumo duplicado en receta → 409; eliminar insumo referenciado → 409; Cajero recibe 403.
    - _Requisitos: R9.1, R9.2, R9.3, R9.4, R10.1, R10.2, R10.3, R10.4, R2.5_

- [x] 11. API del POS y Reportes
  - Implementar `GET /api/productos?disponible=1` (`requireRole(Admin, Cajero)`), `POST /api/ventas` (`CALL sp_registrar_venta`, `requireRole(Admin, Cajero)`), `GET /api/reportes/ventas-dia` y `GET /api/reportes/productos-mas-vendidos` (`requireRole(Admin, Gerente, Cajero)`).
  - [x]* 11.1 Escribir pruebas de API del POS y reportes
    - Venta calcula total con IVA/descuento y descuenta insumos; venta sin stock → rollback y 409; Gerente no puede vender (403); reportes devuelven datos de las vistas.
    - _Requisitos: R11.1, R11.2, R11.3, R11.4, R12.1, R12.2, R12.3, R13.3, R13.4, R2.3_
  - [x]* 11.2 Prueba de propiedad: autorización por rol (Property 8)
    - **Feature: inventario-pos-restaurante, Property 8: La autorización por rol es consistente con el rol del usuario**
    - Generar la matriz rol × endpoint y verificar que la solicitud se autoriza si y sólo si el rol pertenece al conjunto permitido del endpoint; de lo contrario 401/403. Mínimo 100 iteraciones con `fast-check`.
    - _Requisitos: R2.1, R2.2, R2.3, R2.4, R2.5, R2.6_

- [x] 12. Checkpoint - Verificar backend completo
  - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Frontend base (React SPA)
  - Crear la SPA React con cliente HTTP que adjunta `Authorization: Bearer`, pantalla de Login, almacenamiento del token y layout/navegación cuyo menú se renderiza según el rol del JWT.
  - [x]* 13.1 Escribir pruebas de componente del frontend base
    - Render de enlaces de navegación según rol; flujo de login con backend mockeado.
    - _Requisitos: R1.1, R2_

- [x] 14. Frontend Inventario
  - Implementar pantallas de insumos (resaltando `necesita_reposicion`), compras, ajustes y kardex, consumiendo los endpoints de la tarea 9.
  - [x]* 14.1 Escribir pruebas de componente de inventario
    - Render del resaltado de reposición; formularios de compra y ajuste con backend mockeado.
    - _Requisitos: R5.5, R5.6, R6.5, R7, R8, R13.1, R13.2_

- [x] 15. Frontend Productos/Recetas
  - Implementar la gestión del menú (productos) y de las recetas (BOM), consumiendo los endpoints de la tarea 10.
  - [x]* 15.1 Escribir pruebas de componente de productos/recetas
    - Render y validación de formularios de producto y receta con backend mockeado.
    - _Requisitos: R9, R10_

- [x] 16. Frontend POS
  - Implementar selección de productos disponibles, carrito, descuento, cálculo del total visible, confirmación de venta y ticket simple, consumiendo los endpoints de la tarea 11.
  - [x]* 16.1 Escribir prueba de componente del cálculo de total del POS
    - Verificar con un ejemplo numérico que el total mostrado aplica descuento antes del IVA (ejemplo a nivel UI de Property 4).
    - _Requisitos: R11.2, R11.3, R11.4_

- [x] 17. Frontend Reportes y cierre de integración
  - Implementar las pantallas de ventas del día y productos más vendidos, consumiendo los endpoints de reportes.
  - [x]* 17.1 Escribir prueba de integración de extremo a extremo
    - Flujo login → registrar venta → verificar que el inventario descuenta insumos y que los reportes de ventas reflejan la venta, contra la BD de prueba.
    - _Requisitos: R12.1, R12.2, R13.3, R13.4_

- [x] 18. Checkpoint final - Verificar sistema completo
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Las tareas marcadas con `*` son pruebas opcionales y pueden omitirse para un MVP más rápido; las tareas de implementación centrales nunca son opcionales.
- Cada tarea referencia requisitos específicos para trazabilidad.
- Los checkpoints aseguran validación incremental de la capa de BD, del backend y del sistema completo.
- Las 8 propiedades de correctitud del diseño se cubren con exactamente una prueba basada en propiedades cada una: Property 1–7 en las tareas 3.5–3.11 (pruebas de BD) y Property 8 en la tarea 11.2 (prueba de API).
- Las pruebas basadas en propiedades usan `fast-check` con mínimo 100 iteraciones y la etiqueta `Feature: inventario-pos-restaurante, Property N: ...`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["3.1"] },
    { "id": 2, "tasks": ["3.2", "3.3", "3.4"] },
    { "id": 3, "tasks": ["3.5", "3.6", "3.7", "3.8", "3.9", "3.10", "3.11", "4.1"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6.1", "7.1"] },
    { "id": 6, "tasks": ["8.1", "9.1"] },
    { "id": 7, "tasks": ["9.2", "9.3", "10.1"] },
    { "id": 8, "tasks": ["11.1", "11.2"] },
    { "id": 9, "tasks": ["12"] },
    { "id": 10, "tasks": ["13.1"] },
    { "id": 11, "tasks": ["14.1", "15.1", "16.1"] },
    { "id": 12, "tasks": ["17.1"] },
    { "id": 13, "tasks": ["18"] }
  ]
}
```
