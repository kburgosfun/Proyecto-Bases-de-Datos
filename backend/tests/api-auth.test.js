// IMPORTANTE: fijar la base de datos ANTES de importar la app/config/pool,
// porque el pool lee config.db.database al importarse.
const DB = 'inventario_pos_test_api';

const request = require('supertest');
const { setupDatabase } = require('../scripts/setup-db');
const createApp = require('../src/app');
const db = require('../src/db');

let app;

beforeAll(async () => {
  await setupDatabase(DB);
  await db.useDatabase(DB); // schema + objetos + seed (usuarios de ejemplo)
  app = createApp();
}, 60000);

async function login(usuario, password) {
  return request(app).post('/api/auth/login').send({ usuario, password });
}

describe('Autenticación (POST /api/auth/login)', () => {
  it('login válido devuelve token y rol', async () => {
    const res = await login('admin', 'admin123');
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.usuario.rol).toBe('Administrador');
  });

  it('credenciales inválidas devuelven 401', async () => {
    const res = await login('admin', 'claveincorrecta');
    expect(res.status).toBe(401);
  });

  it('usuario inexistente devuelve 401', async () => {
    const res = await login('noexiste', 'x');
    expect(res.status).toBe(401);
  });

  it('recurso protegido sin token devuelve 401', async () => {
    const res = await request(app).get('/api/usuarios');
    expect(res.status).toBe(401);
  });

  it('token inválido devuelve 401', async () => {
    const res = await request(app).get('/api/usuarios').set('Authorization', 'Bearer basura');
    expect(res.status).toBe(401);
  });
});

describe('Autorización por rol', () => {
  let tokenAdmin, tokenGerente, tokenCajero;
  beforeAll(async () => {
    tokenAdmin = (await login('admin', 'admin123')).body.token;
    tokenGerente = (await login('gerente', 'gerente123')).body.token;
    tokenCajero = (await login('cajero', 'cajero123')).body.token;
  });

  it('Admin accede a gestión de usuarios', async () => {
    const res = await request(app).get('/api/usuarios').set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.status).toBe(200);
  });

  it('Gerente NO accede a gestión de usuarios (403)', async () => {
    const res = await request(app).get('/api/usuarios').set('Authorization', `Bearer ${tokenGerente}`);
    expect(res.status).toBe(403);
  });

  it('Cajero NO puede crear insumos (403)', async () => {
    const res = await request(app).post('/api/insumos')
      .set('Authorization', `Bearer ${tokenCajero}`)
      .send({ nombre: 'X', id_categoria: 1, id_unidad: 1 });
    expect(res.status).toBe(403);
  });

  it('Gerente NO puede registrar ventas (403)', async () => {
    const res = await request(app).post('/api/ventas')
      .set('Authorization', `Bearer ${tokenGerente}`)
      .send({ renglones: [{ id_producto: 6, cantidad: 1 }] });
    expect(res.status).toBe(403);
  });
});