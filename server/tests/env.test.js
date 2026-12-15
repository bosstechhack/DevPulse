import { parseEnv, TEST_JWT_SECRET } from '../src/config/env.js';

const DEV_URI = 'mongodb://127.0.0.1:27017/devpulse';
const TEST_URI = 'mongodb://127.0.0.1:27017/devpulse_test';
const STRONG_SECRET = 'a'.repeat(32);
const DEV = { NODE_ENV: 'development', MONGODB_URI: DEV_URI, JWT_SECRET: STRONG_SECRET };

describe('parseEnv', () => {
  it('applies defaults and selects MONGODB_URI outside tests', () => {
    const env = parseEnv(DEV);

    expect(env.port).toBe(5000);
    expect(env.clientUrl).toBe('http://localhost:5173');
    expect(env.mongoUri).toBe(DEV_URI);
  });

  it('selects MONGODB_URI_TEST when NODE_ENV=test', () => {
    const env = parseEnv({ NODE_ENV: 'test', MONGODB_URI: DEV_URI, MONGODB_URI_TEST: TEST_URI });

    expect(env.mongoUri).toBe(TEST_URI);
  });

  it('requires MONGODB_URI in development', () => {
    expect(() => parseEnv({ NODE_ENV: 'development', JWT_SECRET: STRONG_SECRET })).toThrow(
      /MONGODB_URI: is required/,
    );
  });

  it('requires MONGODB_URI_TEST in tests', () => {
    expect(() => parseEnv({ NODE_ENV: 'test', MONGODB_URI: DEV_URI })).toThrow(
      /MONGODB_URI_TEST: is required/,
    );
  });

  it('rejects a test database identical to the development database', () => {
    expect(() =>
      parseEnv({ NODE_ENV: 'test', MONGODB_URI: DEV_URI, MONGODB_URI_TEST: DEV_URI }),
    ).toThrow(/must point to a different database/);
  });

  it('rejects malformed values', () => {
    expect(() =>
      parseEnv({ MONGODB_URI: 'http://example.com', PORT: 'abc', JWT_SECRET: STRONG_SECRET }),
    ).toThrow(/MONGODB_URI: must start with mongodb/);
  });
});

describe('parseEnv JWT settings', () => {
  it('requires JWT_SECRET in development', () => {
    expect(() => parseEnv({ NODE_ENV: 'development', MONGODB_URI: DEV_URI })).toThrow(
      /JWT_SECRET: is required when NODE_ENV=development/,
    );
  });

  it('requires JWT_SECRET in production', () => {
    expect(() => parseEnv({ NODE_ENV: 'production', MONGODB_URI: DEV_URI })).toThrow(
      /JWT_SECRET: is required when NODE_ENV=production/,
    );
  });

  it('treats a whitespace-only JWT_SECRET as missing', () => {
    expect(() => parseEnv({ ...DEV, JWT_SECRET: '    ' })).toThrow(/JWT_SECRET: is required/);
  });

  it('rejects a JWT_SECRET shorter than 32 characters', () => {
    expect(() => parseEnv({ ...DEV, JWT_SECRET: 'a'.repeat(31) })).toThrow(
      /JWT_SECRET: must be at least 32 characters/,
    );
  });

  it('accepts a JWT_SECRET of exactly 32 characters', () => {
    expect(parseEnv(DEV).jwtSecret).toBe(STRONG_SECRET);
  });

  it('uses the fixed test secret when NODE_ENV=test, even without JWT_SECRET', () => {
    const env = parseEnv({ NODE_ENV: 'test', MONGODB_URI_TEST: TEST_URI });

    expect(env.jwtSecret).toBe(TEST_JWT_SECRET);
    expect(TEST_JWT_SECRET.length).toBeGreaterThanOrEqual(32);
  });

  it('ignores a provided JWT_SECRET when NODE_ENV=test', () => {
    const env = parseEnv({ NODE_ENV: 'test', MONGODB_URI_TEST: TEST_URI, JWT_SECRET: 'short' });

    expect(env.jwtSecret).toBe(TEST_JWT_SECRET);
  });

  it('defaults JWT_EXPIRES_IN to 1d', () => {
    expect(parseEnv(DEV).jwtExpiresIn).toBe('1d');
  });

  it('uses a provided JWT_EXPIRES_IN', () => {
    expect(parseEnv({ ...DEV, JWT_EXPIRES_IN: '12h' }).jwtExpiresIn).toBe('12h');
  });

  it('never includes the secret value in validation errors', () => {
    const secret = 'short-secret-value';
    let message = '';
    try {
      parseEnv({ ...DEV, JWT_SECRET: secret });
    } catch (error) {
      message = error.message;
    }

    expect(message).toMatch(/JWT_SECRET: must be at least 32 characters/);
    expect(message).not.toContain(secret);
  });
});
