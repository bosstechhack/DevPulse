import { jest } from '@jest/globals';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Project from '../src/models/Project.js';
import User from '../src/models/User.js';

// Database-backed: runs against MONGODB_URI_TEST only. Test files run in parallel on the same
// database, so this file only creates and removes data it can identify as its own.
const USER_EMAIL = /@project-model\.example\.com$/;
let owner;
let member;

async function cleanUp() {
  const users = await User.find({ email: USER_EMAIL }).select('_id');
  const ids = users.map((u) => u._id);
  await Project.deleteMany({ $or: [{ owner: { $in: ids } }, { members: { $in: ids } }] });
  await User.deleteMany({ _id: { $in: ids } });
}

beforeAll(async () => {
  if (!env.isTest) throw new Error('Project model tests must run with NODE_ENV=test');
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await connectDB(env.mongoUri);
  await cleanUp();
  [owner, member] = await User.create([
    { name: 'Owner', email: 'owner@project-model.example.com', password: 'Password!1' },
    { name: 'Member', email: 'member@project-model.example.com', password: 'Password!1' },
  ]);
}, 30000);

afterEach(async () => {
  await Project.deleteMany({ owner: owner._id });
});

afterAll(async () => {
  await cleanUp();
  await disconnectDB();
  jest.restoreAllMocks();
});

describe('Project model', () => {
  it('creates a valid project with trimmed name, default description and timestamps', async () => {
    const project = await Project.create({ name: '  DevPulse  ', owner: owner._id });

    expect(project.name).toBe('DevPulse');
    expect(project.description).toBe('');
    expect(project.createdAt).toBeInstanceOf(Date);
    expect(project.updatedAt).toBeInstanceOf(Date);
  });

  it('adds the owner to members automatically, exactly once', async () => {
    const withoutOwner = await Project.create({ name: 'Alpha', owner: owner._id });
    const ownerListed = await Project.create({
      name: 'Beta',
      owner: owner._id,
      members: [member._id, owner._id],
    });

    expect(withoutOwner.members.map(String)).toEqual([String(owner._id)]);
    expect(ownerListed.members.map(String).sort()).toEqual(
      [String(owner._id), String(member._id)].sort(),
    );
  });

  it('stores owner and members as references to User', async () => {
    const { _id } = await Project.create({
      name: 'Gamma',
      owner: owner._id,
      members: [member._id],
    });
    const project = await Project.findById(_id).populate('owner').populate('members');

    expect(project.owner.email).toBe('owner@project-model.example.com');
    expect(project.members.map((m) => m.email).sort()).toEqual([
      'member@project-model.example.com',
      'owner@project-model.example.com',
    ]);
    expect(project.owner.password).toBeUndefined();
  });

  it('requires a name', async () => {
    await expect(Project.create({ owner: owner._id })).rejects.toMatchObject({
      name: 'ValidationError',
      errors: { name: expect.objectContaining({ kind: 'required' }) },
    });
  });

  it('rejects a name shorter than 3 characters after trimming', async () => {
    await expect(Project.create({ name: '  ab  ', owner: owner._id })).rejects.toMatchObject({
      errors: { name: expect.objectContaining({ kind: 'minlength' }) },
    });
  });

  it('rejects a name longer than 100 characters', async () => {
    await expect(
      Project.create({ name: 'x'.repeat(101), owner: owner._id }),
    ).rejects.toMatchObject({ errors: { name: expect.objectContaining({ kind: 'maxlength' }) } });
  });

  it('accepts names of exactly 3 and 100 characters', async () => {
    await expect(Project.create({ name: 'abc', owner: owner._id })).resolves.toBeDefined();
    await expect(Project.create({ name: 'x'.repeat(100), owner: owner._id })).resolves.toBeDefined();
  });

  it('requires an owner', async () => {
    await expect(Project.create({ name: 'No owner' })).rejects.toMatchObject({
      errors: { owner: expect.objectContaining({ kind: 'required' }) },
    });
  });

  it('rejects an owner that is not an ObjectId', async () => {
    await expect(Project.create({ name: 'Bad owner', owner: 'abc' })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });

  it('keeps the owner in members when the members list is replaced', async () => {
    const project = await Project.create({ name: 'Delta', owner: owner._id });
    project.members = [member._id];
    await project.save();

    expect(project.members.map(String)).toContain(String(owner._id));
  });
});
