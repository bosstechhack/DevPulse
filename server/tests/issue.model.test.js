import { jest } from '@jest/globals';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Issue from '../src/models/Issue.js';
import Project from '../src/models/Project.js';
import User from '../src/models/User.js';

// Database-backed: runs against MONGODB_URI_TEST only. Test files run in parallel on the same
// database, so this file only removes the users, projects and issues it created.
const USER_EMAIL = /@issue-model\.example\.com$/;
let reporter;
let project;

async function cleanUp() {
  const users = await User.find({ email: USER_EMAIL }).select('_id');
  const userIds = users.map((u) => u._id);
  const projects = await Project.find({ owner: { $in: userIds } }).select('_id');
  await Issue.deleteMany({ project: { $in: projects.map((p) => p._id) } });
  await Project.deleteMany({ owner: { $in: userIds } });
  await User.deleteMany({ _id: { $in: userIds } });
}

const validIssue = (overrides = {}) => ({
  project: project._id,
  reporter: reporter._id,
  title: 'Login button broken',
  ...overrides,
});

beforeAll(async () => {
  if (!env.isTest) throw new Error('Issue model tests must run with NODE_ENV=test');
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await connectDB(env.mongoUri);
  await cleanUp();
  reporter = await User.create({
    name: 'Reporter',
    email: 'reporter@issue-model.example.com',
    password: 'Password!1',
  });
  project = await Project.create({ name: 'Issue model project', owner: reporter._id });
}, 30000);

afterEach(async () => {
  await Issue.deleteMany({ project: project._id });
});

afterAll(async () => {
  await cleanUp();
  await disconnectDB();
  jest.restoreAllMocks();
});

describe('Issue model', () => {
  it('creates a valid issue with defaults and timestamps', async () => {
    const issue = await Issue.create(validIssue({ title: '  Login button broken  ' }));

    expect(issue.title).toBe('Login button broken');
    expect(issue.description).toBe('');
    expect(issue.type).toBe('TASK');
    expect(issue.priority).toBe('MEDIUM');
    expect(issue.status).toBe('OPEN');
    expect(issue.assignee).toBeNull();
    expect(issue.createdAt).toBeInstanceOf(Date);
    expect(issue.updatedAt).toBeInstanceOf(Date);
  });

  it('stores project and reporter as references', async () => {
    const { _id } = await Issue.create(validIssue());
    const issue = await Issue.findById(_id).populate('project').populate('reporter');

    expect(issue.project.name).toBe('Issue model project');
    expect(issue.reporter.email).toBe('reporter@issue-model.example.com');
    expect(issue.reporter.password).toBeUndefined();
  });

  it.each(['title', 'project', 'reporter'])('requires %s', async (field) => {
    const data = validIssue();
    delete data[field];

    await expect(Issue.create(data)).rejects.toMatchObject({
      name: 'ValidationError',
      errors: { [field]: expect.objectContaining({ kind: 'required' }) },
    });
  });

  it('rejects a title shorter than 3 characters after trimming', async () => {
    await expect(Issue.create(validIssue({ title: '  ab ' }))).rejects.toMatchObject({
      errors: { title: expect.objectContaining({ kind: 'minlength' }) },
    });
  });

  it('rejects a title longer than 150 characters', async () => {
    await expect(Issue.create(validIssue({ title: 'x'.repeat(151) }))).rejects.toMatchObject({
      errors: { title: expect.objectContaining({ kind: 'maxlength' }) },
    });
  });

  it('accepts titles of exactly 3 and 150 characters', async () => {
    await expect(Issue.create(validIssue({ title: 'abc' }))).resolves.toBeDefined();
    await expect(Issue.create(validIssue({ title: 'x'.repeat(150) }))).resolves.toBeDefined();
  });

  it('rejects a description longer than 5000 characters', async () => {
    await expect(
      Issue.create(validIssue({ description: 'x'.repeat(5001) })),
    ).rejects.toMatchObject({ errors: { description: expect.objectContaining({ kind: 'maxlength' }) } });
  });

  it('accepts every valid type, priority and status', async () => {
    const issue = await Issue.create(
      validIssue({ type: 'BUG', priority: 'CRITICAL', status: 'IN_PROGRESS' }),
    );
    expect(issue).toMatchObject({ type: 'BUG', priority: 'CRITICAL', status: 'IN_PROGRESS' });

    for (const [field, values] of [
      ['type', ['BUG', 'FEATURE', 'TASK']],
      ['priority', ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']],
      ['status', ['OPEN', 'IN_PROGRESS', 'RESOLVED']],
    ]) {
      for (const value of values) {
        await expect(new Issue(validIssue({ [field]: value })).validate()).resolves.toBeUndefined();
      }
    }
  });

  it.each([
    ['type', 'EPIC'],
    ['priority', 'URGENT'],
    ['status', 'CLOSED'],
  ])('rejects an invalid %s', async (field, value) => {
    await expect(Issue.create(validIssue({ [field]: value }))).rejects.toMatchObject({
      errors: { [field]: expect.objectContaining({ kind: 'enum' }) },
    });
  });
});
