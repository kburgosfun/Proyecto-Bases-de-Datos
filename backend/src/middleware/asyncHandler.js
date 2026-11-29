// Envuelve un handler async para enrutar errores a next() y al errorHandler.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);