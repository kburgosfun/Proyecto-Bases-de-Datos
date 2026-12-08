// Prueba de integración de extremo a extremo (R12 integración):
// login -> registrar venta -> el inventario descuenta insumos -> los reportes
// reflejan la venta. Corre contra la BD real a través de la API.
const DB = 'inventario_pos_test_e2e';
const request = require('supertest');
const { setupDatabase } = require('../scripts/setup-db');
const createApp = require('../src/app');
const db = require('../src/db');

let app, tokenCajero, tokenGerente;
const auth = (t) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  await setupDatabase(DB);
  await db.useDatabase(DB);
  app = createApp();
  const login = (u, p) => request(app).post('/api/auth/login').send({ usuario: u, password: p });
  tokenCajero = (await login('cajero', 'cajero123')).body.token;
  tokenGerente = (await login('gerente', 'gerente123')).body.token;
}, 60000);

describe('Flujo end-to-end: venta impacta inventario y reportes', () => {
  it('vender descuenta insumos de la receta y aparece en los reportes', async () => {
    // Producto 1 = Pizza Margarita; receta: harina(1)=250, queso(3)=150, tomate(7)=100
    const inv0 = (await request(app).get('/api/inventario').set(auth(tokenGerente))).body;
    const stock = (id) => Number(inv0.find((i) => i.id_insumo === id).stock_actual);
    const h0 = stock(1), q0 = stock(3), t0 = stock(7);

    // Registrar venta de 2 pizzas como Cajero
    const venta = await request(app).post('/api/ventas').set(auth(tokenCajero))
      .send({ id_mesa: 1, descuento: 0, renglones: [{ id_producto: 1, cantidad: 2 }] });
    expect(venta.status).toBe(201);
    expect(Number(venta.body.subtotal)).toBe(50000); // 25000 * 2

    // El inventario descontó harina 500, queso 300, tomate 200
    const inv1 = (await request(app).get('/api/inventario').set(auth(tokenGerente))).body;
    const stock1 = (id) => Number(inv1.find((i) => i.id_insumo === id).stock_actual);
    expect(stock1(1)).toBe(h0 - 500);
    expect(stock1(3)).toBe(q0 - 300);
    expect(stock1(7)).toBe(t0 - 200);

    // La venta aparece en ventas del día
    const ventasDia = (await request(app).get('/api/reportes/ventas-dia').set(auth(tokenCajero))).body;
    expect(ventasDia.some((v) => v.id_venta === venta.body.id_venta)).toBe(true);

    // La pizza aparece en productos más vendidos (el seed ya trae ventas
    // históricas, así que verificamos que exista y que incluya esta venta,
    // no un valor absoluto).
    const masVendidos = (await request(app).get('/api/reportes/productos-mas-vendidos').set(auth(tokenGerente))).body;
    const pizza = masVendidos.find((p) => p.id_producto === 1);
    expect(pizza).toBeTruthy();
    expect(Number(pizza.total_vendido)).toBeGreaterThanOrEqual(2);
  });
});