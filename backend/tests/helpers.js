// Utilidades compartidas por las pruebas de integración contra MySQL.
// Cada suite de pruebas usa su PROPIA base de datos para evitar interferencias
// entre suites que corren en el mismo proceso. Pasa un nombre único a
// createTestContext() por suite.
const mysql = require('mysql2/promise');
const config = require('../src/config');
const { setupDatabase } = require('../scripts/setup-db');

const TEST_DB = process.env.DB_NAME_TEST || 'inventario_pos_test';

// Crea un contexto de prueba aislado con su propia base de datos.
// suiteName: sufijo corto y único (p. ej. 'schema', 'venta', 'api').
const SCHEMA_ONLY = ['01_schema.sql', '02_views_procs_triggers.sql'];
const FULL = ['01_schema.sql', '02_views_procs_triggers.sql', '03_seed.sql'];

function createTestContext(suiteName, { withSeed = false } = {}) {
  const dbName = `${TEST_DB}_${suiteName}`.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const scripts = withSeed ? FULL : SCHEMA_ONLY;
  let conn;

  async function reset() {
    await setupDatabase(dbName, scripts);
    if (conn) { await conn.end(); conn = null; }
    conn = await mysql.createConnection({
      host: config.db.host, port: config.db.port,
      user: config.db.user, password: config.db.password,
      database: dbName, multipleStatements: true, decimalNumbers: true,
    });
    return conn;
  }

  async function close() {
    if (conn) { await conn.end(); conn = null; }
  }

  function getConn() { return conn; }

  return { reset, close, getConn, dbName };
}

// --- helpers de datos base, reciben la conexión explícitamente ---

async function seedBase(conn) {
  await conn.query(`INSERT INTO rol (nombre) VALUES ('Administrador')`);
  const [[rol]] = await conn.query(`SELECT id_rol FROM rol LIMIT 1`);
  await conn.query(
    `INSERT INTO usuario (nombre, usuario, password_hash, id_rol) VALUES ('Admin','admin','x',?)`,
    [rol.id_rol]);
  const [[u]] = await conn.query(`SELECT id_usuario FROM usuario LIMIT 1`);
  await conn.query(`INSERT INTO categoria_insumo (nombre) VALUES ('General')`);
  const [[cat]] = await conn.query(`SELECT id_categoria FROM categoria_insumo LIMIT 1`);
  await conn.query(`INSERT INTO unidad_medida (nombre, abreviatura) VALUES ('Gramo','g')`);
  const [[uni]] = await conn.query(`SELECT id_unidad FROM unidad_medida LIMIT 1`);
  await conn.query(`INSERT INTO categoria_producto (nombre) VALUES ('Platos')`);
  const [[catp]] = await conn.query(`SELECT id_categoria FROM categoria_producto LIMIT 1`);
  return { id_usuario: u.id_usuario, id_categoria: cat.id_categoria,
           id_unidad: uni.id_unidad, id_categoria_producto: catp.id_categoria };
}

async function crearInsumo(conn, base, { nombre = 'Insumo', stock = 0, minimo = 0 } = {}) {
  const [res] = await conn.query(
    `INSERT INTO insumo (nombre, id_categoria, id_unidad, stock_actual, stock_minimo)
     VALUES (?, ?, ?, ?, ?)`,
    [nombre, base.id_categoria, base.id_unidad, stock, minimo]);
  return res.insertId;
}

async function crearProductoConReceta(conn, base, { nombre = 'Producto', precio = 100, receta = [] } = {}) {
  const [resP] = await conn.query(
    `INSERT INTO producto (nombre, id_categoria, precio_venta) VALUES (?, ?, ?)`,
    [nombre, base.id_categoria_producto, precio]);
  const idProducto = resP.insertId;
  const [resR] = await conn.query(`INSERT INTO receta (id_producto) VALUES (?)`, [idProducto]);
  const idReceta = resR.insertId;
  for (const linea of receta) {
    await conn.query(
      `INSERT INTO receta_detalle (id_receta, id_insumo, cantidad) VALUES (?, ?, ?)`,
      [idReceta, linea.id_insumo, linea.cantidad]);
  }
  return { idProducto, idReceta };
}

module.exports = {
  createTestContext, TEST_DB,
  seedBase, crearInsumo, crearProductoConReceta,
};