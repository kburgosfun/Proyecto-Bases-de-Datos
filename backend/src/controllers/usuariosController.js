const bcrypt = require('bcryptjs');
const db = require('../db');
const AppError = require('../middleware/AppError');

async function listar(req, res) {
  const rows = await db.query(
    `SELECT u.id_usuario, u.nombre, u.usuario, u.activo, r.nombre AS rol, u.id_rol
       FROM usuario u JOIN rol r ON r.id_rol = u.id_rol ORDER BY u.id_usuario`);
  res.json(rows);
}

async function crear(req, res) {
  const { nombre, usuario, password, id_rol } = req.body || {};
  if (!nombre || !usuario || !password || !id_rol) {
    throw new AppError(400, 'nombre, usuario, password e id_rol son obligatorios');
  }
  const hash = await bcrypt.hash(password, 10);
  const rows = await db.query(
    `INSERT INTO usuario (nombre, usuario, password_hash, id_rol) VALUES (?, ?, ?, ?)`,
    [nombre, usuario, hash, id_rol]);
  res.status(201).json({ id_usuario: rows.insertId });
}

async function actualizar(req, res) {
  const { id } = req.params;
  const { nombre, id_rol, activo, password } = req.body || {};
  const sets = [];
  const vals = [];
  if (nombre !== undefined) { sets.push('nombre = ?'); vals.push(nombre); }
  if (id_rol !== undefined) { sets.push('id_rol = ?'); vals.push(id_rol); }
  if (activo !== undefined) { sets.push('activo = ?'); vals.push(activo ? 1 : 0); }
  if (password) { sets.push('password_hash = ?'); vals.push(await bcrypt.hash(password, 10)); }
  if (!sets.length) throw new AppError(400, 'Nada que actualizar');
  vals.push(id);
  const r = await db.query(`UPDATE usuario SET ${sets.join(', ')} WHERE id_usuario = ?`, vals);
  if (r.affectedRows === 0) throw new AppError(404, 'Usuario no encontrado');
  res.json({ ok: true });
}

async function eliminar(req, res) {
  const r = await db.query(`DELETE FROM usuario WHERE id_usuario = ?`, [req.params.id]);
  if (r.affectedRows === 0) throw new AppError(404, 'Usuario no encontrado');
  res.json({ ok: true });
}

async function listarRoles(req, res) {
  res.json(await db.query(`SELECT id_rol, nombre FROM rol ORDER BY id_rol`));
}

module.exports = { listar, crear, actualizar, eliminar, listarRoles };