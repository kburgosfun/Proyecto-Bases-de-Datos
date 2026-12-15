const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const usuariosRoutes = require('./routes/usuarios');
const inventarioRoutes = require('./routes/inventario');
const productosRoutes = require('./routes/productos');
const posRoutes = require('./routes/pos');

// Construye la aplicación Express. Se separa de server.js para poder
// montarla en pruebas con supertest sin abrir un puerto.
function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  app.use('/api/auth', authRoutes);
  app.use('/api/usuarios', usuariosRoutes);
  app.use('/api', inventarioRoutes);   // /api/insumos, /api/compras, /api/inventario, ...
  app.use('/api/productos', productosRoutes);
  app.use('/api', posRoutes);          // /api/ventas, /api/reportes/...

  // Produccion: sirve el frontend compilado (si existe) y su fallback SPA.
  const dist = path.resolve(__dirname, '..', '..', 'frontend', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // Manejador de errores: siempre al final.
  app.use(errorHandler);
  return app;
}

module.exports = createApp;