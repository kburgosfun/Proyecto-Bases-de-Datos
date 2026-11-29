const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const config = require('../config');
const AppError = require('../middleware/AppError');

// POST /api/auth/login
async function login(req, res) {
  const { usuario, password } = req.body || {};
  if (!usuario || !password) {
    throw new AppError(400, 'Usuario y contraseña son obligatorios');
  }

  const rows = await db.query(
    `SELECT u.id_usuario, u.nombre, u.password_hash, u.activo, r.nombre AS rol
       FROM usuario u JOIN rol r ON r.id_rol = u.id_rol
      WHERE u.usuario = ?`,
    [usuario]
  );

  const u = rows[0];
  // Mensaje genérico para no revelar si el usuario existe.
  if (!u || !u.activo) {
    throw new AppError(401, 'Credenciales inválidas');
  }
  const ok = await bcrypt.compare(password, u.password_hash);
  if (!ok) {
    throw new AppError(401, 'Credenciales inválidas');
  }

  const token = jwt.sign(
    { id_usuario: u.id_usuario, rol: u.rol },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
  res.json({ token, usuario: { id: u.id_usuario, nombre: u.nombre, rol: u.rol } });
}

module.exports = { login };