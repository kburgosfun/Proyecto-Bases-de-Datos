const {
  createTestContext,
  seedBase, crearInsumo, crearProductoConReceta,
} = require('./helpers');

const ctx = createTestContext('objects');
let conn, base;

beforeAll(async () => {
  conn = await ctx.reset();
  base = await seedBase(conn);
});

afterAll(async () => { await ctx.close(); });

async function insertarMovimiento(idInsumo, tipo, cantidad, signo = null) {
  await conn.query(
    `INSERT INTO movimiento_inventario (id_insumo, tipo, signo, cantidad, id_usuario, motivo)
     VALUES (?, ?, ?, ?, ?, 'test')`,
    [idInsumo, tipo, signo, cantidad, base.id_usuario]
  );
}
async function stockDe(idInsumo) {
  const [[r]] = await conn.query(`SELECT stock_actual FROM insumo WHERE id_insumo = ?`, [idInsumo]);
  return Number(r.stock_actual);
}

describe('Triggers de movimiento de inventario', () => {
  it('ENTRADA incrementa el stock y registra stock_resultante', async () => {
    const id = await crearInsumo(conn, base, { nombre: 'Harina', stock: 0 });
    await insertarMovimiento(id, 'ENTRADA', 1000);
    expect(await stockDe(id)).toBe(1000);
    const [[m]] = await conn.query(
      `SELECT stock_resultante FROM movimiento_inventario WHERE id_insumo = ? ORDER BY id_movimiento DESC LIMIT 1`, [id]);
    expect(Number(m.stock_resultante)).toBe(1000);
  });

  it('SALIDA disminuye el stock', async () => {
    const id = await crearInsumo(conn, base, { nombre: 'Azucar', stock: 0 });
    await insertarMovimiento(id, 'ENTRADA', 500);
    await insertarMovimiento(id, 'SALIDA', 200);
    expect(await stockDe(id)).toBe(300);
  });

  it('AJUSTE con signo - resta y con signo + suma', async () => {
    const id = await crearInsumo(conn, base, { nombre: 'Sal', stock: 0 });
    await insertarMovimiento(id, 'ENTRADA', 100);
    await insertarMovimiento(id, 'AJUSTE', 30, '-');
    expect(await stockDe(id)).toBe(70);
    await insertarMovimiento(id, 'AJUSTE', 10, '+');
    expect(await stockDe(id)).toBe(80);
  });

  it('rechaza un movimiento que dejaría el stock negativo', async () => {
    const id = await crearInsumo(conn, base, { nombre: 'Pimienta', stock: 0 });
    await insertarMovimiento(id, 'ENTRADA', 50);
    await expect(insertarMovimiento(id, 'SALIDA', 60)).rejects.toBeTruthy();
    expect(await stockDe(id)).toBe(50); // sin cambios
  });
});

describe('sp_registrar_compra', () => {
  it('registra la compra, sube el stock y calcula el total', async () => {
    const i1 = await crearInsumo(conn, base, { nombre: 'Tomate', stock: 0 });
    const i2 = await crearInsumo(conn, base, { nombre: 'Queso', stock: 0 });
    const [prov] = await conn.query(`INSERT INTO proveedor (nombre) VALUES ('Distribuidora X')`);
    const renglones = JSON.stringify([
      { id_insumo: i1, cantidad: 10, costo_unitario: 2 },
      { id_insumo: i2, cantidad: 5, costo_unitario: 4 },
    ]);
    await conn.query(`CALL sp_registrar_compra(?, ?, CAST(? AS JSON), @idc)`,
      [prov.insertId, base.id_usuario, renglones]);
    const [[{ idc }]] = await conn.query(`SELECT @idc AS idc`);
    const [[compra]] = await conn.query(`SELECT total FROM compra WHERE id_compra = ?`, [idc]);
    expect(Number(compra.total)).toBe(40); // 10*2 + 5*4
    const [[t]] = await conn.query(`SELECT stock_actual FROM insumo WHERE id_insumo = ?`, [i1]);
    expect(Number(t.stock_actual)).toBe(10);
  });
});

describe('sp_registrar_venta y vistas', () => {
  it('registra venta, descuenta insumos por receta y calcula total con IVA', async () => {
    const harina = await crearInsumo(conn, base, { nombre: 'HarinaV', stock: 1000 });
    const { idProducto } = await crearProductoConReceta(conn, base, {
      nombre: 'Pan', precio: 100, receta: [{ id_insumo: harina, cantidad: 50 }],
    });
    const renglones = JSON.stringify([{ id_producto: idProducto, cantidad: 2 }]);
    await conn.query(`CALL sp_registrar_venta(?, NULL, NULL, 0, CAST(? AS JSON), @idv)`,
      [base.id_usuario, renglones]);
    const [[{ idv }]] = await conn.query(`SELECT @idv AS idv`);
    const [[venta]] = await conn.query(`SELECT * FROM venta WHERE id_venta = ?`, [idv]);
    expect(Number(venta.subtotal)).toBe(200);
    expect(Number(venta.iva)).toBeCloseTo(38, 2); // 200 * 0.19
    expect(Number(venta.total)).toBeCloseTo(238, 2);
    expect(await stockDe(harina)).toBe(900); // 1000 - 50*2
  });

  it('v_inventario_actual marca necesita_reposicion correctamente', async () => {
    const bajo = await crearInsumo(conn, base, { nombre: 'Bajo', stock: 5, minimo: 10 });
    const ok = await crearInsumo(conn, base, { nombre: 'Suficiente', stock: 20, minimo: 10 });
    const [rows] = await conn.query(
      `SELECT id_insumo, necesita_reposicion FROM v_inventario_actual WHERE id_insumo IN (?, ?)`, [bajo, ok]);
    const map = Object.fromEntries(rows.map((r) => [r.id_insumo, r.necesita_reposicion]));
    expect(Number(map[bajo])).toBe(1);
    expect(Number(map[ok])).toBe(0);
  });
});