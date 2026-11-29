// Crea una base de datos y ejecuta en orden los scripts SQL de ../db.
// Usa el cliente oficial `mysql` (soporta DELIMITER, igual que Docker al
// inicializar la BD). Si MYSQL_CLI no está disponible, cae al driver mysql2
// (válido sólo para scripts sin DELIMITER, como 01_schema.sql).
// Uso: node scripts/setup-db.js [nombreBase]
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const mysql = require('mysql2/promise');
const config = require('../src/config');

const DB_DIR = path.resolve(__dirname, '..', '..', 'db');
const SCRIPTS = ['01_schema.sql', '02_views_procs_triggers.sql', '03_seed.sql'];
const MYSQL_CLI = process.env.MYSQL_CLI;

function runWithCli(dbName, file) {
  const full = path.join(DB_DIR, file);
  const args = [
    `-h${config.db.host}`, `-P${config.db.port}`,
    `-u${config.db.user}`, `-p${config.db.password}`,
    dbName, '-e', `source ${full.replace(/\\/g, '/')}`,
  ];
  const res = spawnSync(MYSQL_CLI, args, { encoding: 'utf8' });
  if (res.status !== 0) {
    const msg = (res.stderr || '')
      .split('\n')
      .filter((l) => !l.includes('password on the command line'))
      .join('\n');
    throw new Error(`Error ejecutando ${file}: ${msg}`);
  }
}

async function setupDatabase(dbName, scripts = SCRIPTS) {
  const name = dbName || config.db.database;

  const admin = await mysql.createConnection({
    host: config.db.host, port: config.db.port,
    user: config.db.user, password: config.db.password,
    multipleStatements: true,
  });
  try {
    await admin.query(`DROP DATABASE IF EXISTS \`${name}\``);
    await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  } finally {
    await admin.end();
  }

  const useCli = MYSQL_CLI && fs.existsSync(MYSQL_CLI);
  let driverConn;
  if (!useCli) {
    driverConn = await mysql.createConnection({
      host: config.db.host, port: config.db.port,
      user: config.db.user, password: config.db.password,
      database: name, multipleStatements: true,
    });
  }

  try {
    for (const file of scripts) {
      const full = path.join(DB_DIR, file);
      if (!fs.existsSync(full)) {
        console.warn(`  (omitido, no existe aún) ${file}`);
        continue;
      }
      if (useCli) {
        runWithCli(name, file);
      } else {
        await driverConn.query(fs.readFileSync(full, 'utf8'));
      }
      console.log(`  ejecutado ${file}`);
    }
    console.log(`Base de datos "${name}" preparada.`);
  } finally {
    if (driverConn) await driverConn.end();
  }
}

if (require.main === module) {
  setupDatabase(process.argv[2]).catch((err) => {
    console.error('Error preparando la base de datos:', err.message);
    process.exit(1);
  });
}

module.exports = { setupDatabase, DB_DIR, SCRIPTS };