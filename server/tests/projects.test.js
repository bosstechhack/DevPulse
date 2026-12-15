import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Project from '../src/models/Project.js';
import User from '../src/models/User.js';

// Database-backed: runs against MONGODB_URI_TEST only. Test files run in parallel on the same
// database, so this file uses @projects.example.com users and removes only their data.
const DOMAIN = 'projects.example.com';
const USER_EMAIL = /@projects\.example\.com$/;
const PASSWORD = 'Password!123';

async function cleanUp() {
  const users = await User.find({ email: USER_EMAIL }).select('_id');
  const ids = users.map((u) => u._id);
  await Project.deleteMany({ $or: [{ owner: { $in: ids } }, { members: { $in: ids } }] });
  await User.deleteMany({ _id: { $in: ids } });
}

// Registers a user through the API and returns { id, email, auth } where auth is the header value.
async function registerUser(handle) {
  const email = `${handle}@${DOMAIN}`;
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: handle, email, password: PASSWORD });
  return { id: res.body.data.user.id, email, auth: `Bearer ${res.body.data.token}` };
}

const api = {
  create: (user, body) => request(app).post('/api/v1/projects').set('Authorization', user.auth).send(body),
  list: (user) => request(app).get('/api/v1/projects').set('Authorization', user.auth),
  get: (user, id) => request(app).get(`/api/v1/projects/${id}`).set('Authorization', user.auth),
  update: (user, id, body) =>
    request(app).patch(`/api/v1/projects/${id}`).set('Authorization', user.auth).send(body),
  addMember: (user, id, email) =>
    request(app).post(`/api/v1/projects/${id}/members`).set('Authorization', user.auth).send({ email }),
};

const memberIds = (project) => project.members.map((m) => m.id).sort();

let owner;
let member;
let outsider;

beforeAll(async () => {
  if (!env.isTest) throw new Error('Project API tests must run with NODE_ENV=test');
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await connectDB(env.mongoUri);
  await User.init();
  await cleanUp();
  owner = await registerUser('owner');
  member = await registerUser('member');
  outsider = await registerUser('outsider');
}, 30000);

afterEach(async () => {
  await Project.deleteMany({ owner: { $in: [owner.id, member.id, outsider.id] } });
});

afterAll(async () => {
  await cleanUp();
  await disconnectDB();
  jest.restoreAllMocks();
});

// Creates a project owned by `owner` with `member` added through the API.
async function createSharedProject() {
  const created = await api.create(owner, { name: 'Shared project', description: 'Team work' });
  await api.addMember(owner, created.body.data.project.id, member.email);
  return created.body.data.project.id;
}

describe('POST /api/v1/projects', () => {
  it('creates a project owned by the caller, who is also its only member', async () => {
    const res = await api.create(owner, { name: '  DevPulse  ', description: ' Issue tracker ' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      success: true,
      message: 'Project created.',
      data: {
        project: {
          id: expect.any(String),
          name: 'DevPulse',
          description: 'Issue tracker',
          owner: { id: owner.id, name: 'owner', email: owner.email },
          members: [{ id: owner.id, name: 'owner', email: owner.email }],
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      },
    });
  });

  it('allows the description to be omitted', async () => {
    const res = await api.create(owner, { name: 'No description' });

    expect(res.status).toBe(201);
    expect(res.body.data.project.description).toBe('');
  });

  it('ignores owner and members sent by the client', async () => {
    const res = await api.create(owner, {
      name: 'Hijack attempt',
      owner: outsider.id,
      members: [outsider.id, member.id],
    });

    expect(res.status).toBe(201);
    expect(res.body.data.project.owner.id).toBe(owner.id);
    expect(memberIds(res.body.data.project)).toEqual([owner.id]);
    const stored = await Project.findById(res.body.data.project.id);
    expect(String(stored.owner)).toBe(owner.id);
    expect(stored.members.map(String)).toEqual([owner.id]);
  });

  it.each([
    ['a missing name', {}],
    ['a name under 3 characters', { name: ' ab ' }],
    ['a name over 100 characters', { name: 'x'.repeat(101) }],
    ['a non-string description', { name: 'Valid name', description: 42 }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await api.create(owner, body);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Request validation failed.');
  });

  it('rejects an unauthenticated request with 401', async () => {
    const res = await request(app).post('/api/v1/projects').send({ name: 'Anonymous' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Authentication required.' });
  });
});

describe('GET /api/v1/projects', () => {
  it('lists only the projects the caller belongs to', async () => {
    const sharedId = await createSharedProject();
    const own = await api.create(member, { name: 'Member own project' });
    await api.create(outsider, { name: 'Outsider project' });

    const res = await api.list(member);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.projects.map((p) => p.id).sort()).toEqual(
      [sharedId, own.body.data.project.id].sort(),
    );
  });

  it('returns an empty list for a user with no projects', async () => {
    await api.create(owner, { name: 'Not yours' });
    const res = await api.list(outsider);

    expect(res.status).toBe(200);
    expect(res.body.data.projects).toEqual([]);
  });

  it('rejects an unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/v1/projects');

    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/projects/:projectId', () => {
  it('lets a member view the project', async () => {
    const id = await createSharedProject();
    const res = await api.get(member, id);

    expect(res.status).toBe(200);
    expect(res.body.data.project).toMatchObject({ id, name: 'Shared project' });
    expect(memberIds(res.body.data.project)).toEqual([owner.id, member.id].sort());
  });

  it('returns 403 to a non-member', async () => {
    const id = await createSharedProject();
    const res = await api.get(outsider, id);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ success: false, message: 'You are not a member of this project.' });
  });

  it('returns 404 for a project that does not exist', async () => {
    const res = await api.get(owner, new mongoose.Types.ObjectId().toString());

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Project not found.' });
  });

  it('returns 400 for a malformed project ID', async () => {
    const res = await api.get(owner, 'not-an-id');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Invalid project ID.' });
  });
});

describe('PATCH /api/v1/projects/:projectId', () => {
  it('lets the owner update the name and description', async () => {
    const id = await createSharedProject();
    const res = await api.update(owner, id, { name: ' Renamed ', description: 'New text' });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Project updated.');
    expect(res.body.data.project).toMatchObject({ id, name: 'Renamed', description: 'New text' });
  });

  it('lets the owner update only the description, including clearing it', async () => {
    const id = await createSharedProject();
    const res = await api.update(owner, id, { description: '' });

    expect(res.status).toBe(200);
    expect(res.body.data.project).toMatchObject({ name: 'Shared project', description: '' });
  });

  it('returns 403 to a member who is not the owner', async () => {
    const id = await createSharedProject();
    const res = await api.update(member, id, { name: 'Member rename' });

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      message: 'Only the project owner can update the project.',
    });
    expect((await Project.findById(id)).name).toBe('Shared project');
  });

  it('returns 403 to a non-member', async () => {
    const id = await createSharedProject();
    const res = await api.update(outsider, id, { name: 'Outsider rename' });

    expect(res.status).toBe(403);
    expect((await Project.findById(id)).name).toBe('Shared project');
  });

  it.each([
    ['an empty body', {}],
    ['a name under 3 characters', { name: 'ab' }],
    ['a description over 1000 characters', { description: 'x'.repeat(1001) }],
  ])('rejects %s with 400', async (_label, body) => {
    const id = await createSharedProject();
    const res = await api.update(owner, id, body);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Request validation failed.');
  });

  it('never changes owner or members', async () => {
    const id = await createSharedProject();
    const res = await api.update(owner, id, {
      name: 'Still mine',
      owner: outsider.id,
      members: [outsider.id],
    });

    expect(res.status).toBe(200);
    expect(res.body.data.project.owner.id).toBe(owner.id);
    expect(memberIds(res.body.data.project)).toEqual([owner.id, member.id].sort());
  });

  it('rejects a body containing only owner or members with 400', async () => {
    const id = await createSharedProject();
    const res = await api.update(owner, id, { owner: outsider.id });

    expect(res.status).toBe(400);
    expect(String((await Project.findById(id)).owner)).toBe(owner.id);
  });
});

describe('POST /api/v1/projects/:projectId/members', () => {
  it('lets the owner add an existing user by email (normalized)', async () => {
    const created = await api.create(owner, { name: 'Team project' });
    const id = created.body.data.project.id;

    const res = await api.addMember(owner, id, `  MEMBER@${DOMAIN.toUpperCase()} `);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Member added.');
    expect(memberIds(res.body.data.project)).toEqual([owner.id, member.id].sort());
    expect(res.body.data.project.owner.id).toBe(owner.id);
  });

  it('gives the added user access to the project', async () => {
    const id = await createSharedProject();
    const res = await api.get(member, id);

    expect(res.status).toBe(200);
  });

  it('returns 403 to a member who is not the owner', async () => {
    const id = await createSharedProject();
    const res = await api.addMember(member, id, outsider.email);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ success: false, message: 'Only the project owner can add members.' });
    expect((await Project.findById(id)).members.map(String)).not.toContain(outsider.id);
  });

  it('returns 403 to a non-member', async () => {
    const id = await createSharedProject();
    const res = await api.addMember(outsider, id, outsider.email);

    expect(res.status).toBe(403);
    expect((await Project.findById(id)).members.map(String)).not.toContain(outsider.id);
  });

  it('returns 404 for an email with no registered user', async () => {
    const id = await createSharedProject();
    const res = await api.addMember(owner, id, `nobody@${DOMAIN}`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'No registered user with that email.' });
  });

  it('returns 400 for an invalid email', async () => {
    const id = await createSharedProject();
    const res = await api.addMember(owner, id, 'not-an-email');

    expect(res.status).toBe(400);
  });

  it('does not add the same user twice', async () => {
    const id = await createSharedProject();
    const res = await api.addMember(owner, id, member.email);

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      message: 'User is already a member of this project.',
    });
    expect((await Project.findById(id)).members).toHaveLength(2);
  });

  it('keeps the owner as a single member when the owner adds themself', async () => {
    const id = await createSharedProject();
    const res = await api.addMember(owner, id, owner.email);

    expect(res.status).toBe(409);
    const stored = await Project.findById(id);
    expect(stored.members.map(String).filter((m) => m === owner.id)).toHaveLength(1);
  });
});
