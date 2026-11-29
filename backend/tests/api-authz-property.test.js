const DB = 'inventario_pos_test_authz';

const fc = require('fast-check');
const request = require('supertest');
const { setupDatabase } = require('../scripts/setup-db');
const createApp = require('../src/app');
const db = require('../src/db');

let app;
const tokens = {};

// Matriz de verdad: roles permitidos por (método, ruta).
// Debe reflejar la política de autorización del diseño (R2).
const ENDPOINTS = [
  { method: 'get',  path: '/api/usuarios',                         roles: ['Administrador'] },
  { method: 'get',  path: '/api/insumos',                          roles: ['Administrador', 'Gerente_De_Inventario'] },
  { method: 'get',  path: '/api/inventario',                       roles: ['Administrador', 'Gerente_De_Inventario'] },
  { method: 'get',  path: '/api/kardex',                           roles: ['Administrador', 'Gerente_De_Inventario'] },
  { method: 'get',  path: '/api/proveedores',                      roles: ['Administrador', 'Gerente_De_Inventario'] },
  { method: 'post', path: '/api/ventas',                           roles: ['Administrador', 'Cajero_Mesero'] },
  { method: 'get',  path: '/api/reportes/ventas-dia',              roles: ['Administrador', 'Gerente_De_Inventario', 'Cajero_Mesero'] },
  { method: 'get',  path: '/api/reportes/productos-mas-vendidos',  roles: ['Administrador', 'Gerente_De_Inventario', 'Cajero_Mesero'] },
];
const ROLES = {
  Administrador: 'admin',
  Gerente_De_Inventario: 'gerente',
  Cajero_Mesero: 'cajero',
};

beforeAll(async () => {
  await setupDatabase(DB);
  await db.useDatabase(DB);
  app = createApp();
  const login = (u, p) => request(app).post('/api/auth/login').send({ usuario: u, password: p });
  for (const [rol, u] of Object.entries(ROLES)) {
    const pwd = { admin: 'admin123', gerente: 'gerente123', cajero: 'cajero123' }[u];
    tokens[rol] = (await login(u, pwd)).body.token;
  }
}, 60000);

// Feature: inventario-pos-restaurante, Property 8: La autorización por rol es consistente con el rol del usuario
it('Property 8: autoriza si y sólo si el rol pertenece al conjunto permitido del endpoint', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(...Object.keys(ROLES)),
      fc.integer({ min: 0, max: ENDPOINTS.length - 1 }),
      async (rol, idx) => {
        const ep = ENDPOINTS[idx];
        // Enviamos cuerpo mínimo; nos interesa el código de autorización, no la lógica.
        const req = request(app)[ep.method](ep.path)
          .set('Authorization', `Bearer ${tokens[rol]}`)
          .send(ep.method === 'post' ? { renglones: [{ id_producto: 6, cantidad: 1 }] } : undefined);
        const res = await req;
        const permitido = ep.roles.includes(rol);
        if (permitido) {
          // Autorizado: nunca debe responder 401/403 por autorización.
          expect([401, 403]).not.toContain(res.status);
        } else {
          expect(res.status).toBe(403);
        }
      }),
    { numRuns: 100 });
});