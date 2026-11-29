const AppError = require('./AppError');

// Traduce errores de MySQL y AppError a respuestas HTTP con mensaje en español.
// Última línea: la base de datos valida con constraints/triggers y aquí se
// mapean sus códigos a HTTP.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message });
  }

  // Errores de mysql2 traen err.errno y, para SIGNAL, err.sqlState '45000'.
  switch (err.errno) {
    case 1062: // ER_DUP_ENTRY
      return res.status(409).json({ error: 'El registro ya existe (valor duplicado)' });
    case 1451: // ER_ROW_IS_REFERENCED (no se puede borrar, está referenciado)
    case 1452: // ER_NO_REFERENCED_ROW (referencia inexistente)
      return res.status(409).json({ error: 'Operación rechazada por una referencia entre datos' });
    case 3819: // ER_CHECK_CONSTRAINT_VIOLATED
      return res.status(422).json({ error: 'Valor inválido: viola una restricción de la base de datos' });
    default:
      break;
  }

  if (err.sqlState === '45000') {
    // Mensaje de negocio emitido con SIGNAL desde un procedimiento/trigger.
    return res.status(409).json({ error: err.sqlMessage || err.message });
  }

  console.error('Error no controlado:', err);
  return res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = errorHandler;