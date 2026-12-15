import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env, TEST_JWT_SECRET } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';

// Database-backed: runs against MONGODB_URI_TEST only. Test files run in parallel on the same
// database, so this file uses @auth.example.com addresses and removes only those users.
const DOMAIN = '@auth.example.com';
const cleanUp = () => User.deleteMany({ email: /@auth\.example\.com$/ });

const PASSWORD = 'CorrectHorse!42';
const newUser = (overrides = {}) => ({
  name: 'Auth Tester',
  email: `tester${DOMAIN}`,
  password: PASSWORD,
  ...overrides,
});

const register = (body) => request(app).post('/api/v1/auth/register').send(body);
const login = (body) => request(app).post('/api/v1/auth/login').send(body);
const getMe = (authorization) => {
  const req = request(app).get('/api/v1/auth/me');
  return authorization === undefined ? req : req.set('Authorization', authorization);
};

// Fails if a password or bcrypt hash appears anywhere in a response body.
function expectNoPassword(body) {
  const text = JSON.stringify(body);
  expect(text).not.toMatch(/password/i);
  expect(text).not.toMatch(/\$2[aby]\$/);
}

beforeAll(async () => {
  if (!env.isTest) throw new Error('Auth tests must run with NODE_ENV=test');
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await connectDB(env.mongoUri);
  await User.init();
}, 30000);

afterEach(cleanUp);

afterAll(async () => {
  await cleanUp();
  await disconnectDB();
  jest.restoreAllMocks();
});

describe('POST /api/v1/auth/register', () => {
  it('creates a USER account and returns a token and safe profile', async () => {
    const res = await register(newUser({ email: `  New.User${DOMAIN.toUpperCase()} ` }));

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      success: true,
      message: 'Registration successful.',
      data: {
        token: expect.any(String),
        user: {
          id: expect.any(String),
          name: 'Auth Tester',
          email: `new.user${DOMAIN}`,
          role: 'USER',
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      },
    });
    expect(jwt.verify(res.body.data.token, TEST_JWT_SECRET).sub).toBe(res.body.data.user.id);
  });

  it('stores the password as a bcrypt hash', async () => {
    const res = await register(newUser());
    const stored = await User.findById(res.body.data.user.id).select('+password');

    expect(stored.password).not.toBe(PASSWORD);
    expect(stored.password).toMatch(/^\$2[aby]\$12\$/);
    await expect(stored.comparePassword(PASSWORD)).resolves.toBe(true);
  });

  it('never returns the password or its hash', async () => {
    const res = await register(newUser());

    expect(res.status).toBe(201);
    expectNoPassword(res.body);
  });

  it('rejects a duplicate email (in any letter case) with 409', async () => {
    await register(newUser());
    const res = await register(newUser({ email: `TESTER${DOMAIN}` }));

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ success: false, message: 'Email is already registered.' });
  });

  it('rejects an invalid email with 400', async () => {
    const res = await register(newUser({ email: 'not-an-email' }));

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Request validation failed.');
    expect(res.body.errors).toEqual([{ field: 'email', message: expect.any(String) }]);
  });

  it('rejects a password shorter than 8 characters with 400', async () => {
    const res = await register(newUser({ password: 'short12' }));

    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([
      { field: 'password', message: 'Password must be at least 8 characters' },
    ]);
    await expect(User.exists({ email: `tester${DOMAIN}` })).resolves.toBeNull();
  });

  it('rejects a missing name with 400', async () => {
    const res = await register(newUser({ name: '   ' }));

    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([{ field: 'name', message: 'Name is required' }]);
  });

  it('ignores a role sent by the client and creates a USER', async () => {
    const res = await register(newUser({ role: 'ADMIN' }));

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('USER');
    const stored = await User.findById(res.body.data.user.id);
    expect(stored.role).toBe('USER');
  });
});

describe('POST /api/v1/auth/login', () => {
  beforeEach(async () => {
    await register(newUser());
  });

  it('accepts the correct password and returns a valid JWT', async () => {
    const res = await login({ email: `Tester${DOMAIN}`, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Login successful.');
    expect(res.body.data.user).toMatchObject({ email: `tester${DOMAIN}`, role: 'USER' });

    const payload = jwt.verify(res.body.data.token, TEST_JWT_SECRET);
    expect(payload.sub).toBe(res.body.data.user.id);
    // Expiry comes from JWT_EXPIRES_IN, which defaults to one day.
    expect(payload.exp - payload.iat).toBe(24 * 60 * 60);
  });

  it('never returns the password or its hash', async () => {
    const res = await login({ email: `tester${DOMAIN}`, password: PASSWORD });

    expect(res.status).toBe(200);
    expectNoPassword(res.body);
  });

  it('rejects an incorrect password with 401', async () => {
    const res = await login({ email: `tester${DOMAIN}`, password: 'WrongPassword!1' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Invalid email or password.' });
  });

  it('rejects an unknown email with the same 401 response', async () => {
    const res = await login({ email: `nobody${DOMAIN}`, password: PASSWORD });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Invalid email or password.' });
  });

  it('rejects invalid input with 400', async () => {
    const res = await login({ email: 'not-an-email', password: '' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Request validation failed.');
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['email', 'password']);
  });
});

describe('GET /api/v1/auth/me', () => {
  let token;
  let userId;

  beforeEach(async () => {
    const res = await register(newUser());
    token = res.body.data.token;
    userId = res.body.data.user.id;
  });

  it('returns the current user for a valid token', async () => {
    const res = await getMe(`Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: 'Current user.',
      data: {
        user: {
          id: userId,
          name: 'Auth Tester',
          email: `tester${DOMAIN}`,
          role: 'USER',
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      },
    });
  });

  it('never returns the password or its hash', async () => {
    const res = await getMe(`Bearer ${token}`);

    expect(res.status).toBe(200);
    expectNoPassword(res.body);
  });

  it('rejects a missing token with 401', async () => {
    const res = await getMe();

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Authentication required.' });
  });

  it('rejects a header that is not a Bearer token with 401', async () => {
    const res = await getMe(`Token ${token}`);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Authentication required.' });
  });

  it.each([
    ['a malformed token', () => 'not.a.jwt'],
    ['a token signed with another secret', () => jwt.sign({}, 'x'.repeat(32), { subject: userId })],
    ['a token whose subject is not a user ID', () => jwt.sign({}, TEST_JWT_SECRET, { subject: 'abc' })],
  ])('rejects %s with 401', async (_label, makeToken) => {
    const res = await getMe(`Bearer ${makeToken()}`);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Invalid or expired token.' });
  });

  it('rejects an expired token with 401', async () => {
    const expired = jwt.sign(
      { exp: Math.floor(Date.now() / 1000) - 60 },
      TEST_JWT_SECRET,
      { subject: userId },
    );
    const res = await getMe(`Bearer ${expired}`);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Invalid or expired token.' });
  });

  it('rejects a valid token for a user that no longer exists with 401', async () => {
    await User.findByIdAndDelete(userId);
    const res = await getMe(`Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Invalid or expired token.' });
  });

  it('rejects a valid token for an ID that never existed with 401', async () => {
    const ghost = jwt.sign({}, TEST_JWT_SECRET, {
      subject: new mongoose.Types.ObjectId().toString(),
    });
    const res = await getMe(`Bearer ${ghost}`);

    expect(res.status).toBe(401);
  });
});
