# Requirements Document

## Introduction

El Sistema Integral de Inventario + POS para Restaurante es una aplicación web local e interactiva que integra la gestión de inventario con un punto de venta (POS). El sistema permite administrar insumos, compras a proveedores, productos del menú y sus recetas, y registrar ventas que descuentan automáticamente los insumos consumidos según la receta de cada producto.

El proyecto es de carácter académico para una materia de Bases de Datos, por lo que la lógica de negocio relevante reside dentro de la base de datos mediante triggers, vistas, procedimientos almacenados y restricciones (constraints). El stack es Node.js (Express) en el backend, React en el frontend y MySQL 8.0 como motor de base de datos, con un entorno de ejecución local reproducible mediante Docker.

Las áreas funcionales cubiertas son: autenticación y control de acceso por roles, gestión de inventario, compras y proveedores, productos y recetas, POS/ventas, integración inventario-ventas, reportes y requisitos no funcionales del entorno.

## Glossary

- **Sistema**: La aplicación web integral de inventario y POS en su conjunto (backend, frontend y base de datos).
- **Base_De_Datos**: El motor MySQL 8.0 que almacena los datos y ejecuta la lógica de negocio mediante triggers, procedimientos almacenados, vistas y restricciones.
- **Backend**: El servicio Node.js con Express que expone la API y media entre el frontend y la Base_De_Datos.
- **Frontend**: La interfaz de usuario construida en React.
- **Insumo**: Materia prima o producto de consumo del restaurante, con categoría, unidad de medida, stock actual, stock mínimo y costo unitario.
- **Stock_Actual**: Cantidad disponible de un Insumo en un momento dado, mantenida por la Base_De_Datos.
- **Stock_Minimo**: Cantidad umbral de un Insumo por debajo de la cual se dispara una alerta de reposición.
- **Movimiento_Inventario**: Registro de entrada, salida o ajuste de un Insumo que conforma el kardex (libro mayor de inventario).
- **Kardex**: Historial cronológico de todos los Movimientos_Inventario de los Insumos.
- **Compra**: Operación de adquisición de Insumos a un Proveedor que genera Movimientos_Inventario de entrada.
- **Proveedor**: Entidad que suministra Insumos al restaurante.
- **Ajuste_De_Inventario**: Movimiento_Inventario de corrección que modifica el Stock_Actual sin eliminar datos transaccionales.
- **Producto**: Elemento del menú que se vende a los clientes, con precio de venta fijo.
- **Receta**: Lista de materiales (BOM) que define los Insumos y cantidades que consume un Producto.
- **Venta**: Transacción de uno o más Productos a un Cliente, registrada en el POS.
- **POS**: Punto de venta; módulo del Sistema donde se registran las Ventas.
- **IVA**: Impuesto al valor agregado, configurable, aplicado al cálculo del total de una Venta.
- **Descuento**: Reducción opcional aplicada al monto de una Venta.
- **Administrador**: Rol con acceso total al Sistema, incluida la gestión de usuarios y roles.
- **Gerente_De_Inventario**: Rol que gestiona insumos, categorías, proveedores, compras, ajustes, productos y recetas, y consulta reportes, pero no registra Ventas.
- **Cajero_Mesero**: Rol que registra Ventas en el POS y consulta reportes de ventas, pero no gestiona inventario.
- **trg_mov_after_insert**: Trigger que mantiene el Stock_Actual y el stock_resultante al insertar un Movimiento_Inventario.
- **sp_registrar_venta**: Procedimiento almacenado transaccional que registra una Venta, calcula montos y descuenta Insumos según la Receta.
- **sp_registrar_compra**: Procedimiento almacenado transaccional que registra una Compra y genera Movimientos_Inventario de entrada.
- **v_inventario_actual**: Vista que muestra el inventario actual de Insumos con la bandera necesita_reposicion.
- **v_kardex**: Vista que muestra el historial de Movimientos_Inventario.
- **v_ventas_dia**: Vista que muestra las Ventas del día.
- **v_productos_mas_vendidos**: Vista que muestra los Productos ordenados por cantidad vendida.
- **JWT**: Token web JSON utilizado para autenticar y transportar el rol del usuario autenticado.

## Requirements

### Requirement 1: Autenticación de usuarios

**User Story:** Como usuario del Sistema, quiero autenticarme con usuario y contraseña, para acceder a las funciones según mi rol.

#### Acceptance Criteria

1. WHEN un usuario envía credenciales válidas de usuario y contraseña, THE Backend SHALL emitir un JWT que contiene el identificador del usuario y su rol.
2. IF un usuario envía credenciales inválidas, THEN THE Backend SHALL rechazar el acceso y responder con un código de error de autenticación.
3. THE Backend SHALL almacenar las contraseñas de los usuarios como hash generado con bcrypt.
4. WHEN el Backend recibe una solicitud a un recurso protegido con un JWT ausente o inválido, THE Backend SHALL rechazar la solicitud con un código de error de autorización.
5. WHILE un JWT se encuentra expirado, THE Backend SHALL rechazar las solicitudes que lo presenten con un código de error de autorización.

### Requirement 2: Control de acceso por roles

**User Story:** Como Administrador, quiero que el acceso a cada función dependa del rol del usuario, para proteger las operaciones sensibles del Sistema.

#### Acceptance Criteria

1. WHEN un usuario con rol Administrador solicita cualquier operación del Sistema, THE Backend SHALL autorizar la operación.
2. WHEN un usuario con rol Gerente_De_Inventario solicita una operación de gestión de insumos, categorías, proveedores, compras, ajustes, productos, recetas o consulta de reportes, THE Backend SHALL autorizar la operación.
3. IF un usuario con rol Gerente_De_Inventario solicita registrar una Venta, THEN THE Backend SHALL denegar la operación con un código de error de autorización.
4. WHEN un usuario con rol Cajero_Mesero solicita registrar una Venta o consultar reportes de ventas, THE Backend SHALL autorizar la operación.
5. IF un usuario con rol Cajero_Mesero solicita una operación de gestión de inventario, compras, productos o recetas, THEN THE Backend SHALL denegar la operación con un código de error de autorización.
6. WHERE la operación es la gestión de usuarios o de roles, THE Backend SHALL autorizarla únicamente a usuarios con rol Administrador.

### Requirement 3: Gestión de usuarios y roles

**User Story:** Como Administrador, quiero gestionar usuarios y asignarles roles, para controlar quién accede al Sistema y con qué privilegios.

#### Acceptance Criteria

1. WHEN un Administrador crea un usuario con nombre de usuario, contraseña y rol válidos, THE Backend SHALL registrar el usuario con la contraseña almacenada como hash bcrypt.
2. IF un Administrador intenta crear un usuario con un nombre de usuario que ya existe, THEN THE Base_De_Datos SHALL rechazar la operación por violación de restricción de unicidad.
3. WHEN un Administrador actualiza el rol de un usuario existente a un rol válido, THE Backend SHALL persistir el nuevo rol.
4. WHEN un Administrador desactiva un usuario, THE Backend SHALL impedir que ese usuario obtenga un JWT en autenticaciones posteriores.
5. THE Base_De_Datos SHALL definir los roles Administrador, Gerente_De_Inventario y Cajero_Mesero.

### Requirement 4: Gestión de categorías de insumo y unidades de medida

**User Story:** Como Gerente_De_Inventario, quiero gestionar categorías de insumo y unidades de medida, para clasificar y medir correctamente los insumos.

#### Acceptance Criteria

1. WHEN un Gerente_De_Inventario crea una categoría de insumo con nombre válido, THE Backend SHALL registrar la categoría de insumo.
2. WHEN un Gerente_De_Inventario crea una unidad de medida con nombre y abreviatura válidos, THE Backend SHALL registrar la unidad de medida.
3. IF un usuario intenta eliminar una categoría de insumo referenciada por al menos un Insumo, THEN THE Base_De_Datos SHALL rechazar la eliminación mediante una clave foránea con ON DELETE RESTRICT.
4. IF un usuario intenta eliminar una unidad de medida referenciada por al menos un Insumo, THEN THE Base_De_Datos SHALL rechazar la eliminación mediante una clave foránea con ON DELETE RESTRICT.

### Requirement 5: Gestión de insumos

**User Story:** Como Gerente_De_Inventario, quiero administrar los insumos del restaurante, para mantener actualizada la información del inventario.

#### Acceptance Criteria

1. WHEN un Gerente_De_Inventario crea un Insumo con categoría, unidad de medida, stock mínimo y costo unitario válidos, THE Backend SHALL registrar el Insumo con Stock_Actual inicial igual a cero.
2. THE Base_De_Datos SHALL rechazar mediante restricciones CHECK todo Insumo cuyo Stock_Minimo sea negativo o cuyo costo unitario sea negativo.
3. WHEN un Gerente_De_Inventario actualiza los datos de un Insumo existente, THE Backend SHALL persistir los cambios.
4. THE Base_De_Datos SHALL impedir, mediante restricción CHECK, que el Stock_Actual de un Insumo sea negativo.
5. WHEN se consulta la vista v_inventario_actual, THE Base_De_Datos SHALL devolver para cada Insumo su Stock_Actual, su Stock_Minimo y la bandera necesita_reposicion.
6. WHILE el Stock_Actual de un Insumo es menor o igual a su Stock_Minimo, THE Base_De_Datos SHALL marcar la bandera necesita_reposicion de ese Insumo como verdadera en la vista v_inventario_actual.

### Requirement 6: Movimientos de inventario y kardex

**User Story:** Como Gerente_De_Inventario, quiero que cada cambio de inventario quede registrado como movimiento, para disponer de un kardex auditable y un stock siempre consistente.

#### Acceptance Criteria

1. WHEN se inserta un Movimiento_Inventario de entrada por una cantidad determinada, THE trg_mov_after_insert SHALL incrementar el Stock_Actual del Insumo en esa cantidad.
2. WHEN se inserta un Movimiento_Inventario de salida por una cantidad determinada, THE trg_mov_after_insert SHALL disminuir el Stock_Actual del Insumo en esa cantidad.
3. WHEN se inserta un Movimiento_Inventario, THE trg_mov_after_insert SHALL registrar en ese movimiento el stock_resultante igual al Stock_Actual del Insumo después de aplicar el movimiento.
4. THE Base_De_Datos SHALL conservar todos los Movimientos_Inventario sin permitir su eliminación física.
5. WHEN se consulta la vista v_kardex, THE Base_De_Datos SHALL devolver los Movimientos_Inventario con insumo, tipo de movimiento, cantidad, stock_resultante y fecha, ordenados cronológicamente.

### Requirement 7: Compras a proveedores

**User Story:** Como Gerente_De_Inventario, quiero registrar compras a proveedores, para reponer el stock de insumos de forma trazable.

#### Acceptance Criteria

1. WHEN un Gerente_De_Inventario crea un Proveedor con datos válidos, THE Backend SHALL registrar el Proveedor.
2. WHEN un Gerente_De_Inventario registra una Compra con un Proveedor y uno o más renglones de Insumo y cantidad, THE sp_registrar_compra SHALL registrar la Compra y generar un Movimiento_Inventario de entrada por cada renglón dentro de una única transacción.
3. IF ocurre un error durante el registro de una Compra, THEN THE sp_registrar_compra SHALL ejecutar ROLLBACK de la transacción y señalar el error mediante SIGNAL.
4. IF un usuario intenta eliminar un Proveedor referenciado por al menos una Compra, THEN THE Base_De_Datos SHALL rechazar la eliminación mediante una clave foránea con ON DELETE RESTRICT.
5. WHEN una Compra se registra correctamente, THE Base_De_Datos SHALL reflejar el incremento del Stock_Actual de cada Insumo comprado a través del trg_mov_after_insert.

### Requirement 8: Ajustes de inventario

**User Story:** Como Gerente_De_Inventario, quiero corregir el inventario mediante movimientos de ajuste, para reflejar diferencias sin borrar datos transaccionales.

#### Acceptance Criteria

1. WHEN un Gerente_De_Inventario registra un Ajuste_De_Inventario sobre un Insumo con una cantidad de corrección, THE Backend SHALL insertar un Movimiento_Inventario de ajuste que modifique el Stock_Actual mediante el trg_mov_after_insert.
2. THE Base_De_Datos SHALL registrar cada Ajuste_De_Inventario como un Movimiento_Inventario conservado en el Kardex sin eliminar los movimientos previos.
3. IF un Ajuste_De_Inventario dejaría el Stock_Actual de un Insumo en un valor negativo, THEN THE Base_De_Datos SHALL rechazar el movimiento mediante la restricción CHECK de Stock_Actual no negativo.

### Requirement 9: Gestión de productos del menú

**User Story:** Como Gerente_De_Inventario, quiero administrar los productos del menú con su precio de venta, para ofrecerlos en el POS.

#### Acceptance Criteria

1. WHEN un Gerente_De_Inventario crea un Producto con categoría de producto, nombre y precio de venta válidos, THE Backend SHALL registrar el Producto.
2. THE Base_De_Datos SHALL rechazar mediante restricción CHECK todo Producto cuyo precio de venta sea menor o igual a cero.
3. WHEN un Gerente_De_Inventario actualiza los datos de un Producto existente, THE Backend SHALL persistir los cambios.
4. IF un usuario intenta eliminar una categoría de producto referenciada por al menos un Producto, THEN THE Base_De_Datos SHALL rechazar la eliminación mediante una clave foránea con ON DELETE RESTRICT.

### Requirement 10: Gestión de recetas

**User Story:** Como Gerente_De_Inventario, quiero definir la receta de cada producto, para que el Sistema sepa qué insumos y cantidades consume cada venta.

#### Acceptance Criteria

1. WHEN un Gerente_De_Inventario define la Receta de un Producto con uno o más renglones de Insumo y cantidad, THE Backend SHALL registrar cada renglón en receta_detalle asociado al Producto.
2. THE Base_De_Datos SHALL rechazar mediante restricción CHECK todo renglón de receta cuya cantidad sea menor o igual a cero.
3. IF un usuario intenta registrar en una Receta un mismo Insumo más de una vez para el mismo Producto, THEN THE Base_De_Datos SHALL rechazar el duplicado mediante una restricción de unicidad.
4. IF un usuario intenta eliminar un Insumo referenciado por al menos un renglón de receta, THEN THE Base_De_Datos SHALL rechazar la eliminación mediante una clave foránea con ON DELETE RESTRICT.

### Requirement 11: Registro de ventas en el POS

**User Story:** Como Cajero_Mesero, quiero registrar ventas de productos a los clientes, para cobrar y dejar constancia de cada transacción.

#### Acceptance Criteria

1. WHEN un Cajero_Mesero registra una Venta con uno o más renglones de Producto y cantidad, THE sp_registrar_venta SHALL crear la Venta y sus renglones dentro de una única transacción.
2. WHEN sp_registrar_venta calcula una Venta, THE sp_registrar_venta SHALL calcular el subtotal como la suma del precio de venta de cada Producto por su cantidad.
3. WHEN sp_registrar_venta calcula una Venta, THE sp_registrar_venta SHALL aplicar el IVA configurable y el Descuento opcional de la Venta para obtener el total.
4. WHERE una Venta incluye un Descuento, THE sp_registrar_venta SHALL restar el Descuento del subtotal antes de aplicar el IVA.
5. IF ocurre un error durante el registro de una Venta, THEN THE sp_registrar_venta SHALL ejecutar ROLLBACK de la transacción y señalar el error mediante SIGNAL.
6. THE Base_De_Datos SHALL conservar todas las Ventas y sus renglones sin permitir su eliminación física.
7. WHEN un Cajero_Mesero necesita corregir una Venta ya registrada, THE Sistema SHALL registrar la corrección mediante Movimientos_Inventario de ajuste sin eliminar la Venta original.

### Requirement 12: Integración inventario-ventas

**User Story:** Como dueño del restaurante, quiero que cada venta descuente automáticamente los insumos según la receta, para mantener el inventario sincronizado con las ventas.

#### Acceptance Criteria

1. WHEN sp_registrar_venta registra una Venta, THE sp_registrar_venta SHALL generar, por cada Producto vendido, un Movimiento_Inventario de salida por cada Insumo de su Receta en una cantidad igual a la cantidad de receta multiplicada por la cantidad vendida del Producto.
2. WHEN se generan los Movimientos_Inventario de salida de una Venta, THE trg_mov_after_insert SHALL disminuir el Stock_Actual de cada Insumo consumido.
3. IF al registrar una Venta el consumo de un Insumo dejaría su Stock_Actual en un valor negativo, THEN THE sp_registrar_venta SHALL ejecutar ROLLBACK y señalar el error mediante SIGNAL sin persistir la Venta ni los Movimientos_Inventario.
4. THE Base_De_Datos SHALL garantizar que una Venta registrada correctamente y los Movimientos_Inventario de salida de sus Insumos existan de forma conjunta o no existan en absoluto.

### Requirement 13: Reportes

**User Story:** Como Gerente_De_Inventario o Cajero_Mesero, quiero consultar reportes operativos, para tomar decisiones sobre inventario y ventas.

#### Acceptance Criteria

1. WHEN un usuario autorizado consulta el reporte de inventario actual, THE Base_De_Datos SHALL devolver los datos de la vista v_inventario_actual incluyendo la bandera necesita_reposicion de cada Insumo.
2. WHEN un usuario autorizado consulta el reporte de kardex, THE Base_De_Datos SHALL devolver los datos de la vista v_kardex con el historial de Movimientos_Inventario.
3. WHEN un usuario autorizado consulta el reporte de ventas del día, THE Base_De_Datos SHALL devolver los datos de la vista v_ventas_dia correspondientes a la fecha actual.
4. WHEN un usuario autorizado consulta el reporte de productos más vendidos, THE Base_De_Datos SHALL devolver los datos de la vista v_productos_mas_vendidos ordenados por cantidad vendida de forma descendente.

### Requirement 14: Entorno local reproducible

**User Story:** Como evaluador del proyecto, quiero levantar el Sistema de forma local y reproducible, para ejecutarlo sin configuración manual compleja.

#### Acceptance Criteria

1. THE Sistema SHALL proveer un archivo docker-compose que levante un servicio de Base_De_Datos basado en la imagen mysql:8.0 junto con el Backend y el Frontend.
2. WHEN se levanta el entorno con docker-compose por primera vez, THE Base_De_Datos SHALL ejecutar los scripts de esquema y de carga de datos de ejemplo de forma automática.
3. THE Sistema SHALL incluir instrucciones documentadas para ejecutar el entorno sin Docker.
4. THE Sistema SHALL cargar un conjunto de datos de ejemplo (seed) redactado en español que incluya roles, usuarios, insumos, proveedores, productos y recetas.

### Requirement 15: Lógica de negocio en la base de datos

**User Story:** Como docente de Bases de Datos, quiero que la lógica de negocio crítica resida en la base de datos, para evaluar el uso de triggers, procedimientos, vistas y restricciones.

#### Acceptance Criteria

1. THE Base_De_Datos SHALL implementar el trigger trg_mov_after_insert para mantener el Stock_Actual y el stock_resultante de los Movimientos_Inventario.
2. THE Base_De_Datos SHALL implementar los procedimientos almacenados sp_registrar_venta y sp_registrar_compra de forma transaccional, con manejo de errores mediante SIGNAL y ROLLBACK.
3. THE Base_De_Datos SHALL implementar las vistas v_inventario_actual, v_kardex, v_ventas_dia y v_productos_mas_vendidos.
4. THE Base_De_Datos SHALL definir restricciones CHECK para los valores no negativos de stock y los valores positivos de precios y cantidades.
5. THE Base_De_Datos SHALL definir las claves foráneas entre entidades transaccionales con ON DELETE RESTRICT para impedir la eliminación de datos referenciados.
