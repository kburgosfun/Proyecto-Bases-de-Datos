# -*- coding: utf-8 -*-
"""Genera el Informe del Parcial 3 de GastroStock en Word, replicando el
formato de los trabajos previos de la materia (Times New Roman, justificado,
interlineado sencillo, márgenes 2.54 cm, portada del Primer Parcial y
secciones en numeración romana con títulos en color terracota).

Sigue la estructura recomendada del informe (16 secciones):
 1. Portada                                   9.  Arquitectura de la aplicación y conexión
 2. Introducción                              10. Implementación de SQL básico y avanzado
 3. Planteamiento del problema                11. Funciones, procedimientos y triggers
 4. Objetivos generales y específicos         12. Administración, usuarios, roles y permisos
 5. Requerimientos funcionales y no func.     13. Evidencias del funcionamiento de la app
 6. Modelo entidad-relación                   14. Pruebas y resultados
 7. Modelo relacional                         15. Conclusiones
 8. Diccionario de datos                      16. Anexos y scripts SQL
"""
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

FUENTE = "Times New Roman"
MONO = "Courier New"
TERRACOTA = RGBColor(0xC2, 0x41, 0x0C)
OLIVA = RGBColor(0x4D, 0x7C, 0x3A)
CAFE = RGBColor(0x3A, 0x2A, 0x1C)
IMG = "docs_img"

doc = Document()

# ---- Configuración de página y estilo Normal ----
sec = doc.sections[0]
sec.page_width = Cm(21.0); sec.page_height = Cm(29.7)
sec.top_margin = sec.bottom_margin = Cm(2.54)
sec.left_margin = sec.right_margin = Cm(2.54)

normal = doc.styles["Normal"]
normal.font.name = FUENTE
normal.font.size = Pt(10)
normal.paragraph_format.line_spacing = 1.0
normal.paragraph_format.space_after = Pt(4)
rpr = normal.element.get_or_add_rPr(); rf = rpr.get_or_add_rFonts()
rf.set(qn('w:eastAsia'), FUENTE)


def _set_font(run, size=10, bold=False, italic=False, mono=False, color=None):
    run.font.name = MONO if mono else FUENTE
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    if color is not None:
        run.font.color.rgb = color
    r = run._element
    rPr = r.get_or_add_rPr(); rf = rPr.get_or_add_rFonts()
    rf.set(qn('w:ascii'), MONO if mono else FUENTE)
    rf.set(qn('w:hAnsi'), MONO if mono else FUENTE)


def parr(texto="", size=10, bold=False, italic=False, align="justify", space_after=4, color=None):
    p = doc.add_paragraph()
    a = {"justify": WD_ALIGN_PARAGRAPH.JUSTIFY, "center": WD_ALIGN_PARAGRAPH.CENTER,
         "left": WD_ALIGN_PARAGRAPH.LEFT}[align]
    p.alignment = a
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.0
    if texto:
        r = p.add_run(texto); _set_font(r, size, bold, italic, color=color)
    return p


def seccion(num_romano, titulo):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(10); p.paragraph_format.space_after = Pt(4)
    r = p.add_run("%s. %s" % (num_romano, titulo.upper()))
    _set_font(r, 11, bold=True, color=TERRACOTA)
    return p


def subtitulo(titulo):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(6); p.paragraph_format.space_after = Pt(2)
    r = p.add_run(titulo); _set_font(r, 10, bold=True, italic=True, color=CAFE)
    return p


def codigo(lineas):
    """Bloque de código corto en Courier New con fondo gris claro."""
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.5)
    p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.0
    for i, ln in enumerate(lineas):
        r = p.add_run(ln + ("\n" if i < len(lineas) - 1 else ""))
        _set_font(r, 8.5, mono=True, color=CAFE)
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear'); shd.set(qn('w:fill'), 'F5EEE3')
    pPr.append(shd)
    return p


def vineta(texto, bold_prefix=None):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.left_indent = Cm(0.6)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.0
    r0 = p.add_run("•  "); _set_font(r0, 10)
    if bold_prefix:
        rb = p.add_run(bold_prefix); _set_font(rb, 10, bold=True)
    r = p.add_run(texto); _set_font(r, 10)
    return p


def imagen(ruta, ancho_cm=16, titulo=""):
    if os.path.exists(ruta):
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(ruta, width=Cm(ancho_cm))
    else:
        parr("[ Insertar aquí la imagen: %s ]" % ruta, align="center", italic=True)
    if titulo:
        parr(titulo, align="center", size=9, italic=True, space_after=6)


def _celda(cell, texto, bold=False, size=8.5, color=None, mono=False, fill=None):
    cell.paragraphs[0].paragraph_format.space_after = Pt(1)
    cell.paragraphs[0].paragraph_format.line_spacing = 1.0
    r = cell.paragraphs[0].add_run(texto)
    _set_font(r, size, bold=bold, color=color, mono=mono)
    if fill:
        tcPr = cell._tc.get_or_add_tcPr()
        shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear'); shd.set(qn('w:fill'), fill)
        tcPr.append(shd)


def tabla(encabezados, filas, anchos=None):
    t = doc.add_table(rows=1, cols=len(encabezados))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.style = "Table Grid"
    for j, h in enumerate(encabezados):
        _celda(t.rows[0].cells[j], h, bold=True, size=8.5, color=RGBColor(0xFF, 0xFF, 0xFF), fill="C2410C")
    for fila in filas:
        celdas = t.add_row().cells
        for j, val in enumerate(fila):
            _celda(celdas[j], val, size=8.5, mono=(j == 0 and len(fila) > 2))
    if anchos:
        for row in t.rows:
            for j, w in enumerate(anchos):
                row.cells[j].width = Cm(w)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


# =====================================================================
# 1. PORTADA
# =====================================================================
doc.add_paragraph()
parr("INFORME PARCIAL #3", size=16, bold=True, align="center", space_after=4)
parr("GastroStock — Sistema Integral de Inventario y Punto de Venta para Restaurante",
     size=12, bold=True, align="center", space_after=14)

parr("Grupo 4", size=11, bold=True, align="center", space_after=6)
parr("Integrantes:", size=11, bold=True, align="center", space_after=1)
parr("Kevin Esteban Burgos Florez", size=11, align="center", space_after=1)
parr("David Santiago Romero Trujillo", size=11, align="center", space_after=1)
parr("Laura Daniela Castro Gómez", size=11, align="center", space_after=6)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("kburgosf@unal.edu.co    laucatrogo@unal.edu.co    daromerot@unal.edu.co")
_set_font(r, 9, mono=True)

doc.add_paragraph()
parr("Profesor:", size=11, bold=True, align="center", space_after=1)
parr("Rafael Antonio Acosta Rodríguez", size=11, align="center", space_after=8)
parr("Materia: Bases de Datos", size=11, bold=True, align="center", space_after=12)
parr("UNIVERSIDAD NACIONAL DE COLOMBIA", size=12, bold=True, align="center", space_after=1)
parr("FACULTAD DE INGENIERÍA", size=12, bold=True, align="center", space_after=1)
parr("Departamento de Ingeniería de Sistemas e Industrial", size=10, align="center", space_after=1)
parr("Bogotá D.C., Colombia", size=11, align="center", space_after=1)
parr("2026", size=11, align="center", space_after=12)

# Resumen
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
r = p.add_run("Resumen— "); _set_font(r, 10, bold=True)
r = p.add_run(
    "En este tercer parcial se desarrolló por completo GastroStock, una aplicación web que "
    "integra la gestión de inventario de un restaurante con un punto de venta (POS). "
    "Partiendo del modelado entidad-relación y relacional trabajado en las entregas previas, "
    "se implementó la base de datos en MySQL 8.0 normalizada hasta la tercera forma normal, "
    "con la lógica de negocio crítica residiendo dentro del motor mediante restricciones de "
    "integridad, triggers, procedimientos almacenados, funciones y vistas. Cada venta "
    "descuenta automáticamente los insumos consumidos según la receta del producto, "
    "manteniendo el stock consistente de forma transaccional. Alrededor de la base de datos "
    "se construyó una aplicación de tres capas (React, Node.js/Express y MySQL) con "
    "autenticación JWT y control de acceso por roles, tanto en la aplicación como a nivel de "
    "usuarios y privilegios del propio motor. El resultado se validó con una suite de pruebas "
    "automatizadas que cubre esquema, triggers, procedimientos, vistas, API y autorización.")
_set_font(r, 10)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
r = p.add_run("Palabras clave— "); _set_font(r, 10, bold=True, italic=True)
r = p.add_run("bases de datos relacionales, normalización, MySQL, triggers, procedimientos "
              "almacenados, vistas, integridad referencial, roles y privilegios.")
_set_font(r, 10, italic=True)

doc.add_page_break()

# =====================================================================
# 2. INTRODUCCIÓN
# =====================================================================
seccion("I", "Introducción")
parr("GastroStock es una aplicación web que integra la gestión de inventario de un "
     "restaurante con su punto de venta (POS). Los productos del menú tienen una receta "
     "—una lista de insumos y cantidades— de modo que, al registrarse una venta, el sistema "
     "descuenta automáticamente dichos insumos del stock. Así, el inventario y las ventas, "
     "que en la operación real suelen gestionarse por separado, quedan sincronizados.")
parr("Este informe corresponde al tercer parcial de la materia y recoge el proyecto completo: "
     "se retoma el modelado entidad-relación y relacional de las entregas anteriores y se "
     "lleva hasta una implementación física funcional. El énfasis se mantiene en la base de "
     "datos, pues la lógica de negocio relevante (actualización de stock, registro "
     "transaccional de ventas y compras, cálculo de totales y reportes) reside dentro de "
     "MySQL 8.0 mediante triggers, procedimientos almacenados, funciones, vistas y "
     "restricciones. La aplicación (backend Node.js + Express conectado con el controlador "
     "mysql2, análogo a JDBC/ODBC; frontend React) actúa como capa de servicio que consume "
     "esos objetos.")
subtitulo("Tecnologías utilizadas")
tabla(["Componente", "Tecnología"],
      [["Base de datos", "MySQL 8.0 (motor InnoDB, charset utf8mb4)"],
       ["Backend (capa de servicio)", "Node.js + Express"],
       ["Conector a la base de datos", "mysql2 (driver nativo, análogo a JDBC/ODBC)"],
       ["Frontend", "React + Vite"],
       ["Autenticación", "JWT + bcrypt"],
       ["Entorno de ejecución", "Docker Compose (reproducible)"]],
      anchos=[6.0, 10.0])

# =====================================================================
# 3. PLANTEAMIENTO DEL PROBLEMA
# =====================================================================
seccion("II", "Planteamiento del problema")
parr("En un restaurante, el inventario de insumos y el registro de ventas suelen "
     "administrarse de forma independiente. Esta separación provoca que no se conozca en "
     "tiempo real cuánto insumo queda tras cada venta, que falten insumos en plena operación "
     "y que no exista trazabilidad entre lo que se vende y lo que se consume. El problema "
     "concreto que resuelve GastroStock se resume en cuatro puntos:")
vineta("cada plato vendido consume insumos, pero sin un sistema integrado el inventario no "
       "refleja ese consumo.", "Descontrol del stock: ")
vineta("no se dispone de un aviso cuando un insumo está por agotarse.",
       "Falta de alertas de reposición: ")
vineta("no existe un historial auditable de entradas y salidas de inventario (kardex).",
       "Ausencia de trazabilidad: ")
vineta("el punto de venta y el control de insumos no se comunican entre sí.",
       "Separación entre ventas e inventario: ")
parr("La solución integra ambos módulos de modo que una venta impacta el inventario de forma "
     "automática y transaccional (todo o nada), evita dejar el stock en negativo y genera "
     "alertas y reportes para la toma de decisiones. La regla central del diseño es que esa "
     "integridad la garantiza la base de datos, no la aplicación cliente.")

# =====================================================================
# 4. OBJETIVOS
# =====================================================================
seccion("III", "Objetivos")
subtitulo("Objetivo general")
parr("Diseñar e implementar una base de datos relacional, junto con su aplicación de "
     "servicio, que gestione de forma integral el inventario y las ventas de un restaurante, "
     "garantizando la consistencia del stock mediante lógica de negocio almacenada en la "
     "propia base de datos.")
subtitulo("Objetivos específicos")
for t in [
    "Modelar el dominio del restaurante mediante un Modelo Entidad-Relación y su "
    "correspondiente Modelo Relacional.",
    "Normalizar el esquema hasta la tercera forma normal (3FN) para eliminar redundancias y "
    "anomalías de inserción, actualización y borrado.",
    "Implementar el esquema con restricciones de integridad: claves primarias y foráneas "
    "(con ON DELETE RESTRICT), restricciones CHECK y UNIQUE.",
    "Programar la lógica de negocio dentro de la base de datos usando triggers, "
    "procedimientos almacenados y funciones.",
    "Descontar automáticamente los insumos de inventario al registrar una venta, según la "
    "receta del producto, dentro de una transacción atómica.",
    "Implementar control de acceso por roles tanto en la aplicación (JWT) como a nivel de "
    "usuarios y privilegios del motor MySQL.",
    "Desarrollar consultas SQL básicas y avanzadas (JOIN, GROUP BY, subconsultas, tablas "
    "derivadas, HAVING).",
    "Construir una aplicación web de tres capas que permita interactuar con la base de datos "
    "de forma visual y levantarla de manera reproducible con Docker.",
]:
    vineta(t)

# =====================================================================
# 5. REQUERIMIENTOS FUNCIONALES Y NO FUNCIONALES
# =====================================================================
seccion("IV", "Requerimientos funcionales y no funcionales")
parr("A continuación se resumen los requisitos planteados para el sistema, agrupando los "
     "quince requisitos del documento de especificación, e indicando la parte de la "
     "implementación que los hace posibles. Varios de ellos recogen directamente lo exigido "
     "por el profesor en la materia: uso de DDL y DML, normalización, restricciones, "
     "triggers, procedimientos, funciones, vistas, consultas básicas y avanzadas, y "
     "administración de usuarios, roles y permisos.")
subtitulo("Requerimientos funcionales")
tabla(["#", "Requerimiento", "Implementado mediante"],
      [["RF1", "Autenticación de usuarios con usuario y contraseña",
        "Login con bcrypt y emisión de JWT (authController)"],
       ["RF2", "Control de acceso por rol en cada operación",
        "Middleware requireRole + roles de MySQL"],
       ["RF3", "Gestión de usuarios y asignación de roles",
        "CRUD de usuarios (solo Administrador), UNIQUE en usuario"],
       ["RF4", "Gestión de categorías de insumo y unidades de medida",
        "CRUD + FK ON DELETE RESTRICT"],
       ["RF5", "Gestión de insumos con stock mínimo y costo",
        "CRUD + CHECK de no negatividad; vista v_inventario_actual"],
       ["RF6", "Movimientos de inventario y kardex auditable",
        "Tabla movimiento_inventario + trg_mov_*; vista v_kardex"],
       ["RF7", "Compras a proveedores que reponen stock",
        "sp_registrar_compra (transaccional) + movimientos ENTRADA"],
       ["RF8", "Ajustes de inventario sin borrar datos",
        "Movimiento tipo AJUSTE con signo; CHECK stock >= 0"],
       ["RF9", "Gestión de productos del menú con precio",
        "CRUD + CHECK precio_venta > 0"],
       ["RF10", "Gestión de recetas (insumos por producto)",
        "receta / receta_detalle; UNIQUE(receta, insumo)"],
       ["RF11", "Registro de ventas en el POS",
        "sp_registrar_venta (transaccional)"],
       ["RF12", "Integración inventario-ventas automática",
        "Movimientos SALIDA según receta dentro de la venta"],
       ["RF13", "Reportes operativos de inventario y ventas",
        "Vistas v_inventario_actual, v_kardex, v_ventas_dia, v_productos_mas_vendidos"],
       ["RF14", "Entorno local reproducible",
        "docker-compose; carga automática de scripts y seed en español"],
       ["RF15", "Lógica de negocio en la base de datos",
        "Triggers, procedimientos, funciones, vistas y constraints"]],
      anchos=[1.2, 7.3, 7.5])

subtitulo("Requerimientos no funcionales")
vineta("las contraseñas se almacenan con hash bcrypt y las consultas se ejecutan "
       "parametrizadas para prevenir inyección SQL; el acceso se protege con JWT y "
       "autorización por rol en cada endpoint.", "Seguridad: ")
vineta("la lógica crítica reside en la base de datos, por lo que las reglas se cumplen con "
       "independencia del cliente que se conecte (aplicación, script o MySQL Workbench).",
       "Integridad y consistencia: ")
vineta("el entorno completo se levanta con un solo comando de Docker Compose y los scripts "
       "SQL se ejecutan automáticamente al inicializar la base de datos.",
       "Reproducibilidad: ")
vineta("el backend accede a MySQL mediante un pool de conexiones del controlador mysql2, lo "
       "que permite atender varias solicitudes concurrentes.", "Concurrencia: ")
vineta("codificación utf8mb4 en servidor y scripts para soportar correctamente tildes y la "
       "letra ñ del contenido en español.", "Localización: ")
vineta("el código se organiza en capas (rutas, controladores, acceso a datos) y la base de "
       "datos en scripts numerados por responsabilidad.", "Mantenibilidad: ")

# =====================================================================
# 6. MODELO ENTIDAD-RELACIÓN (MER)
# =====================================================================
seccion("V", "Modelo entidad-relación (MER)")
parr("A partir del análisis del dominio se identificaron tres grupos de entidades: "
     "seguridad (rol, usuario), inventario (categoria_insumo, unidad_medida, insumo, "
     "proveedor, compra, movimiento_inventario) y ventas (categoria_producto, producto, "
     "receta, receta_detalle, cliente, mesa, venta, venta_detalle). La entidad "
     "movimiento_inventario actúa como libro mayor (kardex): el stock de un insumo no se "
     "edita directamente, sino que es el resultado acumulado de todos sus movimientos.")
parr("La relación entre producto e insumo es de muchos a muchos (N:M) y se resuelve con las "
     "entidades receta y receta_detalle, que funcionan como lista de materiales (BOM) de "
     "cada producto. La Figura 1 presenta el MER con sus cardinalidades (PK = clave "
     "primaria, FK = clave foránea).")
imagen(os.path.join(IMG, "mer.png"), 16.8, "Figura 1. Modelo Entidad-Relación de GastroStock.")

# =====================================================================
# 7. MODELO RELACIONAL (MR)
# =====================================================================
seccion("VI", "Modelo relacional (MR)")
parr("El MER se tradujo al Modelo Relacional de la Figura 2, donde cada entidad es una "
     "tabla, las relaciones se materializan con claves foráneas y las reglas de dominio con "
     "restricciones CHECK y UNIQUE. Todas las claves foráneas entre entidades "
     "transaccionales usan ON DELETE RESTRICT para impedir el borrado de datos "
     "referenciados.")
imagen(os.path.join(IMG, "mr.png"), 16.8, "Figura 2. Modelo Relacional (esquema de tablas).")
parr("Esquema relacional resultante (PK = clave primaria, FK = clave foránea):")
codigo([
    "rol(id_rol PK, nombre UQ)",
    "usuario(id_usuario PK, nombre, usuario UQ, password_hash, id_rol FK, activo)",
    "categoria_insumo(id_categoria PK, nombre)",
    "unidad_medida(id_unidad PK, nombre, abreviatura)",
    "insumo(id_insumo PK, nombre, id_categoria FK, id_unidad FK,",
    "       stock_actual, stock_minimo, costo_unitario, activo)",
    "proveedor(id_proveedor PK, nombre, telefono)",
    "compra(id_compra PK, id_proveedor FK, id_usuario FK, fecha, total)",
    "movimiento_inventario(id_movimiento PK, id_insumo FK, tipo, signo, cantidad,",
    "       stock_resultante, id_usuario FK, id_venta FK, id_compra FK, fecha, motivo)",
    "categoria_producto(id_categoria PK, nombre)",
    "producto(id_producto PK, nombre, id_categoria FK, precio_venta, disponible)",
    "receta(id_receta PK, id_producto FK UQ)",
    "receta_detalle(id_receta_detalle PK, id_receta FK, id_insumo FK, cantidad,",
    "       UNIQUE(id_receta, id_insumo))",
    "cliente(id_cliente PK, nombre, telefono)",
    "mesa(id_mesa PK, nombre)",
    "venta(id_venta PK, id_usuario FK, id_mesa FK, id_cliente FK, fecha,",
    "       subtotal, descuento, iva, total, estado)",
    "venta_detalle(id_venta_detalle PK, id_venta FK, id_producto FK,",
    "       cantidad, precio_unitario, subtotal)",
    "configuracion(clave PK, valor)",
])

# =====================================================================
# 8. DICCIONARIO DE DATOS
# =====================================================================
seccion("VII", "Diccionario de datos")
parr("El diccionario de datos documenta las tablas principales del esquema, el tipo de cada "
     "columna y las restricciones asociadas. Se presentan las tablas más representativas; el "
     "detalle completo está en el script db/01_schema.sql (ver Anexos).")

subtitulo("Tabla: insumo (materia prima del restaurante)")
tabla(["Columna", "Tipo", "Restricción / Descripción"],
      [["id_insumo", "INT", "PK, AUTO_INCREMENT"],
       ["nombre", "VARCHAR(120)", "NOT NULL"],
       ["id_categoria", "INT", "FK -> categoria_insumo (ON DELETE RESTRICT)"],
       ["id_unidad", "INT", "FK -> unidad_medida (ON DELETE RESTRICT)"],
       ["stock_actual", "DECIMAL(12,3)", "CHECK >= 0; lo mantiene el trigger"],
       ["stock_minimo", "DECIMAL(12,3)", "CHECK >= 0; umbral de reposición"],
       ["costo_unitario", "DECIMAL(12,2)", "CHECK >= 0"],
       ["activo", "BOOLEAN", "DEFAULT TRUE"]],
      anchos=[3.8, 3.4, 8.8])

subtitulo("Tabla: movimiento_inventario (kardex)")
tabla(["Columna", "Tipo", "Restricción / Descripción"],
      [["id_movimiento", "INT", "PK, AUTO_INCREMENT"],
       ["id_insumo", "INT", "FK -> insumo"],
       ["tipo", "ENUM(ENTRADA,SALIDA,AJUSTE)", "NOT NULL"],
       ["signo", "ENUM('+','-')", "obligatorio solo si tipo = AJUSTE (CHECK)"],
       ["cantidad", "DECIMAL(12,3)", "CHECK > 0"],
       ["stock_resultante", "DECIMAL(12,3)", "lo calcula el trigger BEFORE INSERT"],
       ["id_usuario", "INT", "FK -> usuario"],
       ["id_venta", "INT", "FK -> venta (NULL si no proviene de una venta)"],
       ["id_compra", "INT", "FK -> compra (NULL si no proviene de una compra)"],
       ["fecha", "DATETIME", "DEFAULT CURRENT_TIMESTAMP"],
       ["motivo", "VARCHAR(200)", "descripción opcional"]],
      anchos=[3.6, 4.4, 8.0])

subtitulo("Tabla: venta y venta_detalle (POS)")
tabla(["Columna", "Tipo", "Restricción / Descripción"],
      [["venta.id_venta", "INT", "PK, AUTO_INCREMENT"],
       ["venta.id_usuario", "INT", "FK -> usuario (cajero que registra)"],
       ["venta.subtotal / iva / total", "DECIMAL(12,2)", "CHECK >= 0; los calcula sp_registrar_venta"],
       ["venta.descuento", "DECIMAL(12,2)", "CHECK >= 0; se resta antes del IVA"],
       ["venta.estado", "ENUM(REGISTRADA,ANULADA)", "DEFAULT REGISTRADA"],
       ["venta_detalle.id_venta", "INT", "FK -> venta"],
       ["venta_detalle.id_producto", "INT", "FK -> producto"],
       ["venta_detalle.cantidad", "INT", "CHECK > 0"],
       ["venta_detalle.precio_unitario", "DECIMAL(12,2)", "precio del momento de la venta"]],
      anchos=[4.6, 4.0, 7.4])

# =====================================================================
# 9. ARQUITECTURA DE LA APLICACIÓN Y CONEXIÓN
# =====================================================================
seccion("VIII", "Arquitectura de la aplicación y conexión")
parr("La aplicación sigue una arquitectura cliente-servidor en tres capas. La interfaz "
     "React se comunica por HTTP/JSON con una API REST en Express, y esta con MySQL mediante "
     "un pool de conexiones del controlador mysql2. La interfaz nunca accede directamente a "
     "la base de datos: toda operación pasa por la API, único punto donde se aplican "
     "autenticación y autorización antes de delegar en el motor.")
codigo([
    "React (SPA)  ->  API REST (Express + JWT + requireRole)  ->  MySQL 8.0",
    "                                                            (tablas, constraints,",
    "                                                             triggers, procedures,",
    "                                                             functions, views)",
])
parr("El backend se organiza en capas: una capa de rutas que declara los endpoints y el "
     "middleware aplicable (requireAuth, requireRole); una capa de controladores que valida "
     "la entrada, invoca procedimientos y vistas y traduce resultados o errores a HTTP; y una "
     "capa de acceso a datos con el pool de mysql2/promise y consultas parametrizadas. Un "
     "manejador de errores central traduce los SIGNAL SQLSTATE '45000' del motor a códigos "
     "HTTP legibles para el cliente.")
parr("La conexión con la base de datos se realiza con el conector mysql2, equivalente en el "
     "ecosistema JavaScript a JDBC/ODBC: abre conexiones, ejecuta sentencias parametrizadas "
     "y llama a los procedimientos almacenados con CALL. Los principales endpoints son "
     "/api/auth/login, /api/insumos, /api/compras, /api/ajustes, /api/inventario, "
     "/api/kardex, /api/productos, /api/recetas, /api/ventas y /api/reportes/*.")

# =====================================================================
# 10. IMPLEMENTACIÓN DE SQL BÁSICO Y AVANZADO
# =====================================================================
seccion("IX", "Implementación de SQL básico y avanzado")
parr("El proyecto incluye ejemplos ejecutables de cada tipo de consulta exigido, reunidos "
     "en db/06_consultas_ejemplo.sql. Comprende desde consultas básicas con filtro y "
     "ordenamiento hasta consultas avanzadas con JOIN de varias tablas, agrupaciones, "
     "subconsultas, tablas derivadas, subconsultas correlacionadas y HAVING.")
subtitulo("SQL básico: filtro y ordenamiento")
parr("Lista de insumos por debajo del mínimo, ordenados por criticidad:")
codigo([
    "SELECT nombre, stock_actual, stock_minimo FROM insumo",
    " WHERE stock_actual <= stock_minimo",
    " ORDER BY (stock_minimo - stock_actual) DESC;",
])
subtitulo("SQL avanzado: subconsulta")
parr("Productos cuyo precio supera el promedio del menú:")
codigo([
    "SELECT nombre, precio_venta FROM producto",
    " WHERE precio_venta > (SELECT AVG(precio_venta) FROM producto)",
    " ORDER BY precio_venta DESC;",
])
subtitulo("SQL avanzado: tabla derivada (tabla flotante)")
parr("Top 3 de insumos más consumidos a partir de los movimientos de salida:")
codigo([
    "SELECT i.nombre, d.total_consumido",
    "  FROM (SELECT id_insumo, SUM(cantidad) AS total_consumido",
    "          FROM movimiento_inventario WHERE tipo='SALIDA'",
    "         GROUP BY id_insumo) AS d",
    "  JOIN insumo i ON i.id_insumo = d.id_insumo",
    " ORDER BY d.total_consumido DESC LIMIT 3;",
])
parr("Se incluyen además un JOIN de varias tablas (detalle de ventas con cajero y "
     "producto), una agregación con GROUP BY (ingreso por categoría de producto), una "
     "subconsulta correlacionada con NOT EXISTS (productos nunca vendidos) y un filtro sobre "
     "grupos con HAVING (compras por proveedor).")

# =====================================================================
# 11. FUNCIONES, PROCEDIMIENTOS Y TRIGGERS
# =====================================================================
seccion("X", "Funciones, procedimientos y triggers")
subtitulo("Triggers de inventario")
parr("El stock se mantiene mediante dos triggers sobre movimiento_inventario. Un trigger "
     "BEFORE INSERT calcula el stock resultante según el tipo y el signo del movimiento y "
     "rechaza la operación si dejaría el inventario en negativo; un trigger AFTER INSERT "
     "aplica ese valor a la tabla insumo. Se dividen en dos porque en MySQL un trigger AFTER "
     "no puede modificar la fila recién insertada. El fragmento clave de la validación es:")
codigo([
    "SET NEW.stock_resultante = v_stock + v_delta;",
    "IF NEW.stock_resultante < 0 THEN",
    "  SIGNAL SQLSTATE '45000'",
    "    SET MESSAGE_TEXT = 'Stock insuficiente';",
    "END IF;",
])
subtitulo("Procedimiento de venta (sp_registrar_venta)")
parr("Es el procedimiento central y es transaccional: inserta la venta y su detalle (con el "
     "precio leído de la propia base de datos, no del cliente), genera un movimiento de "
     "salida por cada insumo de la receta de cada producto vendido y calcula el total "
     "aplicando descuento e IVA. Si algún insumo resultara negativo, un EXIT HANDLER revierte "
     "toda la operación, garantizando atomicidad. Los renglones llegan como JSON y se "
     "expanden a filas con JSON_TABLE.")
codigo([
    "DECLARE EXIT HANDLER FOR SQLEXCEPTION",
    "BEGIN ROLLBACK; RESIGNAL; END;",
    "START TRANSACTION;",
    "  -- 1) cabecera e INSERT de venta_detalle (precio leido de producto)",
    "  -- 2) INSERT movimientos SALIDA por receta (disparan los triggers)",
    "  -- 3) subtotal -> descuento -> IVA -> total",
    "COMMIT;",
])
parr("El procedimiento sp_registrar_compra es análogo, pero genera movimientos de tipo "
     "ENTRADA que incrementan el stock, también dentro de una transacción con ROLLBACK ante "
     "errores.")
subtitulo("Funciones")
parr("Las funciones retornan un único valor y se usan dentro de consultas. El proyecto "
     "implementa fn_costo_receta (costo de los insumos de un producto), fn_margen_producto "
     "(precio menos costo, reutilizando la anterior), fn_total_vendido_producto (ingreso "
     "acumulado), fn_estado_stock (etiqueta legible del estado, con CONCAT y CASE) y "
     "fn_usuario_rol. La función fn_estado_stock ilustra la concatenación de cadenas:")
codigo([
    "RETURN CONCAT(v_nombre, ': ',",
    "  CASE WHEN v_stock <= v_min THEN 'REPONER (bajo minimo)' ELSE 'OK' END,",
    "  ' [', FORMAT(v_stock, 2), ' / min ', FORMAT(v_min, 2), ']');",
])
subtitulo("Vistas")
parr("Las vistas encapsulan consultas complejas para los reportes: v_inventario_actual "
     "(inventario con la bandera necesita_reposicion), v_kardex (historial de movimientos "
     "legible), v_ventas_dia (ventas del día), v_productos_mas_vendidos (ranking) y "
     "v_rentabilidad_producto (que reutiliza las funciones anteriores).")

# =====================================================================
# 12. ADMINISTRACIÓN, USUARIOS, ROLES Y PERMISOS
# =====================================================================
seccion("XI", "Administración, usuarios, roles y permisos")
parr("El control de acceso se implementa en dos niveles complementarios (defensa en "
     "profundidad). En la aplicación, la autenticación usa JWT con el rol embebido y un "
     "middleware requireRole autoriza cada endpoint. En el motor, se configuró el sistema de "
     "roles nativo de MySQL 8.0 definido en db/05_admin.sql.")
tabla(["Rol de la aplicación", "Permisos"],
      [["Administrador", "Acceso total, incluida la gestión de usuarios y roles"],
       ["Gerente de inventario", "Insumos, categorías, proveedores, compras, ajustes, productos, recetas y reportes. No vende"],
       ["Cajero/Mesero", "Registrar ventas en el POS y ver reportes de ventas. No gestiona inventario"]],
      anchos=[4.5, 11.5])
parr("A nivel de motor se crearon tres roles (rol_admin, rol_gerente, rol_cajero) con "
     "privilegios acordes a cada función y tres usuarios de MySQL asociados. Por ejemplo, el "
     "rol del cajero solo puede consultar productos e insertar ventas:")
codigo([
    "CREATE ROLE IF NOT EXISTS 'rol_cajero';",
    "GRANT SELECT ON inventario_pos.producto TO 'rol_cajero';",
    "GRANT INSERT ON inventario_pos.venta    TO 'rol_cajero';",
    "GRANT EXECUTE ON PROCEDURE inventario_pos.sp_registrar_venta TO 'rol_cajero';",
    "CREATE USER 'gs_cajero'@'%' IDENTIFIED BY 'Cajero#2024';",
    "GRANT 'rol_cajero' TO 'gs_cajero'@'%';",
])
parr("Se verificó que los privilegios se aplican: el usuario gs_cajero recibe un error de "
     "permiso denegado al intentar modificar la tabla insumo, mientras que sí puede consultar "
     "productos. Esto demuestra la gestión de permisos a nivel de base de datos, "
     "complementaria al control por rol de la aplicación.")

# =====================================================================
# 13. EVIDENCIAS DEL FUNCIONAMIENTO DE LA APLICACIÓN
# =====================================================================
seccion("XII", "Evidencias del funcionamiento de la aplicación")
parr("La aplicación de marca GastroStock presenta una interfaz adaptada al rol del usuario. "
     "A continuación se describen las pantallas principales; se recomienda insertar aquí las "
     "capturas correspondientes tomadas al ejecutar el proyecto con Docker.")
vineta("formulario de acceso con usuario y contraseña; según el rol recibido en el JWT, el "
       "menú muestra solo los módulos autorizados.", "Inicio de sesión: ")
vineta("muestra métricas resumidas (ventas del día, insumos por reponer, productos "
       "disponibles) a partir de las vistas de reporte.", "Panel de control: ")
vineta("listado de insumos con su stock actual y mínimo, con la bandera de reposición; "
       "formularios de compras y de ajustes.", "Inventario: ")
vineta("gestión del menú y definición de la receta (insumos y cantidades) de cada producto.",
       "Productos y recetas: ")
vineta("selección de productos del menú con imágenes, cálculo automático de subtotal, "
       "descuento, IVA y total, y registro de la venta.", "Punto de venta (POS): ")
vineta("kardex, ventas del día y productos más vendidos, con filtros por fecha.", "Reportes: ")
parr("Credenciales de demostración de la aplicación: admin / admin123 (Administrador), "
     "gerente / gerente123 (Gerente de inventario) y cajero / cajero123 (Cajero/Mesero).")
imagen(os.path.join(IMG, "evidencia_pos.png"), 16.0,
       "Figura 3. Captura del punto de venta (insertar evidencia).")

# =====================================================================
# 14. PRUEBAS Y RESULTADOS
# =====================================================================
seccion("XIII", "Pruebas y resultados")
parr("El sistema cuenta con una suite de pruebas automatizadas ejecutada contra una base de "
     "datos de prueba que la propia suite crea y destruye (inventario_pos_test). Las "
     "pruebas se agrupan así:")
vineta("verifican el esquema, los triggers (entrada, salida y ajuste), los procedimientos y "
       "las vistas.", "Pruebas de base de datos: ")
vineta("verifican autenticación, autorización por rol y los flujos de inventario y ventas.",
       "Pruebas de API: ")
vineta("verifican el menú por rol y el cálculo de totales del POS.", "Pruebas de la interfaz: ")
vineta("ocho propiedades verificadas con 100 casos aleatorios cada una (coherencia y no "
       "negatividad del stock, atomicidad de venta y compra, descuento por receta, cálculo "
       "del total y autorización), usando fast-check.", "Pruebas basadas en propiedades: ")
parr("Resultado: la suite completa pasa de forma consistente. La prueba de integración más "
     "representativa confirma el objetivo central del proyecto: al vender dos pizzas, el "
     "inventario descuenta exactamente harina 500 g, queso 300 g y tomate 200 g (según la "
     "receta), y la venta aparece en los reportes del día, evidenciando la integración "
     "inventario-ventas de extremo a extremo.")

# =====================================================================
# 15. CONCLUSIONES
# =====================================================================
seccion("XIV", "Conclusiones")
for t in [
    "La normalización hasta la tercera forma normal eliminó redundancias y anomalías de "
    "inserción, actualización y borrado: cada dato reside en un único lugar y los catálogos "
    "se referencian por clave foránea.",
    "Las restricciones de integridad (PK, FK con ON DELETE RESTRICT, CHECK y UNIQUE) "
    "garantizan datos válidos con independencia de la aplicación cliente.",
    "Los triggers mantienen el stock coherente de forma automática ante cualquier "
    "movimiento, y los procedimientos transaccionales aseguran que una venta y el descuento "
    "de sus insumos ocurran de forma atómica (todo o nada).",
    "Las funciones y vistas encapsulan cálculos y consultas complejas, haciendo el sistema "
    "más legible y mantenible.",
    "El modelo de roles y privilegios del motor, combinado con la autorización de la "
    "aplicación, implementa seguridad en profundidad.",
    "El proyecto evidencia que una base de datos bien diseñada, con integridad referencial y "
    "lógica almacenada, es la pieza central de un sistema confiable.",
]:
    vineta(t)

# =====================================================================
# 16. ANEXOS Y SCRIPTS SQL
# =====================================================================
seccion("XV", "Anexos y scripts SQL")
parr("Los scripts de la base de datos se encuentran en la carpeta db/ del proyecto y se "
     "ejecutan en orden al inicializar el contenedor de MySQL:")
for t in [
    ("01_schema.sql", "definición de tablas, claves, CHECK y UNIQUE (DDL)."),
    ("02_views_procs_triggers.sql", "triggers, procedimientos y vistas."),
    ("03_seed.sql", "datos de ejemplo en español (DML)."),
    ("04_functions.sql", "funciones almacenadas y vista de rentabilidad."),
    ("05_admin.sql", "usuarios, roles y privilegios de MySQL."),
    ("06_consultas_ejemplo.sql", "consultas básicas y avanzadas de demostración."),
]:
    vineta(t[1], bold_prefix=t[0] + ": ")
parr("Documentación de diseño adicional (en .kiro/specs/inventario-pos-restaurante/): "
     "requirements.md (requisitos del sistema), design.md (diseño técnico y modelo de datos) "
     "y tasks.md (plan de implementación). Las instrucciones de ejecución con Docker y sin "
     "Docker están en el README.md del repositorio.")
parr("Usuarios de MySQL para la administración de la base de datos: gs_admin / Admin#2024, "
     "gs_gerente / Gerente#2024 y gs_cajero / Cajero#2024.")

out = "Informe_Parcial3_GastroStock.docx"
doc.save(out)
print("Documento generado:", out)
