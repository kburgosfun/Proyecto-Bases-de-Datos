// Carga el esquema (01-04) solo si la base esta vacia. Interpreta DELIMITER.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../src/config');

const DB_DIR = path.resolve(__dirname, '..', '..', 'db');
const SCRIPTS = ['01_schema.sql', '02_views_procs_triggers.sql', '03_seed.sql', '04_functions.sql'];

async function main() {
  let conn;
  for (let i = 0; i < 30; i++) {
    try { conn = await mysql.createConnection(config.db); break; }
    catch (e) { console.log('Esperando la base de datos...', e.code); await new Promise((r) => setTimeout(r, 2000)); }
  }
  if (!conn) throw new Error('No se pudo conectar a la base de datos');
  const [rows] = await conn.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema = ?", [config.db.database]);
  await conn.end();
  if (rows[0].n > 0) { console.log('La base ya tiene tablas; no se inicializa.'); return; }

  const db = await mysql.createConnection({ ...config.db, charset: 'utf8mb4' });
  try {
    for (const file of SCRIPTS) {
      for (const stmt of splitSql(fs.readFileSync(path.join(DB_DIR, file), 'utf8'))) {
        try { await db.query(stmt); }
        catch (e) { throw new Error(`Error en ${file}: ${e.message}\n${stmt.slice(0, 200)}`); }
      }
      console.log(`ejecutado ${file}`);
    }
  } finally { await db.end(); }
}

// Quita un comentario "-- ..." al final de la linea si no cae dentro de un texto.
function stripComment(line) {
  const i = line.indexOf('--');
  if (i < 0) return line;
  const before = line.slice(0, i);
  return (before.match(/'/g) || []).length % 2 === 0 ? before.trimEnd() : line;
}

// Divide un script SQL respetando DELIMITER (procedimientos, triggers, funciones).
function splitSql(text) {
  const out = []; let delim = ';'; let buf = '';
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*DELIMITER\s+(\S+)\s*$/i);
    if (m) { if (buf.trim()) out.push(buf.trim()); buf = ''; delim = m[1]; continue; }
    buf += stripComment(line) + '\n';
    if (buf.trimEnd().endsWith(delim) && true) {
      out.push(buf.trimEnd().slice(0, -delim.length).trim()); buf = '';
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out.filter((q) => q.split('\n').some((l) => l.trim() && !l.trim().startsWith('--')));
}

main().catch((e) => { console.error(e.message); process.exit(1); });
