import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Destino del proxy del backend. Configurable por entorno:
// - Sin Docker (local):  http://localhost:3001  (valor por defecto)
// - Con Docker Compose:  http://backend:3001    (nombre del servicio)
const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,        // escucha en 0.0.0.0 para ser accesible desde fuera del contenedor
    port: 5173,
    proxy: { '/api': backendUrl },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.jsx'],
  },
});