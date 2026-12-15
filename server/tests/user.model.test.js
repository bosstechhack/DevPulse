import { jest } from '@jest/globals';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User, { BCRYPT_COST } from '../src/models/User.js';

// Database-backed: runs only against MONGODB_URI_TEST (env.mongoUri when NODE_ENV=test),
// which env.js guarantees differs from the development MONGODB_URI.
const PASSWORD = 'CorrectHorse!42';
const validUser = (overrides = {}) => ({
  name: '  Test User  ',
  email: '  Test.User@Example.COM ',
  password: PASSWORD,
  ...overrides,
});

beforeAll(async () => {
  if (!env.isTest) throw new Error('User model tests must run with NODE_ENV=test');
  // Keep the connection log line out of test output.
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await connectDB(env.mongoUri);
  await User.init();
}, 30000);

// Test files run in parallel against the same test database, so each file only removes
// the users it created (this file uses @example.com addresses).
const cleanUp = () => User.deleteMany({ email: /@example\.com$/ });

afterEach(cleanUp);

afterAll(async () => {
  await cleanUp();
  await disconnectDB();
  jest.restoreAllMocks();
});

describe('User model', () => {
  it('normalizes name and email and applies the USER role by default', async () => {
    const user = await User.create(validUser());

    expect(user.role).toBe('USER');
    expect(user.name).toBe('Test User');
    expect(user.email).toBe('test.user@example.com');
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it('stores the password as a bcrypt hash, not plaintext', async () => {
    const { _id } = await User.create(validUser());
    const stored = await User.findById(_id).select('+password');

    expect(stored.password).not.toBe(PASSWORD);
    expect(stored.password).toMatch(new RegExp(`^\\$2[aby]\\$${BCRYPT_COST}\\$.{53}$`));
  });

  it('comparePassword() accepts the correct password', async () => {
    const { _id } = await User.create(validUser());
    const stored = await User.findById(_id).select('+password');

    await expect(stored.comparePassword(PASSWORD)).resolves.toBe(true);
  });

  it('comparePassword() rejects an incorrect password', async () => {
    const { _id } = await User.create(validUser());
    const stored = await User.findById(_id).select('+password');

    await expect(stored.comparePassword('wrong-password')).resolves.toBe(false);
  });

  it('excludes the password from ordinary queries', async () => {
    const { _id } = await User.create(validUser());

    const byId = await User.findById(_id);
    const [fromFind] = await User.find({ _id });
    const lean = await User.findById(_id).lean();

    expect(byId.password).toBeUndefined();
    expect(fromFind.password).toBeUndefined();
    expect(lean).not.toHaveProperty('password');
  });

  it('does not rehash the password when an unrelated field is updated', async () => {
    const { _id } = await User.create(validUser());
    const user = await User.findById(_id).select('+password');
    const originalHash = user.password;

    user.name = 'Renamed User';
    await user.save();

    const reloaded = await User.findById(_id).select('+password');
    expect(reloaded.name).toBe('Renamed User');
    expect(reloaded.password).toBe(originalHash);
    await expect(reloaded.comparePassword(PASSWORD)).resolves.toBe(true);
  });

  it('rehashes when the password itself is changed', async () => {
    const { _id } = await User.create(validUser());
    const user = await User.findById(_id).select('+password');
    const originalHash = user.password;

    user.password = 'AnotherPass!99';
    await user.save();

    const reloaded = await User.findById(_id).select('+password');
    expect(reloaded.password).not.toBe(originalHash);
    await expect(reloaded.comparePassword('AnotherPass!99')).resolves.toBe(true);
    await expect(reloaded.comparePassword(PASSWORD)).resolves.toBe(false);
  });

  it('rejects an invalid email', async () => {
    await expect(User.create(validUser({ email: 'not-an-email' }))).rejects.toMatchObject({
      name: 'ValidationError',
      errors: { email: expect.objectContaining({ kind: 'regexp' }) },
    });
  });

  it.each(['name', 'email', 'password'])('rejects a missing %s', async (field) => {
    const data = validUser();
    delete data[field];

    await expect(User.create(data)).rejects.toMatchObject({
      name: 'ValidationError',
      errors: { [field]: expect.objectContaining({ kind: 'required' }) },
    });
  });

  it('rejects a password shorter than 8 characters', async () => {
    await expect(User.create(validUser({ password: 'short12' }))).rejects.toMatchObject({
      name: 'ValidationError',
      errors: { password: expect.objectContaining({ kind: 'minlength' }) },
    });
  });

  it('accepts a password of exactly 8 characters', async () => {
    const { _id } = await User.create(validUser({ password: 'eight888' }));
    const stored = await User.findById(_id).select('+password');

    await expect(stored.comparePassword('eight888')).resolves.toBe(true);
  });

  it('rejects an invalid role', async () => {
    await expect(User.create(validUser({ role: 'SUPERUSER' }))).rejects.toMatchObject({
      name: 'ValidationError',
      errors: { role: expect.objectContaining({ kind: 'enum' }) },
    });
  });

  it('rejects a duplicate email regardless of case', async () => {
    await User.create(validUser());

    await expect(
      User.create(validUser({ email: 'TEST.USER@example.com' })),
    ).rejects.toMatchObject({ code: 11000 });
  });
});
