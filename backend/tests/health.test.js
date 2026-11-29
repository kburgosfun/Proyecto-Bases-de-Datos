const request = require('supertest');
const createApp = require('../src/app');

// globals de vitest habilitados en vitest.config.js (describe/it/expect)
describe('GET /api/health', () => {
  it('responde 200 con { status: "ok" }', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});