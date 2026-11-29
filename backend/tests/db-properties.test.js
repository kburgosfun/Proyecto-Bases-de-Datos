const fc = require('fast-check');
const {
  createTestContext,
  seedBase, crearInsumo, crearProductoConReceta,
} = require('./helpers');

const ctx = createTestContext('props');
let conn, base, proveedorId;

beforeAll(async () => {
  conn = await ctx.reset();
  base = await seedBase(conn);
  const [p] = await conn.query(`INSERT INTO proveedor (nombre) VALUES ('Prov PBT')`);
  proveedorId = p.insertId;
});
afterAll(async () => { await ctx.close(); });

async function stockDe(id) {
  const [[r]] = await conn.query(`SELECT stock_actual FROM insumo WHERE id_insumo = ?`, [id]);
  return Number(r.stock_actual);
}
async function insMov(id, tipo, cantidad, signo = null) {
  await conn.query(
    `INSERT INTO movimiento_inventario (id_insumo, tipo, signo, cantidad, id_usuario, motivo)
     VALUES (?, ?, ?, ?, ?, 'pbt')`,
    [id, tipo, signo, cantidad, base.id_usuario]);
}
// redondeo a 3 decimales como DECIMAL(12,3)
const r3 = (n) => Math.round(n * 1000) / 1000;

// Feature: inventario-pos-restaurante, Property 1: El movimiento de inventario mantiene el stock coherente
it('Property 1: el stock queda en inicial + delta y coincide con stock_resultante', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 0, max: 100000 }),
      fc.integer({ min: 1, max: 100000 }),
      fc.constantFrom('ENTRADA', 'SALIDA', 'AJUSTE+', 'AJUSTE-'),
      async (inicial, cant, modo) => {
        const id = await crearInsumo(conn, base, { nombre: 'P1', stock: inicial });
        let tipo = modo, signo = null, delta = 0;
        if (modo === 'ENTRADA') { delta = cant; }
        else if (modo === 'SALIDA') { tipo = 'SALIDA'; delta = -cant; }
        else if (modo === 'AJUSTE+') { tipo = 'AJUSTE'; signo = '+'; delta = cant; }
        else { tipo = 'AJUSTE'; signo = '-'; delta = -cant; }
        const esperado = inicial + delta;
        if (esperado < 0) {
          await expect(insMov(id, tipo, cant, signo)).rejects.toBeTruthy();
          expect(await stockDe(id)).toBe(inicial);
        } else {
          await insMov(id, tipo, cant, signo);
          expect(await stockDe(id)).toBe(esperado);
          const [[m]] = await conn.query(
            `SELECT stock_resultante FROM movimiento_inventario WHERE id_insumo=? ORDER BY id_movimiento DESC LIMIT 1`, [id]);
          expect(Number(m.stock_resultante)).toBe(esperado);
        }
      }),
    { numRuns: 100 });
});

// Feature: inventario-pos-restaurante, Property 2: El stock nunca es negativo
it('Property 2: ninguna secuencia de movimientos deja el stock negativo', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 0, max: 1000 }),
      fc.array(fc.record({
        tipo: fc.constantFrom('ENTRADA', 'SALIDA'),
        cant: fc.integer({ min: 1, max: 500 }),
      }), { minLength: 1, maxLength: 8 }),
      async (inicial, movs) => {
        const id = await crearInsumo(conn, base, { nombre: 'P2', stock: inicial });
        for (const m of movs) {
          const prev = await stockDe(id);
          if (m.tipo === 'SALIDA' && prev - m.cant < 0) {
            await expect(insMov(id, 'SALIDA', m.cant)).rejects.toBeTruthy();
            expect(await stockDe(id)).toBe(prev); // sin cambios
          } else {
            await insMov(id, m.tipo, m.cant);
          }
          expect(await stockDe(id)).toBeGreaterThanOrEqual(0);
        }
      }),
    { numRuns: 100 });
});

// Feature: inventario-pos-restaurante, Property 3: La bandera de reposición refleja el umbral
it('Property 3: necesita_reposicion es verdadera sii stock_actual <= stock_minimo', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 0, max: 1000 }),
      fc.integer({ min: 0, max: 1000 }),
      async (stock, minimo) => {
        const id = await crearInsumo(conn, base, { nombre: 'P3', stock, minimo });
        const [[r]] = await conn.query(
          `SELECT necesita_reposicion FROM v_inventario_actual WHERE id_insumo = ?`, [id]);
        expect(Number(r.necesita_reposicion)).toBe(stock <= minimo ? 1 : 0);
      }),
    { numRuns: 100 });
});

// Feature: inventario-pos-restaurante, Property 4: El total de la venta aplica descuento antes del IVA
it('Property 4: total = (subtotal - descuento) * (1 + tasa_iva)', async () => {
  const [[cfg]] = await conn.query(`SELECT CAST(valor AS DECIMAL(6,4)) AS tasa FROM configuracion WHERE clave='tasa_iva'`);
  const tasa = Number(cfg.tasa);
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: 500 }),         // precio
      fc.integer({ min: 1, max: 10 }),          // cantidad
      fc.integer({ min: 0, max: 400 }),         // descuento (<= subtotal garantizado abajo)
      async (precio, cantidad, descBruto) => {
        const insumo = await crearInsumo(conn, base, { nombre: 'P4i', stock: 1000000 });
        const { idProducto } = await crearProductoConReceta(conn, base, {
          nombre: 'P4prod', precio, receta: [{ id_insumo: insumo, cantidad: 1 }] });
        const subtotal = precio * cantidad;
        const descuento = Math.min(descBruto, subtotal);
        const renglones = JSON.stringify([{ id_producto: idProducto, cantidad }]);
        await conn.query(`CALL sp_registrar_venta(?, NULL, NULL, ?, CAST(? AS JSON), @v)`,
          [base.id_usuario, descuento, renglones]);
        const [[{ v }]] = await conn.query(`SELECT @v AS v`);
        const [[venta]] = await conn.query(`SELECT subtotal, iva, total FROM venta WHERE id_venta=?`, [v]);
        const base2 = subtotal - descuento;
        const ivaEsp = Math.round(base2 * tasa * 100) / 100;
        expect(Number(venta.subtotal)).toBeCloseTo(subtotal, 2);
        expect(Number(venta.total)).toBeCloseTo(base2 + ivaEsp, 2);
      }),
    { numRuns: 100 });
});

// Feature: inventario-pos-restaurante, Property 5: La venta descuenta los insumos según la receta
it('Property 5: cada insumo baja en suma(cantidad_receta * cantidad_vendida)', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: 50 }),   // cantidad en receta
      fc.integer({ min: 1, max: 20 }),   // cantidad vendida
      async (cantReceta, cantVendida) => {
        const insumo = await crearInsumo(conn, base, { nombre: 'P5i', stock: 100000 });
        const stock0 = await stockDe(insumo);
        const { idProducto } = await crearProductoConReceta(conn, base, {
          nombre: 'P5prod', precio: 50, receta: [{ id_insumo: insumo, cantidad: cantReceta }] });
        const renglones = JSON.stringify([{ id_producto: idProducto, cantidad: cantVendida }]);
        await conn.query(`CALL sp_registrar_venta(?, NULL, NULL, 0, CAST(? AS JSON), @v)`,
          [base.id_usuario, renglones]);
        expect(await stockDe(insumo)).toBe(stock0 - cantReceta * cantVendida);
      }),
    { numRuns: 100 });
});

// Feature: inventario-pos-restaurante, Property 6: Atomicidad de la venta ante stock insuficiente
it('Property 6: venta sin stock no deja rastro y no altera stocks', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 0, max: 100 }),    // stock disponible
      fc.integer({ min: 1, max: 50 }),     // cantidad en receta
      fc.integer({ min: 1, max: 20 }),     // cantidad vendida
      async (stock, cantReceta, cantVendida) => {
        fc.pre(cantReceta * cantVendida > stock); // forzar insuficiencia
        const insumo = await crearInsumo(conn, base, { nombre: 'P6i', stock });
        const { idProducto } = await crearProductoConReceta(conn, base, {
          nombre: 'P6prod', precio: 50, receta: [{ id_insumo: insumo, cantidad: cantReceta }] });
        const [[{ n: ventasAntes }]] = await conn.query(`SELECT COUNT(*) AS n FROM venta`);
        const renglones = JSON.stringify([{ id_producto: idProducto, cantidad: cantVendida }]);
        await expect(
          conn.query(`CALL sp_registrar_venta(?, NULL, NULL, 0, CAST(? AS JSON), @v)`,
            [base.id_usuario, renglones])
        ).rejects.toBeTruthy();
        const [[{ n: ventasDespues }]] = await conn.query(`SELECT COUNT(*) AS n FROM venta`);
        expect(ventasDespues).toBe(ventasAntes);
        expect(await stockDe(insumo)).toBe(stock); // sin cambios
      }),
    { numRuns: 100 });
});

// Feature: inventario-pos-restaurante, Property 7: Atomicidad de la compra ante error
it('Property 7: compra con renglón inválido no deja rastro ni altera stocks', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: 100 }),   // cantidad válida del primer renglón
      async (cantValida) => {
        const insumo = await crearInsumo(conn, base, { nombre: 'P7i', stock: 0 });
        const stock0 = await stockDe(insumo);
        const [[{ n: comprasAntes }]] = await conn.query(`SELECT COUNT(*) AS n FROM compra`);
        // Segundo renglón con id_insumo inexistente -> viola FK -> rollback total
        const renglones = JSON.stringify([
          { id_insumo: insumo, cantidad: cantValida, costo_unitario: 1 },
          { id_insumo: 99999999, cantidad: 5, costo_unitario: 1 },
        ]);
        await expect(
          conn.query(`CALL sp_registrar_compra(?, ?, CAST(? AS JSON), @c)`,
            [proveedorId, base.id_usuario, renglones])
        ).rejects.toBeTruthy();
        const [[{ n: comprasDespues }]] = await conn.query(`SELECT COUNT(*) AS n FROM compra`);
        expect(comprasDespues).toBe(comprasAntes);
        expect(await stockDe(insumo)).toBe(stock0);
      }),
    { numRuns: 100 });
});