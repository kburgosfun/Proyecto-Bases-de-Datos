const jwt = require('jsonwebtoken');
const config = require('../config');
const AppError = require('./AppError');

// Verifica el JWT del encabezado Authorization: Bearer <token>.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return next(new AppError(401, 'Falta el token de autenticación'));
  }
  try {
    req.user = jwt.verify(token, config.jwtSecret); // { id_usuario, rol }
    return next();
  } catch (e) {
    return next(new AppError(401, 'Token inválido o expirado'));
  }
}

// Autoriza sólo si el rol del usuario está en la lista permitida.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new AppError(401, 'No autenticado'));
    if (!roles.includes(req.user.rol)) {
      return next(new AppError(403, 'No tiene permisos para esta operación'));
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };