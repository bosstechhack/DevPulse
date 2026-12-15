import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Issue from '../src/models/Issue.js';
import Project from '../src/models/Project.js';
import User from '../src/models/User.js';

// Database-backed: runs against MONGODB_URI_TEST only. Test files run in parallel on the same
// database, so this file uses @issues.example.com users and removes only their data.
const DOMAIN = 'issues.example.com';
const USER_EMAIL = /@issues\.example\.com$/;
const PASSWORD = 'Password!123';

async function cleanUp() {
  const users = await User.find({ email: USER_EMAIL }).select('_id');
  const userIds = users.map((u) => u._id);
  const projects = await Project.find({ owner: { $in: userIds } }).select('_id');
  await Issue.deleteMany({ project: { $in: projects.map((p) => p._id) } });
  await Project.deleteMany({ owner: { $in: userIds } });
  await User.deleteMany({ _id: { $in: userIds } });
}

async function registerUser(handle) {
  const email = `${handle}@${DOMAIN}`;
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: handle, email, password: PASSWORD });
  return { id: res.body.data.user.id, email, auth: `Bearer ${res.body.data.token}` };
}

const send = (method, url, user, body) => {
  const req = request(app)[method](url);
  if (user) req.set('Authorization', user.auth);
  return body === undefined ? req : req.send(body);
};
const api = {
  createProject: (user, name) => send('post', '/api/v1/projects', user, { name }),
  addMember: (user, projectId, email) =>
    send('post', `/api/v1/projects/${projectId}/members`, user, { email }),
  create: (user, projectId, body) => send('post', `/api/v1/projects/${projectId}/issues`, user, body),
  list: (user, projectId, query = '') => send('get', `/api/v1/projects/${projectId}/issues${query}`, user),
  get: (user, issueId) => send('get', `/api/v1/issues/${issueId}`, user),
  update: (user, issueId, body) => send('patch', `/api/v1/issues/${issueId}`, user, body),
  assign: (user, issueId, assigneeId) =>
    send('patch', `/api/v1/issues/${issueId}/assignee`, user, { assigneeId }),
  setStatus: (user, issueId, status) =>
    send('patch', `/api/v1/issues/${issueId}/status`, user, { status }),
};

// owner owns the project; member and member2 belong to it; outsider does not.
let owner;
let member;
let member2;
let outsider;
let projectId;
let otherProjectId;

beforeAll(async () => {
  if (!env.isTest) throw new Error('Issue API tests must run with NODE_ENV=test');
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await connectDB(env.mongoUri);
  await User.init();
  await cleanUp();
  [owner, member, member2, outsider] = await Promise.all(
    ['owner', 'member', 'member2', 'outsider'].map(registerUser),
  );

  projectId = (await api.createProject(owner, 'Issue project')).body.data.project.id;
  await api.addMember(owner, projectId, member.email);
  await api.addMember(owner, projectId, member2.email);
  otherProjectId = (await api.createProject(outsider, 'Outsider project')).body.data.project.id;
}, 30000);

afterEach(async () => {
  await Issue.deleteMany({ project: { $in: [projectId, otherProjectId] } });
});

afterAll(async () => {
  await cleanUp();
  await disconnectDB();
  jest.restoreAllMocks();
});

// Creates an issue in the shared project, reported by `member` unless another user is given.
async function createIssue(body = {}, user = member) {
  const res = await api.create(user, projectId, { title: 'Crash on save', ...body });
  return res.body.data.issue;
}

describe('POST /api/v1/projects/:projectId/issues', () => {
  it('lets a member create an issue with server-set project, reporter and defaults', async () => {
    const res = await api.create(member, projectId, {
      title: '  Crash on save ',
      description: 'Steps to reproduce',
      type: 'BUG',
      priority: 'HIGH',
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      success: true,
      message: 'Issue created.',
      data: {
        issue: {
          id: expect.any(String),
          project: projectId,
          title: 'Crash on save',
          description: 'Steps to reproduce',
          type: 'BUG',
          priority: 'HIGH',
          status: 'OPEN',
          reporter: { id: member.id, name: 'member', email: member.email },
          assignee: null,
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      },
    });
  });

  it('applies TASK and MEDIUM when type and priority are omitted', async () => {
    const issue = await createIssue();

    expect(issue).toMatchObject({ type: 'TASK', priority: 'MEDIUM', status: 'OPEN' });
  });

  it('ignores reporter, project, status and assignee sent by the client', async () => {
    const res = await api.create(member, projectId, {
      title: 'Spoof attempt',
      reporter: owner.id,
      project: otherProjectId,
      status: 'RESOLVED',
      assignee: member2.id,
    });

    expect(res.status).toBe(201);
    expect(res.body.data.issue).toMatchObject({
      project: projectId,
      reporter: { id: member.id },
      status: 'OPEN',
      assignee: null,
    });
    const stored = await Issue.findById(res.body.data.issue.id);
    expect(String(stored.project)).toBe(projectId);
    expect(String(stored.reporter)).toBe(member.id);
  });

  it('returns 403 to a non-member', async () => {
    const res = await api.create(outsider, projectId, { title: 'Not allowed' });

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ success: false, message: 'You are not a member of this project.' });
  });

  it('returns 404 for a project that does not exist', async () => {
    const res = await api.create(member, new mongoose.Types.ObjectId().toString(), {
      title: 'Nowhere',
    });

    expect(res.status).toBe(404);
  });

  it('returns 401 without a token', async () => {
    const res = await api.create(null, projectId, { title: 'Anonymous' });

    expect(res.status).toBe(401);
  });

  it.each([
    ['a missing title', {}],
    ['a title under 3 characters', { title: 'ab' }],
    ['a title over 150 characters', { title: 'x'.repeat(151) }],
    ['a description over 5000 characters', { title: 'Valid', description: 'x'.repeat(5001) }],
    ['an invalid type', { title: 'Valid', type: 'EPIC' }],
    ['an invalid priority', { title: 'Valid', priority: 'URGENT' }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await api.create(member, projectId, body);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Request validation failed.');
  });
});

describe('GET /api/v1/projects/:projectId/issues', () => {
  it('lists the project issues newest first, without issues from other projects', async () => {
    const first = await createIssue({ title: 'First issue' });
    const second = await createIssue({ title: 'Second issue' });
    await api.create(outsider, otherProjectId, { title: 'Other project issue' });

    const res = await api.list(member, projectId);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Issues retrieved.');
    expect(res.body.data.issues.map((i) => i.id)).toEqual([second.id, first.id]);
  });

  it('filters by status', async () => {
    const open = await createIssue({ title: 'Still open' });
    const started = await createIssue({ title: 'Started' });
    await Issue.findByIdAndUpdate(started.id, { status: 'IN_PROGRESS' });

    const res = await api.list(member, projectId, '?status=IN_PROGRESS');

    expect(res.status).toBe(200);
    expect(res.body.data.issues.map((i) => i.id)).toEqual([started.id]);
    expect(res.body.data.issues.map((i) => i.id)).not.toContain(open.id);
  });

  it('filters by priority, and by status and priority together', async () => {
    const high = await createIssue({ title: 'High one', priority: 'HIGH' });
    await createIssue({ title: 'Low one', priority: 'LOW' });

    const byPriority = await api.list(member, projectId, '?priority=HIGH');
    const combined = await api.list(member, projectId, '?priority=HIGH&status=RESOLVED');

    expect(byPriority.body.data.issues.map((i) => i.id)).toEqual([high.id]);
    expect(combined.body.data.issues).toEqual([]);
  });

  it('rejects an invalid filter value with 400', async () => {
    const res = await api.list(member, projectId, '?status=CLOSED');

    expect(res.status).toBe(400);
  });

  it('returns 403 to a non-member', async () => {
    await createIssue();
    const res = await api.list(outsider, projectId);

    expect(res.status).toBe(403);
  });
});

describe('GET /api/v1/issues/:issueId', () => {
  it('lets a member view an issue', async () => {
    const issue = await createIssue();
    const res = await api.get(member2, issue.id);

    expect(res.status).toBe(200);
    expect(res.body.data.issue).toMatchObject({ id: issue.id, title: 'Crash on save' });
  });

  it('returns 403 to a non-member', async () => {
    const issue = await createIssue();
    const res = await api.get(outsider, issue.id);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ success: false, message: 'You are not a member of this project.' });
  });

  it('returns 404 for an issue that does not exist', async () => {
    const res = await api.get(member, new mongoose.Types.ObjectId().toString());

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Issue not found.' });
  });

  it('returns 400 for a malformed issue ID', async () => {
    const res = await api.get(member, 'not-an-id');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Invalid issue ID.' });
  });
});

describe('PATCH /api/v1/issues/:issueId', () => {
  it('lets the reporter update title, description, type and priority', async () => {
    const issue = await createIssue();
    const res = await api.update(member, issue.id, {
      title: 'Crash on save (Windows)',
      description: 'Only on Windows',
      type: 'FEATURE',
      priority: 'CRITICAL',
    });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Issue updated.');
    expect(res.body.data.issue).toMatchObject({
      title: 'Crash on save (Windows)',
      description: 'Only on Windows',
      type: 'FEATURE',
      priority: 'CRITICAL',
    });
  });

  it('lets the project owner update an issue reported by someone else', async () => {
    const issue = await createIssue();
    const res = await api.update(owner, issue.id, { priority: 'LOW' });

    expect(res.status).toBe(200);
    expect(res.body.data.issue.priority).toBe('LOW');
  });

  it('returns 403 to a member who is neither reporter nor owner', async () => {
    const issue = await createIssue();
    const res = await api.update(member2, issue.id, { title: 'Changed by member2' });

    expect(res.status).toBe(403);
    expect((await Issue.findById(issue.id)).title).toBe('Crash on save');
  });

  it('returns 403 to a non-member', async () => {
    const issue = await createIssue();
    const res = await api.update(outsider, issue.id, { title: 'Changed by outsider' });

    expect(res.status).toBe(403);
    expect((await Issue.findById(issue.id)).title).toBe('Crash on save');
  });

  it('never changes project, reporter, assignee or status', async () => {
    const issue = await createIssue();
    const res = await api.update(member, issue.id, {
      title: 'Renamed',
      project: otherProjectId,
      reporter: owner.id,
      assignee: member2.id,
      status: 'RESOLVED',
    });

    expect(res.status).toBe(200);
    const stored = await Issue.findById(issue.id);
    expect(stored.title).toBe('Renamed');
    expect(String(stored.project)).toBe(projectId);
    expect(String(stored.reporter)).toBe(member.id);
    expect(stored.assignee).toBeNull();
    expect(stored.status).toBe('OPEN');
  });

  it.each([
    ['an empty body', {}],
    ['a body with only protected fields', { status: 'RESOLVED', assignee: null }],
    ['a title under 3 characters', { title: 'ab' }],
    ['an invalid type', { type: 'EPIC' }],
  ])('rejects %s with 400', async (_label, body) => {
    const issue = await createIssue();
    const res = await api.update(member, issue.id, body);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Request validation failed.');
  });
});

describe('PATCH /api/v1/issues/:issueId/assignee', () => {
  it('lets the owner assign, reassign and unassign an issue', async () => {
    const issue = await createIssue();

    const assigned = await api.assign(owner, issue.id, member.id);
    expect(assigned.status).toBe(200);
    expect(assigned.body.message).toBe('Issue assigned.');
    expect(assigned.body.data.issue.assignee).toEqual({
      id: member.id,
      name: 'member',
      email: member.email,
    });

    const reassigned = await api.assign(owner, issue.id, member2.id);
    expect(reassigned.status).toBe(200);
    expect(reassigned.body.data.issue.assignee.id).toBe(member2.id);

    const unassigned = await api.assign(owner, issue.id, null);
    expect(unassigned.status).toBe(200);
    expect(unassigned.body.message).toBe('Issue unassigned.');
    expect(unassigned.body.data.issue.assignee).toBeNull();
  });

  it('lets the owner assign the issue to themself', async () => {
    const issue = await createIssue();
    const res = await api.assign(owner, issue.id, owner.id);

    expect(res.status).toBe(200);
    expect(res.body.data.issue.assignee.id).toBe(owner.id);
  });

  it('treats assigning the current assignee again as a no-op', async () => {
    const issue = await createIssue();
    await api.assign(owner, issue.id, member.id);
    const res = await api.assign(owner, issue.id, member.id);

    expect(res.status).toBe(200);
    expect(res.body.data.issue.assignee.id).toBe(member.id);
  });

  it('returns 403 to a member who is not the owner', async () => {
    const issue = await createIssue();
    const res = await api.assign(member, issue.id, member.id);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ success: false, message: 'Only the project owner can assign issues.' });
    expect((await Issue.findById(issue.id)).assignee).toBeNull();
  });

  it('returns 403 to a non-member', async () => {
    const issue = await createIssue();
    const res = await api.assign(outsider, issue.id, outsider.id);

    expect(res.status).toBe(403);
  });

  it('rejects an assignee who is not a member of the project with 400', async () => {
    const issue = await createIssue();
    const res = await api.assign(owner, issue.id, outsider.id);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      message: 'Assignee must be a member of this project.',
    });
    expect((await Issue.findById(issue.id)).assignee).toBeNull();
  });

  it('rejects an ID that belongs to no user with 400', async () => {
    const issue = await createIssue();
    const res = await api.assign(owner, issue.id, new mongoose.Types.ObjectId().toString());

    expect(res.status).toBe(400);
  });

  it.each([
    ['a malformed ID', { assigneeId: 'not-an-id' }],
    ['a missing assigneeId', {}],
    ['a non-string assigneeId', { assigneeId: 42 }],
  ])('rejects %s with 400', async (_label, body) => {
    const issue = await createIssue();
    const res = await send('patch', `/api/v1/issues/${issue.id}/assignee`, owner, body);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Request validation failed.');
  });
});

describe('PATCH /api/v1/issues/:issueId/status', () => {
  it('lets the assignee move the issue through every status', async () => {
    const issue = await createIssue();
    await api.assign(owner, issue.id, member2.id);

    for (const status of ['IN_PROGRESS', 'RESOLVED', 'OPEN']) {
      const res = await api.setStatus(member2, issue.id, status);
      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Issue status updated.');
      expect(res.body.data.issue.status).toBe(status);
    }
  });

  it('returns 403 on an unassigned issue, even to the owner and reporter', async () => {
    const issue = await createIssue();

    for (const user of [owner, member]) {
      const res = await api.setStatus(user, issue.id, 'IN_PROGRESS');
      expect(res.status).toBe(403);
      expect(res.body).toEqual({
        success: false,
        message: 'Only the assignee can update the status of this issue.',
      });
    }
    expect((await Issue.findById(issue.id)).status).toBe('OPEN');
  });

  it('returns 403 to project members other than the assignee', async () => {
    const issue = await createIssue();
    await api.assign(owner, issue.id, member2.id);

    for (const user of [owner, member]) {
      const res = await api.setStatus(user, issue.id, 'RESOLVED');
      expect(res.status).toBe(403);
    }
    expect((await Issue.findById(issue.id)).status).toBe('OPEN');
  });

  it('returns 403 to a non-member', async () => {
    const issue = await createIssue();
    await api.assign(owner, issue.id, member2.id);
    const res = await api.setStatus(outsider, issue.id, 'RESOLVED');

    expect(res.status).toBe(403);
  });

  it('stops a previous assignee from updating status after reassignment', async () => {
    const issue = await createIssue();
    await api.assign(owner, issue.id, member.id);
    await api.assign(owner, issue.id, member2.id);
    const res = await api.setStatus(member, issue.id, 'IN_PROGRESS');

    expect(res.status).toBe(403);
  });

  it.each([['an unknown status', 'CLOSED'], ['a missing status', undefined]])(
    'rejects %s with 400',
    async (_label, status) => {
      const issue = await createIssue();
      await api.assign(owner, issue.id, member2.id);
      const res = await api.setStatus(member2, issue.id, status);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Request validation failed.');
    },
  );
});
