const DB = 'inventario_pos_test_apiflow';

const request = require('supertest');
const { setupDatabase } = require('../scripts/setup-db');
const createApp = require('../src/app');
const db = require('../src/db');

let app, tokenAdmin, tokenGerente, tokenCajero;

const auth = (t) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  await setupDatabase(DB);
  await db.useDatabase(DB);
  app = createApp();
  const login = (u, p) => request(app).post('/api/auth/login').send({ usuario: u, password: p });
  tokenAdmin = (await login('admin', 'admin123')).body.token;
  tokenGerente = (await login('gerente', 'gerente123')).body.token;
  tokenCajero = (await login('cajero', 'cajero123')).body.token;
}, 60000);

describe('API de Inventario', () => {
  it('Gerente lista el inventario actual con bandera de reposición', async () => {
    const res = await request(app).get('/api/inventario').set(auth(tokenGerente));
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0]).toHaveProperty('necesita_reposicion');
  });

  it('registrar una compra sube el stock y aparece en el kardex', async () => {
    const [ins] = (await request(app).get('/api/inventario').set(auth(tokenGerente))).body;
    const antes = Number(ins.stock_actual);
    const res = await request(app).post('/api/compras').set(auth(tokenGerente)).send({
      id_proveedor: 1,
      renglones: [{ id_insumo: ins.id_insumo, cantidad: 100, costo_unitario: 1 }],
    });
    expect(res.status).toBe(201);
    const despues = (await request(app).get('/api/inventario').set(auth(tokenGerente)))
      .body.find((i) => i.id_insumo === ins.id_insumo);
    expect(Number(despues.stock_actual)).toBe(antes + 100);
    const kardex = (await request(app).get('/api/kardex').set(auth(tokenGerente))).body;
    // el kardex ahora es paginado: { filas, total, ... }
    expect(kardex.filas.some((m) => m.tipo === 'ENTRADA')).toBe(true);
  });

  it('ajuste negativo baja el stock', async () => {
    const [ins] = (await request(app).get('/api/inventario').set(auth(tokenGerente))).body;
    const antes = Number(ins.stock_actual);
    const res = await request(app).post('/api/ajustes').set(auth(tokenGerente))
      .send({ id_insumo: ins.id_insumo, cantidad: 10, signo: '-', motivo: 'merma' });
    expect(res.status).toBe(201);
    const despues = (await request(app).get('/api/inventario').set(auth(tokenGerente)))
      .body.find((i) => i.id_insumo === ins.id_insumo);
    expect(Number(despues.stock_actual)).toBe(antes - 10);
  });

  it('eliminar un proveedor referenciado devuelve 409', async () => {
    // El proveedor 1 ya tiene una compra por el test anterior
    const res = await request(app).delete('/api/proveedores/1').set(auth(tokenGerente));
    expect(res.status).toBe(409);
  });
});

describe('API de Productos y Recetas', () => {
  it('crear producto con precio <= 0 devuelve 422', async () => {
    const res = await request(app).post('/api/productos').set(auth(tokenGerente))
      .send({ nombre: 'Malo', id_categoria: 1, precio_venta: 0 });
    expect(res.status).toBe(422);
  });

  it('guardar receta con insumo duplicado devuelve 409', async () => {
    const res = await request(app).put('/api/productos/1/receta').set(auth(tokenGerente))
      .send({ renglones: [{ id_insumo: 1, cantidad: 10 }, { id_insumo: 1, cantidad: 5 }] });
    expect(res.status).toBe(409);
  });

  it('Cajero no puede crear productos (403)', async () => {
    const res = await request(app).post('/api/productos').set(auth(tokenCajero))
      .send({ nombre: 'X', id_categoria: 1, precio_venta: 100 });
    expect(res.status).toBe(403);
  });
});

describe('API del POS y Reportes', () => {
  it('Cajero registra una venta: total con IVA y stock descontado', async () => {
    // Producto 6 = Gaseosa (precio 4000, receta: 1 lata insumo 9)
    const invAntes = (await request(app).get('/api/inventario').set(auth(tokenGerente))).body
      .find((i) => i.id_insumo === 9);
    const res = await request(app).post('/api/ventas').set(auth(tokenCajero))
      .send({ id_mesa: 1, descuento: 0, renglones: [{ id_producto: 6, cantidad: 2 }] });
    expect(res.status).toBe(201);
    expect(Number(res.body.subtotal)).toBe(8000);
    expect(Number(res.body.iva)).toBeCloseTo(1520, 2); // 8000 * 0.19
    expect(Number(res.body.total)).toBeCloseTo(9520, 2);
    const invDespues = (await request(app).get('/api/inventario').set(auth(tokenGerente))).body
      .find((i) => i.id_insumo === 9);
    expect(Number(invDespues.stock_actual)).toBe(Number(invAntes.stock_actual) - 2);
  });

  it('venta sin stock suficiente devuelve 409 y no deja rastro', async () => {
    const ventasAntes = (await request(app).get('/api/reportes/ventas-dia').set(auth(tokenCajero))).body.length;
    // Producto 6 consume insumo 9 (gaseosas). Pedimos una cantidad enorme.
    const res = await request(app).post('/api/ventas').set(auth(tokenCajero))
      .send({ renglones: [{ id_producto: 6, cantidad: 100000 }] });
    expect(res.status).toBe(409);
    const ventasDespues = (await request(app).get('/api/reportes/ventas-dia').set(auth(tokenCajero))).body.length;
    expect(ventasDespues).toBe(ventasAntes);
  });

  it('reporte de productos más vendidos devuelve datos de la vista', async () => {
    const res = await request(app).get('/api/reportes/productos-mas-vendidos').set(auth(tokenCajero));
    expect(res.status).toBe(200);
    expect(res.body[0]).toHaveProperty('total_vendido');
  });
});