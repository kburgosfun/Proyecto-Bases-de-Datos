const pool = require('./pool');

// Ejecuta una consulta parametrizada usando el pool.
async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

// Llama a un procedimiento que devuelve un id por un parámetro OUT (@out).
// Ejemplo: callProcReturningId('sp_registrar_venta', [u, m, c, d, json])
async function callProcReturningId(procName, inParams) {
  const conn = await pool.getConnection();
  try {
    const placeholders = inParams.map(() => '?').join(', ');
    const sep = inParams.length ? ', ' : '';
    await conn.query(`CALL ${procName}(${placeholders}${sep}@__out)`, inParams);
    const [[row]] = await conn.query('SELECT @__out AS id');
    return row.id;
  } finally {
    conn.release();
  }
}

module.exports = { query, callProcReturningId, pool, useDatabase: pool.useDatabase };