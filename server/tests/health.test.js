import request from 'supertest';
import app from '../src/app.js';

describe('GET /api/v1/health', () => {
  it('returns the standard success response', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({
      success: true,
      message: 'DevPulse API is running.',
      data: {
        status: 'ok',
        database: expect.any(String),
        uptimeSeconds: expect.any(Number),
        timestamp: expect.any(String),
      },
    });
  });

  it('sets security headers via Helmet', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
