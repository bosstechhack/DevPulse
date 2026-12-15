import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import app from '../src/app.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

describe('not-found handling', () => {
  it('returns 404 in the standard error format for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: 'Route not found: GET /api/v1/does-not-exist',
    });
  });
});

describe('error middleware', () => {
  it('returns 400 for malformed JSON bodies', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Malformed JSON in request body.' });
  });

  // A throwaway app exercises the shared error handler with controlled failures.
  const testApp = express();
  testApp.get('/async-failure', async () => {
    throw new Error('database password is hunter2');
  });
  testApp.get('/conflict', () => {
    const error = new Error('Email is already registered.');
    error.statusCode = 409;
    throw error;
  });
  testApp.get('/validation', () => {
    z.object({ title: z.string().min(3) }).parse({ title: 'x' });
  });
  testApp.use(errorHandler);

  it('turns rejected async handlers into a generic 500 without leaking details', async () => {
    const res = await request(testApp).get('/async-failure');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, message: 'Internal server error.' });
    expect(JSON.stringify(res.body)).not.toMatch(/hunter2|stack/);
  });

  it('uses the status code and message of client errors', async () => {
    const res = await request(testApp).get('/conflict');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ success: false, message: 'Email is already registered.' });
  });

  it('formats Zod validation errors with per-field details', async () => {
    const res = await request(testApp).get('/validation');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Request validation failed.');
    expect(res.body.errors).toEqual([{ field: 'title', message: expect.any(String) }]);
  });
});

describe('JSON body size limit (10kb)', () => {
  const jsonOfSize = (bytes) => JSON.stringify({ data: 'x'.repeat(bytes - 12) });

  it('rejects bodies over 10kb with 413 in the standard error format', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send(jsonOfSize(11 * 1024));

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ success: false, message: 'Request body is too large.' });
  });

  it('accepts bodies under the limit (reaching routing instead of failing with 413)', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send(jsonOfSize(9 * 1024));

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
