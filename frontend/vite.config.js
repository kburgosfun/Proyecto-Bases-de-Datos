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
    // Permite servir la app a través de túneles públicos (p. ej. Cloudflare)
    // para compartir una URL temporal con otras personas.
    allowedHosts: ['.trycloudflare.com', '.loca.lt', '.ngrok-free.app'],
    proxy: { '/api': backendUrl },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.jsx'],
  },
});