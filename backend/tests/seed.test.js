const { createTestContext } = require('./helpers');

const ctx = createTestContext('seed', { withSeed: true });
let conn;
beforeAll(async () => { conn = await ctx.reset(); });
afterAll(async () => { await ctx.close(); });

describe('Seed en español (03_seed.sql)', () => {
  it('carga los 3 roles', async () => {
    const [[r]] = await conn.query(`SELECT COUNT(*) AS n FROM rol`);
    expect(r.n).toBe(3);
  });
  it('carga al menos 3 usuarios con hash bcrypt', async () => {
    const [rows] = await conn.query(`SELECT password_hash FROM usuario`);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    for (const u of rows) expect(u.password_hash).toMatch(/^\$2[aby]\$/);
  });
  it('carga ~10 insumos', async () => {
    const [[r]] = await conn.query(`SELECT COUNT(*) AS n FROM insumo`);
    expect(r.n).toBeGreaterThanOrEqual(10);
  });
  it('carga ~6 productos, cada uno con receta y al menos un renglón', async () => {
    const [[p]] = await conn.query(`SELECT COUNT(*) AS n FROM producto`);
    expect(p.n).toBeGreaterThanOrEqual(6);
    const [sinReceta] = await conn.query(
      `SELECT p.id_producto FROM producto p LEFT JOIN receta r ON r.id_producto=p.id_producto WHERE r.id_receta IS NULL`);
    expect(sinReceta.length).toBe(0);
    const [recetasVacias] = await conn.query(
      `SELECT r.id_receta FROM receta r LEFT JOIN receta_detalle d ON d.id_receta=r.id_receta
       GROUP BY r.id_receta HAVING COUNT(d.id_receta_detalle)=0`);
    expect(recetasVacias.length).toBe(0);
  });
  it('define la tasa de IVA', async () => {
    const [[r]] = await conn.query(`SELECT valor FROM configuracion WHERE clave='tasa_iva'`);
    expect(Number(r.valor)).toBeGreaterThan(0);
  });
});