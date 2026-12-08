# -*- coding: utf-8 -*-
"""Genera diagramas MER y MR del proyecto GastroStock como PNG (layout en rejilla, sin solapamientos)."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch
import os

OUT = "docs_img"
os.makedirs(OUT, exist_ok=True)

TERRACOTA = "#c2410c"
OLIVA = "#4d7c3a"
AMBAR = "#b45309"
CAFE = "#3a2a1c"
ARENA = "#e9ddcb"

ROW_H = 0.30     # alto por atributo
TIT_H = 0.42     # alto de la cabecera

def entidad(ax, cx, cy_top, w, titulo, atributos, color=TERRACOTA):
    """Dibuja una entidad centrada en cx, con su borde superior en cy_top.
       Devuelve dict con puntos de anclaje (left, right, top, bottom, center)."""
    h = TIT_H + ROW_H * len(atributos)
    x = cx - w / 2
    y = cy_top
    ax.add_patch(FancyBboxPatch((x, y - h), w, h, boxstyle="round,pad=0.02,rounding_size=0.06",
                                linewidth=1.2, edgecolor=CAFE, facecolor="white", zorder=2))
    ax.add_patch(FancyBboxPatch((x, y - TIT_H), w, TIT_H, boxstyle="round,pad=0.02,rounding_size=0.06",
                                linewidth=0, facecolor=color, zorder=3))
    ax.text(cx, y - TIT_H / 2, titulo, ha="center", va="center",
            color="white", fontsize=8.5, fontweight="bold", zorder=4)
    for i, a in enumerate(atributos):
        ty = y - TIT_H - ROW_H * (i + 0.5)
        if a.startswith("PK"):
            col, peso = TERRACOTA, "bold"
        elif a.startswith("FK"):
            col, peso = OLIVA, "bold"
        else:
            col, peso = CAFE, "normal"
        ax.text(x + 0.12, ty, a, ha="left", va="center", fontsize=7, color=col, fontweight=peso, zorder=4)
    return {
        "left": (x, y - h / 2), "right": (x + w, y - h / 2),
        "top": (cx, y), "bottom": (cx, y - h), "cx": cx, "w": w, "h": h, "y_top": y,
    }

def conecta(ax, a, b, card="", lado_a="right", lado_b="left", color=CAFE):
    p1, p2 = a[lado_a], b[lado_b]
    ax.add_line(plt.Line2D([p1[0], p2[0]], [p1[1], p2[1]], color=color, lw=1.1, zorder=1))
    if card:
        mx, my = (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2
        ax.text(mx, my, card, fontsize=6.8, ha="center", va="center",
                bbox=dict(boxstyle="round,pad=0.12", fc="white", ec=ARENA, lw=0.8), zorder=5)

# ===============================================================
# DIAGRAMA 1: MER
# ===============================================================
fig, ax = plt.subplots(figsize=(14, 10))
ax.set_xlim(0, 20); ax.set_ylim(0, 16); ax.axis("off")
ax.text(10, 15.5, "Modelo Entidad-Relación (MER) — GastroStock", ha="center",
        fontsize=14, fontweight="bold", color=CAFE)

# MER conceptual: cada caja muestra PK y FK (claves). Los atributos
# descriptivos se omiten para que las relaciones se lean sin solapamientos.
rol  = entidad(ax, 2.6, 14.6, 3.2, "ROL", ["PK id_rol"])
usr  = entidad(ax, 2.6, 13.0, 3.3, "USUARIO", ["PK id_usuario", "FK id_rol"])
cati = entidad(ax, 2.6, 10.6, 3.3, "CATEGORIA_INSUMO", ["PK id_categoria"])
uni  = entidad(ax, 2.6, 8.9, 3.3, "UNIDAD_MEDIDA", ["PK id_unidad"])
comp = entidad(ax, 2.6, 5.6, 3.3, "COMPRA", ["PK id_compra", "FK id_proveedor", "FK id_usuario"])

ins  = entidad(ax, 7.6, 11.6, 3.5, "INSUMO", ["PK id_insumo", "FK id_categoria", "FK id_unidad"])
prov = entidad(ax, 7.6, 7.6, 3.4, "PROVEEDOR", ["PK id_proveedor"])
mov  = entidad(ax, 7.6, 4.8, 3.9, "MOVIMIENTO_INVENTARIO", ["PK id_movimiento", "FK id_insumo", "FK id_venta", "FK id_compra"])

recd = entidad(ax, 12.9, 11.6, 3.7, "RECETA_DETALLE", ["PK id_receta_detalle", "FK id_receta", "FK id_insumo"], OLIVA)
mesa = entidad(ax, 12.9, 8.0, 3.0, "MESA", ["PK id_mesa"], AMBAR)
cli  = entidad(ax, 12.9, 6.4, 3.0, "CLIENTE", ["PK id_cliente"], AMBAR)
vd   = entidad(ax, 12.9, 4.5, 3.6, "VENTA_DETALLE", ["PK id_venta_detalle", "FK id_venta", "FK id_producto"], AMBAR)

catp = entidad(ax, 17.4, 14.6, 3.4, "CATEGORIA_PRODUCTO", ["PK id_categoria"], OLIVA)
prod = entidad(ax, 17.4, 13.0, 3.4, "PRODUCTO", ["PK id_producto", "FK id_categoria"], OLIVA)
rec  = entidad(ax, 17.4, 10.9, 3.4, "RECETA", ["PK id_receta", "FK id_producto"], OLIVA)
venta= entidad(ax, 17.4, 6.8, 3.7, "VENTA", ["PK id_venta", "FK id_usuario", "FK id_mesa", "FK id_cliente"], AMBAR)

conecta(ax, rol, usr, "1:N", "bottom", "top")
conecta(ax, cati, ins, "1:N", "right", "left")
conecta(ax, uni, ins, "1:N", "right", "left")
conecta(ax, prov, comp, "1:N", "left", "right")
conecta(ax, ins, mov, "afecta 1:N", "bottom", "top", OLIVA)
conecta(ax, comp, mov, "1:N", "bottom", "left")
conecta(ax, catp, prod, "1:N", "bottom", "top")
conecta(ax, prod, rec, "1:1", "bottom", "top")
conecta(ax, rec, recd, "1:N", "left", "right")
conecta(ax, recd, ins, "N:M", "left", "right")
conecta(ax, mesa, venta, "1:N", "right", "left")
conecta(ax, cli, venta, "1:N", "right", "left")
conecta(ax, venta, vd, "1:N", "left", "right")
conecta(ax, venta, mov, "genera 1:N", "bottom", "right", OLIVA)
conecta(ax, prod, vd, "1:N", "bottom", "top")

ax.text(10, 1.4, "PK = clave primaria    ·    FK = clave foránea    ·    cardinalidades  1:1 / 1:N / N:M",
        ha="center", fontsize=9, color=CAFE, style="italic")
ax.text(10, 0.8, "(Se muestran las claves; los atributos descriptivos se detallan en el Modelo Relacional.)",
        ha="center", fontsize=8, color=CAFE)
plt.savefig(os.path.join(OUT, "mer.png"), dpi=150, bbox_inches="tight", facecolor="white")
plt.close()
print("mer.png OK")

# ===============================================================
# DIAGRAMA 2: MR
# ===============================================================
fig, ax = plt.subplots(figsize=(13, 8))
ax.set_xlim(0, 20); ax.set_ylim(0, 12); ax.axis("off")
ax.text(10, 11.5, "Modelo Relacional (MR) — Esquema de tablas", ha="center",
        fontsize=14, fontweight="bold", color=CAFE)

entidad(ax, 2.6, 11.0, 3.4, "rol", ["PK id_rol", "nombre (UQ)"])
entidad(ax, 2.6, 9.3, 3.6, "usuario", ["PK id_usuario", "usuario (UQ)", "password_hash", "FK id_rol"])
entidad(ax, 2.6, 6.8, 3.6, "categoria_insumo", ["PK id_categoria", "nombre"])
entidad(ax, 2.6, 5.2, 3.6, "unidad_medida", ["PK id_unidad", "abreviatura"])
entidad(ax, 2.6, 3.4, 3.8, "configuracion", ["PK clave", "valor"])

entidad(ax, 7.3, 10.6, 4.0, "insumo", ["PK id_insumo", "FK id_categoria", "FK id_unidad", "stock_actual (CHK>=0)", "costo_unitario (CHK>=0)"])
entidad(ax, 7.3, 7.2, 3.8, "proveedor", ["PK id_proveedor", "nombre"])
entidad(ax, 7.3, 5.6, 3.9, "compra", ["PK id_compra", "FK id_proveedor", "FK id_usuario"])
entidad(ax, 7.3, 3.4, 4.1, "movimiento_inventario", ["PK id_movimiento", "FK id_insumo", "FK id_venta", "FK id_compra", "tipo/signo (CHK)"])

entidad(ax, 12.6, 10.6, 4.0, "categoria_producto", ["PK id_categoria", "nombre"], OLIVA)
entidad(ax, 12.6, 9.0, 4.0, "producto", ["PK id_producto", "FK id_categoria", "precio (CHK>0)"], OLIVA)
entidad(ax, 12.6, 7.0, 4.0, "receta", ["PK id_receta", "FK id_producto (UQ)"], OLIVA)
entidad(ax, 12.6, 5.3, 4.1, "receta_detalle", ["PK id_receta_detalle", "FK id_receta", "FK id_insumo", "UQ (receta,insumo)"], OLIVA)

entidad(ax, 17.3, 10.6, 3.6, "mesa", ["PK id_mesa", "nombre"], AMBAR)
entidad(ax, 17.3, 9.0, 3.6, "cliente", ["PK id_cliente", "nombre"], AMBAR)
entidad(ax, 17.3, 7.4, 3.9, "venta", ["PK id_venta", "FK id_usuario", "FK id_mesa", "FK id_cliente", "estado"], AMBAR)
entidad(ax, 17.3, 4.4, 3.9, "venta_detalle", ["PK id_venta_detalle", "FK id_venta", "FK id_producto"], AMBAR)

ax.text(10, 1.3, "UQ = restricción UNIQUE    ·    CHK = restricción CHECK    ·    todas las FK con ON DELETE RESTRICT",
        ha="center", fontsize=8.5, color=CAFE, style="italic")
plt.savefig(os.path.join(OUT, "mr.png"), dpi=150, bbox_inches="tight", facecolor="white")
plt.close()
print("mr.png OK")
