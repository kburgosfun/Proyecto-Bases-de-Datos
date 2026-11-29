const mysql = require('mysql2/promise');
const config = require('../config');

// Pool de conexiones reutilizable.
let pool = crear(config.db.database);

function crear(database) {
  return mysql.createPool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    decimalNumbers: true,
  });
}

// Reapunta el pool a otra base de datos. Uso exclusivo de pruebas, para
// aislar cada suite de API en su propia base sin recargar módulos.
async function useDatabase(database) {
  const anterior = pool;
  pool = crear(database);
  await anterior.end().catch(() => {});
}

// Proxy: delega en el pool vigente aunque se reasigne.
const handler = {
  get(_t, prop) {
    if (prop === 'useDatabase') return useDatabase;
    const val = pool[prop];
    return typeof val === 'function' ? val.bind(pool) : val;
  },
};

module.exports = new Proxy({}, handler);