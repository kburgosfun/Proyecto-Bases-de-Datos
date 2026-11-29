const errorHandler = require('../src/middleware/errorHandler');
const AppError = require('../src/middleware/AppError');

function fakeRes() {
  return {
    statusCode: null, body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
}
function run(err) {
  const res = fakeRes();
  errorHandler(err, {}, res, () => {});
  return res;
}

describe('errorHandler: mapeo de errores a HTTP', () => {
  it('AppError respeta su status y mensaje', () => {
    const r = run(new AppError(404, 'No encontrado'));
    expect(r.statusCode).toBe(404);
    expect(r.body.error).toBe('No encontrado');
  });
  it('errno 1062 (duplicado) -> 409', () => {
    expect(run({ errno: 1062 }).statusCode).toBe(409);
  });
  it('errno 1451/1452 (FK) -> 409', () => {
    expect(run({ errno: 1451 }).statusCode).toBe(409);
    expect(run({ errno: 1452 }).statusCode).toBe(409);
  });
  it('errno 3819 (CHECK) -> 422', () => {
    expect(run({ errno: 3819 }).statusCode).toBe(422);
  });
  it('SIGNAL sqlState 45000 -> 409 con el mensaje de negocio', () => {
    const r = run({ sqlState: '45000', sqlMessage: 'Stock insuficiente' });
    expect(r.statusCode).toBe(409);
    expect(r.body.error).toBe('Stock insuficiente');
  });
  it('error desconocido -> 500', () => {
    expect(run(new Error('boom')).statusCode).toBe(500);
  });
});