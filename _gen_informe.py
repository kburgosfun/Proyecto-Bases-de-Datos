# -*- coding: utf-8 -*-
"""Genera el Informe Final de GastroStock en Word, replicando el formato de
los trabajos previos de la materia (Times New Roman 9pt, justificado,
interlineado sencillo, márgenes 2.54 cm, secciones en numeración romana)."""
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
normal.font.size = Pt(9)
normal.paragraph_format.line_spacing = 1.0
normal.paragraph_format.space_after = Pt(4)
# asegurar fuente en Asia/complejo
rpr = normal.element.get_or_add_rPr(); rf = rpr.get_or_add_rFonts()
rf.set(qn('w:eastAsia'), FUENTE)

def _set_font(run, size=9, bold=False, italic=False, mono=False, color=None):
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

def parr(texto="", size=9, bold=False, italic=False, align="justify", space_after=4, color=None):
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
    p.paragraph_format.space_before = Pt(8); p.paragraph_format.space_after = Pt(4)
    r = p.add_run("%s. %s" % (num_romano, titulo.upper()))
    _set_font(r, 10, bold=True, color=TERRACOTA)
    return p

def subtitulo(titulo):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(5); p.paragraph_format.space_after = Pt(2)
    r = p.add_run(titulo); _set_font(r, 9, bold=True, italic=True, color=CAFE)
    return p

def codigo(lineas):
    """Bloque de código corto en Courier New 8pt con fondo gris claro."""
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.5)
    p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.0
    for i, ln in enumerate(lineas):
        r = p.add_run(ln + ("\n" if i < len(lineas) - 1 else ""))
        _set_font(r, 8, mono=True, color=CAFE)
    # sombreado
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear'); shd.set(qn('w:fill'), 'F5EEE3')
    pPr.append(shd)
    return p

def vineta(texto, bold_prefix=None):
    p = doc.add_paragraph(style=None)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.left_indent = Cm(0.6)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.0
    r0 = p.add_run("•  "); _set_font(r0, 9)
    if bold_prefix:
        rb = p.add_run(bold_prefix); _set_font(rb, 9, bold=True)
    r = p.add_run(texto); _set_font(r, 9)
    return p

def imagen(ruta, ancho_cm=16, titulo=""):
    if os.path.exists(ruta):
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(ruta, width=Cm(ancho_cm))
    else:
        parr("[ Insertar aquí la imagen: %s ]" % ruta, align="center", italic=True)
    if titulo:
        parr(titulo, align="center", size=8, italic=True, space_after=6)

# =====================================================================
# PORTADA
# =====================================================================
for _ in range(1):
    doc.add_paragraph()
parr("INFORME FINAL DE PROYECTO", size=14, bold=True, align="center", space_after=2)
parr("GastroStock — Sistema Integral de Inventario y Punto de Venta para Restaurante",
     size=12, bold=True, align="center", space_after=10)

parr("Integrantes:", size=11, bold=True, align="center", space_after=1)
parr("Kevin Esteban Burgos Florez", size=11, align="center", space_after=8)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("kburgosf@unal.edu.co"); _set_font(r, 9, mono=True)

parr("Profesor:", size=11, bold=True, align="center", space_after=1)
parr("Rafael Antonio Acosta Rodríguez", size=11, align="center", space_after=8)
parr("Materia: Bases de Datos", size=11, bold=True, align="center", space_after=10)
parr("UNIVERSIDAD NACIONAL DE COLOMBIA", size=12, bold=True, align="center", space_after=1)
parr("FACULTAD DE INGENIERÍA", size=12, bold=True, align="center", space_after=1)
parr("Bogotá D.C., Colombia", size=11, align="center", space_after=1)
parr("2026", size=11, align="center", space_after=10)

# Resumen
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
r = p.add_run("Resumen— "); _set_font(r, 9, bold=True)
r = p.add_run(
    "El presente informe documenta el diseño e implementación de GastroStock, una "
    "aplicación web que integra la gestión de inventario de un restaurante con un "
    "punto de venta (POS). El núcleo del proyecto es una base de datos relacional en "
    "MySQL 8.0 cuyo diseño se normalizó hasta la tercera forma normal y en la que "
    "reside la lógica de negocio crítica mediante restricciones, triggers, "
    "procedimientos almacenados y funciones. Cada venta descuenta automáticamente los "
    "insumos consumidos según la receta del producto, manteniendo el inventario "
    "consistente. Se implementó además control de acceso por roles tanto en la "
    "aplicación como a nivel de usuarios y privilegios del motor de base de datos.")
_set_font(r, 9)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
r = p.add_run("Palabras clave— "); _set_font(r, 9, bold=True, italic=True)
r = p.add_run("bases de datos relacionales, normalización, MySQL, triggers, "
              "procedimientos almacenados, integridad referencial.")
_set_font(r, 9, italic=True)

# =====================================================================
# I. INTRODUCCIÓN
# =====================================================================
seccion("I", "Introducción")
parr("En un restaurante, el control de los insumos y el registro de las ventas suelen "
     "gestionarse de forma separada, lo que impide conocer en tiempo real el impacto de "
     "cada venta sobre el inventario. Este proyecto aborda esa problemática con una base "
     "de datos relacional que vincula ambos procesos: los productos del menú tienen una "
     "receta (lista de insumos y cantidades) y, al registrarse una venta, el sistema "
     "descuenta automáticamente dichos insumos del stock.")
parr("El desarrollo se apoya en MySQL 8.0 como motor de base de datos, Node.js con "
     "Express como capa de servicio (conectada mediante el controlador mysql2, análogo a "
     "JDBC/ODBC) y React como interfaz de usuario. No obstante, el eje del trabajo es la "
     "base de datos: su modelado, normalización y la programación almacenada que "
     "garantiza la integridad de los datos con independencia de la aplicación cliente.")

# =====================================================================
# II. DESCRIPCIÓN DE LA PROBLEMÁTICA
# =====================================================================
seccion("II", "Descripción de la problemática")
parr("El problema concreto que resuelve el sistema puede resumirse en cuatro puntos:")
vineta("cada plato vendido consume insumos, pero sin un sistema integrado el inventario "
       "no refleja ese consumo.", "Descontrol del stock: ")
vineta("no se dispone de un aviso cuando un insumo está por agotarse.",
       "Falta de alertas de reposición: ")
vineta("no existe un historial auditable de entradas y salidas de inventario (kardex).",
       "Ausencia de trazabilidad: ")
vineta("el punto de venta y el control de insumos no se comunican entre sí.",
       "Separación entre ventas e inventario: ")
parr("La solución integra ambos módulos de modo que una venta impacta el inventario "
     "de forma automática y transaccional, y genera alertas y reportes para la toma de "
     "decisiones.")

# =====================================================================
# III. OBJETIVOS
# =====================================================================
seccion("III", "Objetivos")
subtitulo("Objetivo general")
parr("Diseñar e implementar una base de datos relacional, con su aplicación de servicio, "
     "que gestione de forma integral el inventario y las ventas de un restaurante, "
     "garantizando la consistencia del stock mediante lógica almacenada en la propia base "
     "de datos.")
subtitulo("Objetivos específicos")
for t in [
    "Modelar el dominio mediante un Modelo Entidad-Relación y su Modelo Relacional.",
    "Normalizar el esquema hasta la tercera forma normal para eliminar redundancias.",
    "Implementar restricciones de integridad (claves primarias y foráneas, CHECK y UNIQUE).",
    "Programar la lógica de negocio con triggers, procedimientos y funciones.",
    "Descontar automáticamente los insumos al registrar una venta, según la receta.",
    "Implementar control de acceso por roles en la aplicación y en el motor de base de datos.",
    "Desarrollar consultas SQL básicas y avanzadas (JOIN, GROUP BY, subconsultas).",
]:
    vineta(t)

# =====================================================================
# IV. MODELO ENTIDAD-RELACIÓN (MER)
# =====================================================================
seccion("IV", "Modelo Entidad-Relación (MER)")
parr("A partir del análisis del dominio se identificaron tres grupos de entidades: "
     "seguridad (rol, usuario), inventario (categoria_insumo, unidad_medida, insumo, "
     "proveedor, compra, movimiento_inventario) y ventas (categoria_producto, producto, "
     "receta, receta_detalle, cliente, mesa, venta, venta_detalle). La entidad "
     "movimiento_inventario actúa como libro mayor (kardex): el stock de un insumo es el "
     "resultado acumulado de todos sus movimientos.")
parr("La relación entre producto e insumo es de muchos a muchos (N:M) y se resuelve "
     "mediante las entidades receta y receta_detalle. La Figura 1 presenta el MER con sus "
     "cardinalidades.")
imagen(os.path.join(IMG, "mer.png"), 16.5, "Figura 1. Modelo Entidad-Relación de GastroStock.")

# =====================================================================
# V. MODELO RELACIONAL (MR)
# =====================================================================
seccion("V", "Modelo Relacional (MR)")
parr("El MER se tradujo al Modelo Relacional de la Figura 2, donde cada entidad es una "
     "tabla, las relaciones se materializan con claves foráneas y las reglas de dominio "
     "con restricciones CHECK y UNIQUE. Todas las claves foráneas entre entidades "
     "transaccionales usan ON DELETE RESTRICT para impedir el borrado de datos "
     "referenciados.")
imagen(os.path.join(IMG, "mr.png"), 16.5, "Figura 2. Modelo Relacional (esquema de tablas).")

# =====================================================================
# VI. DISEÑO E IMPLEMENTACIÓN DE LA BASE DE DATOS
# =====================================================================
seccion("VI", "Diseño e implementación de la base de datos")
parr("La implementación se organiza en scripts SQL ejecutados en orden. El esquema usa "
     "el motor InnoDB (que soporta transacciones y claves foráneas) y la codificación "
     "utf8mb4 (que admite tildes y ñ). Para los montos se emplea DECIMAL(12,2) y para las "
     "cantidades de insumo DECIMAL(12,3), evitando los errores de redondeo de los tipos "
     "de punto flotante. A continuación, un fragmento representativo de la tabla insumo:")
codigo([
    "CREATE TABLE insumo (",
    "  id_insumo INT PRIMARY KEY AUTO_INCREMENT,",
    "  id_categoria INT NOT NULL,",
    "  stock_actual DECIMAL(12,3) NOT NULL DEFAULT 0,",
    "  CONSTRAINT fk_insumo_categoria FOREIGN KEY (id_categoria)",
    "    REFERENCES categoria_insumo(id_categoria) ON DELETE RESTRICT,",
    "  CONSTRAINT chk_insumo_stock CHECK (stock_actual >= 0)",
    ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
])

# =====================================================================
# VII. NORMALIZACIÓN HASTA 3FN
# =====================================================================
seccion("VII", "Normalización hasta la tercera forma normal")
parr("Durante el diseño se detectaron y corrigieron varios problemas de redundancia "
     "aplicando las formas normales. Se presentan tres casos representativos.")

subtitulo("Primera Forma Normal (1FN): valores atómicos")
parr("Un diseño inicial pretendía almacenar la receta de un producto como una lista de "
     "insumos dentro de una sola columna, por ejemplo el texto \"Harina:250, Queso:150\". "
     "Esto viola la 1FN, pues la celda no es atómica y no permite consultar ni descontar "
     "insumos individualmente. La corrección fue separar la receta en una tabla con una "
     "fila por insumo:")
codigo([
    "receta_detalle(id_receta_detalle, id_receta, id_insumo, cantidad)",
    "-- (…, receta=1, insumo=Harina, cantidad=250)",
    "-- (…, receta=1, insumo=Queso,  cantidad=150)",
])

subtitulo("Segunda Forma Normal (2FN): sin dependencias parciales")
parr("Otro intento guardaba en venta_detalle, cuya clave es (id_venta, id_producto), el "
     "campo nombre_producto. Dicho nombre depende solo de id_producto y no de la clave "
     "completa, lo que constituye una dependencia parcial y duplicaría el nombre en cada "
     "venta. Se corrigió dejando el nombre únicamente en la tabla producto y conservando "
     "en venta_detalle solo precio_unitario (el precio del momento de la venta).")

subtitulo("Tercera Forma Normal (3FN): sin dependencias transitivas")
parr("Una versión de la tabla insumo incluía la columna nombre_categoria, que depende de "
     "id_categoria y este de id_insumo: una dependencia transitiva. Renombrar una "
     "categoría obligaría a actualizar todos sus insumos. La corrección fue dejar el "
     "nombre de la categoría solo en su tabla y referenciarla por clave foránea. El mismo "
     "criterio se aplicó a unidades, categorías de producto y proveedores.")
parr("Gracias a la normalización, el esquema evita anomalías de inserción, actualización "
     "y borrado: cada dato reside en un único lugar.")

# =====================================================================
# VIII. SQL BÁSICO Y AVANZADO
# =====================================================================
seccion("VIII", "Consultas SQL básicas y avanzadas")
parr("El proyecto incluye consultas de distinto nivel. Un ejemplo básico con filtro y "
     "ordenamiento es la lista de insumos por debajo del mínimo. Entre las avanzadas se "
     "emplean JOIN de varias tablas, agrupaciones con GROUP BY, subconsultas y tablas "
     "derivadas. El siguiente ejemplo usa una subconsulta para hallar los productos cuyo "
     "precio supera el promedio del menú:")
codigo([
    "SELECT nombre, precio_venta FROM producto",
    " WHERE precio_venta > (SELECT AVG(precio_venta) FROM producto)",
    " ORDER BY precio_venta DESC;",
])
parr("Y este usa una tabla derivada (tabla flotante) para obtener los insumos más "
     "consumidos a partir de los movimientos de salida:")
codigo([
    "SELECT i.nombre, d.total_consumido",
    "  FROM (SELECT id_insumo, SUM(cantidad) AS total_consumido",
    "          FROM movimiento_inventario WHERE tipo='SALIDA'",
    "         GROUP BY id_insumo) AS d",
    "  JOIN insumo i ON i.id_insumo = d.id_insumo",
    " ORDER BY d.total_consumido DESC LIMIT 3;",
])

# =====================================================================
# IX. FUNCIONES, PROCEDIMIENTOS Y TRIGGERS
# =====================================================================
seccion("IX", "Funciones, procedimientos y triggers")
subtitulo("Triggers de inventario")
parr("El stock se mantiene mediante dos triggers sobre movimiento_inventario. Un trigger "
     "BEFORE INSERT calcula el stock resultante y rechaza el movimiento si dejaría el "
     "inventario en negativo; un trigger AFTER INSERT aplica ese valor a la tabla insumo. "
     "Se dividen en dos porque en MySQL un trigger AFTER no puede modificar la fila recién "
     "insertada. El fragmento clave de la validación es:")
codigo([
    "SET NEW.stock_resultante = v_stock + v_delta;",
    "IF NEW.stock_resultante < 0 THEN",
    "  SIGNAL SQLSTATE '45000'",
    "    SET MESSAGE_TEXT = 'Stock insuficiente';",
    "END IF;",
])
subtitulo("Procedimiento de venta")
parr("El procedimiento sp_registrar_venta es transaccional: inserta la venta y su "
     "detalle, genera los movimientos de salida según la receta y calcula el total "
     "aplicando descuento e IVA. Si algún insumo resultara negativo, un EXIT HANDLER "
     "revierte toda la operación, garantizando atomicidad. Los renglones se reciben como "
     "JSON y se expanden con JSON_TABLE. El manejo de errores se declara así:")
codigo([
    "DECLARE EXIT HANDLER FOR SQLEXCEPTION",
    "BEGIN ROLLBACK; RESIGNAL; END;",
    "START TRANSACTION;",
    "  -- insertar venta, detalle y movimientos SALIDA (receta)",
    "COMMIT;",
])
subtitulo("Funciones")
parr("Se implementaron funciones que retornan valores reutilizables en consultas, por "
     "ejemplo fn_costo_receta (costo de los insumos de un producto) y fn_margen_producto "
     "(precio menos costo). La función fn_estado_stock ilustra la concatenación de "
     "cadenas con CONCAT y lógica condicional con CASE para producir una etiqueta legible "
     "del estado de un insumo.")

# =====================================================================
# X. ADMINISTRACIÓN DE USUARIOS, ROLES Y PERMISOS
# =====================================================================
seccion("X", "Administración de usuarios, roles y permisos")
parr("Además del control de acceso de la aplicación (autenticación con JWT y autorización "
     "por rol en cada endpoint), se configuró el sistema de roles nativo de MySQL 8.0. Se "
     "crearon tres roles (rol_admin, rol_gerente, rol_cajero) con privilegios acordes a "
     "cada función y tres usuarios del motor asociados a ellos. Por ejemplo, el rol del "
     "cajero solo puede consultar productos e insertar ventas:")
codigo([
    "CREATE ROLE 'rol_cajero';",
    "GRANT SELECT ON inventario_pos.producto TO 'rol_cajero';",
    "GRANT INSERT ON inventario_pos.venta    TO 'rol_cajero';",
    "GRANT EXECUTE ON PROCEDURE inventario_pos.sp_registrar_venta",
    "  TO 'rol_cajero';",
])
parr("Se verificó que los privilegios se aplican: el usuario del cajero recibe un error "
     "de permiso denegado al intentar modificar la tabla insumo, mientras que el del "
     "gerente sí puede hacerlo.")

# =====================================================================
# XI. DESARROLLO Y CONEXIÓN DE LA APLICACIÓN
# =====================================================================
seccion("XI", "Desarrollo y conexión de la aplicación")
parr("La aplicación sigue una arquitectura en tres capas: la interfaz React se comunica "
     "por HTTP con una API REST en Express, y esta con MySQL mediante un pool de "
     "conexiones del controlador mysql2. La interfaz nunca accede directamente a la base "
     "de datos; toda operación pasa por la API, donde se aplican autenticación y "
     "autorización. El backend invoca los procedimientos con CALL y consulta las vistas, "
     "delegando la integridad a las restricciones y triggers. La interfaz presenta un "
     "panel de control con métricas, módulos de inventario, productos y recetas, punto de "
     "venta, menú con imágenes y reportes con gráficas y filtros por fecha.")

# =====================================================================
# XII. PRUEBAS DE FUNCIONAMIENTO
# =====================================================================
seccion("XII", "Pruebas de funcionamiento")
parr("El sistema cuenta con una suite de pruebas automatizadas ejecutada contra una base "
     "de datos de prueba. Incluye pruebas del esquema, de los triggers, de los "
     "procedimientos y de las vistas; pruebas de la API (autenticación, autorización por "
     "rol y flujos de inventario y ventas); y pruebas de la interfaz. Adicionalmente se "
     "emplearon pruebas basadas en propiedades para validar invariantes del sistema con "
     "numerosos casos aleatorios, como la no negatividad del stock y la atomicidad de las "
     "ventas. Una prueba de integración confirma el objetivo central: al vender dos "
     "pizzas, el inventario descuenta exactamente las cantidades de harina, queso y tomate "
     "definidas en la receta, y la venta aparece en los reportes.")

# =====================================================================
# XIII. CONCLUSIONES
# =====================================================================
seccion("XIII", "Conclusiones")
for t in [
    "La normalización hasta 3FN eliminó redundancias y anomalías, dejando cada dato en un único lugar.",
    "Las restricciones de integridad garantizan datos válidos con independencia de la aplicación cliente.",
    "Los triggers mantienen el stock coherente de forma automática ante cualquier movimiento.",
    "Los procedimientos transaccionales aseguran que una venta y el descuento de sus insumos ocurran de forma atómica.",
    "El modelo de roles y privilegios del motor, junto con la autorización de la aplicación, implementa seguridad en profundidad.",
    "El proyecto evidencia que una base de datos bien diseñada es la pieza central de un sistema confiable.",
]:
    vineta(t)

# =====================================================================
# XIV. ANEXOS
# =====================================================================
seccion("XIV", "Anexos y scripts SQL")
parr("Los scripts de la base de datos se encuentran en la carpeta db/ del proyecto:")
for t in [
    ("01_schema.sql", "definición de tablas y restricciones (DDL)."),
    ("02_views_procs_triggers.sql", "triggers, procedimientos y vistas."),
    ("03_seed.sql", "datos de ejemplo (DML)."),
    ("04_functions.sql", "funciones almacenadas y vista de rentabilidad."),
    ("05_admin.sql", "usuarios, roles y privilegios de MySQL."),
    ("06_consultas_ejemplo.sql", "consultas básicas y avanzadas de demostración."),
]:
    vineta(t[1], bold_prefix=t[0] + ": ")

out = "Informe_Final_GastroStock.docx"
doc.save(out)
print("Documento generado:", out)
