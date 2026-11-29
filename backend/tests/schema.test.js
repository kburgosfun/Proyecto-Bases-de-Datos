const { createTestContext } = require('./helpers');

const ctx = createTestContext('schema');
const TEST_DB = ctx.dbName;
let conn;

beforeAll(async () => {
  conn = await ctx.reset();
});

afterAll(async () => {
  await ctx.close();
});

describe('Esquema de base de datos (01_schema.sql)', () => {
  const tablasEsperadas = [
    'rol', 'usuario', 'categoria_insumo', 'unidad_medida', 'insumo',
    'proveedor', 'compra', 'movimiento_inventario', 'categoria_producto',
    'producto', 'receta', 'receta_detalle', 'cliente', 'mesa', 'venta',
    'venta_detalle', 'configuracion',
  ];

  it('crea todas las tablas esperadas', async () => {
    const [rows] = await conn.query(
      `SELECT table_name AS t FROM information_schema.tables WHERE table_schema = ?`,
      [TEST_DB]
    );
    const nombres = rows.map((r) => r.t.toLowerCase());
    for (const tabla of tablasEsperadas) {
      expect(nombres).toContain(tabla);
    }
  });

  it('declara las claves foráneas con regla ON DELETE RESTRICT', async () => {
    const [rows] = await conn.query(
      `SELECT rc.constraint_name AS name, rc.delete_rule AS delete_rule
         FROM information_schema.referential_constraints rc
        WHERE rc.constraint_schema = ?`,
      [TEST_DB]
    );
    expect(rows.length).toBeGreaterThanOrEqual(15);
    for (const r of rows) {
      expect(r.delete_rule).toBe('RESTRICT');
    }
  });

  it('define las restricciones CHECK de valores no negativos/positivos', async () => {
    const [rows] = await conn.query(
      `SELECT constraint_name AS name FROM information_schema.table_constraints
        WHERE table_schema = ? AND constraint_type = 'CHECK'`,
      [TEST_DB]
    );
    const nombres = rows.map((r) => r.name.toLowerCase());
    for (const c of ['chk_insumo_stock_actual', 'chk_producto_precio',
                     'chk_rd_cantidad', 'chk_mov_cantidad', 'chk_mov_signo']) {
      expect(nombres).toContain(c);
    }
  });

  it('define las restricciones UNIQUE esperadas', async () => {
    const [rows] = await conn.query(
      `SELECT constraint_name AS name FROM information_schema.table_constraints
        WHERE table_schema = ? AND constraint_type = 'UNIQUE'`,
      [TEST_DB]
    );
    const nombres = rows.map((r) => r.name.toLowerCase());
    expect(nombres).toContain('usuario');       // UNIQUE en usuario.usuario
    expect(nombres).toContain('uq_rd_receta_insumo');
  });

  it('aplica el CHECK de stock_actual >= 0 al insertar valores negativos', async () => {
    await conn.query(`INSERT INTO categoria_insumo (nombre) VALUES ('Prueba')`);
    await conn.query(`INSERT INTO unidad_medida (nombre, abreviatura) VALUES ('Gramo','g')`);
    const [[cat]] = await conn.query(`SELECT id_categoria FROM categoria_insumo LIMIT 1`);
    const [[uni]] = await conn.query(`SELECT id_unidad FROM unidad_medida LIMIT 1`);
    await expect(
      conn.query(
        `INSERT INTO insumo (nombre, id_categoria, id_unidad, stock_actual) VALUES ('X', ?, ?, -5)`,
        [cat.id_categoria, uni.id_unidad]
      )
    ).rejects.toBeTruthy();
  });
});