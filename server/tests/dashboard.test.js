import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Issue from '../src/models/Issue.js';
import Project from '../src/models/Project.js';
import User from '../src/models/User.js';

// Database-backed: runs against MONGODB_URI_TEST only. Test files run in parallel on the same
// database, so this file uses @dashboard.example.com users and removes only their data.
const DOMAIN = 'dashboard.example.com';
const USER_EMAIL = /@dashboard\.example\.com$/;

async function cleanUp() {
  const users = await User.find({ email: USER_EMAIL }).select('_id');
  const userIds = users.map((u) => u._id);
  const projects = await Project.find({ owner: { $in: userIds } }).select('_id');
  await Issue.deleteMany({ project: { $in: projects.map((p) => p._id) } });
  await Project.deleteMany({ owner: { $in: userIds } });
  await User.deleteMany({ _id: { $in: userIds } });
}

async function registerUser(handle) {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: handle, email: `${handle}@${DOMAIN}`, password: 'Password!123' });
  return { id: res.body.data.user.id, auth: `Bearer ${res.body.data.token}` };
}

const getDashboard = (user) =>
  request(app).get('/api/v1/dashboard').set('Authorization', user.auth);

// Issues get explicit, increasing createdAt values so "most recent" is deterministic.
const baseTime = Date.UTC(2026, 0, 1);
let minute = 0;
function makeIssue(project, reporter, status, priority, title) {
  minute += 1;
  return {
    project: project._id,
    reporter: reporter.id,
    title,
    status,
    priority,
    type: 'BUG',
    createdAt: new Date(baseTime + minute * 60_000),
  };
}

// alice owns Alpha and is a member of Beta (owned by bob).
// carol owns Gamma, which alice cannot see. dave has no projects.
let alice;
let bob;
let carol;
let dave;
let alpha;
let beta;
let gamma;

beforeAll(async () => {
  if (!env.isTest) throw new Error('Dashboard tests must run with NODE_ENV=test');
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await connectDB(env.mongoUri);
  await User.init();
  await cleanUp();
  [alice, bob, carol, dave] = await Promise.all(['alice', 'bob', 'carol', 'dave'].map(registerUser));

  [alpha, beta, gamma] = await Project.create([
    { name: 'Alpha', owner: alice.id },
    { name: 'Beta', owner: bob.id, members: [alice.id] },
    { name: 'Gamma', owner: carol.id },
  ]);

  // Alpha: 4 issues; Beta: 3 issues; Gamma: 3 issues that alice must never see.
  await Issue.create([
    makeIssue(alpha, alice, 'OPEN', 'LOW', 'A01'),
    makeIssue(alpha, alice, 'OPEN', 'HIGH', 'A02'),
    makeIssue(beta, bob, 'IN_PROGRESS', 'MEDIUM', 'B01'),
    makeIssue(alpha, alice, 'RESOLVED', 'CRITICAL', 'A03'),
    makeIssue(gamma, carol, 'OPEN', 'CRITICAL', 'G01'),
    makeIssue(beta, bob, 'RESOLVED', 'HIGH', 'B02'),
    makeIssue(alpha, alice, 'IN_PROGRESS', 'HIGH', 'A04'),
    makeIssue(beta, alice, 'OPEN', 'MEDIUM', 'B03'),
    makeIssue(gamma, carol, 'RESOLVED', 'LOW', 'G02'),
    makeIssue(gamma, carol, 'OPEN', 'LOW', 'G03'),
  ]);
}, 30000);

afterAll(async () => {
  await cleanUp();
  await disconnectDB();
  jest.restoreAllMocks();
});

describe('GET /api/v1/dashboard', () => {
  it('counts projects and issues across all of the user\'s projects', async () => {
    const res = await getDashboard(alice);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Dashboard retrieved.');
    expect(res.body.data.totalProjects).toBe(2);
    expect(res.body.data.totalIssues).toBe(7);
  });

  it('groups issues by status and priority, including zero counts', async () => {
    const { data } = (await getDashboard(alice)).body;

    expect(data.issuesByStatus).toEqual({ OPEN: 3, IN_PROGRESS: 2, RESOLVED: 2 });
    expect(data.issuesByPriority).toEqual({ LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 1 });
  });

  it('returns the five most recently created issues, newest first, with project names', async () => {
    const { data } = (await getDashboard(alice)).body;

    expect(data.recentIssues.map((i) => i.title)).toEqual(['B03', 'A04', 'B02', 'A03', 'B01']);
    expect(data.recentIssues[0]).toEqual({
      id: expect.any(String),
      title: 'B03',
      status: 'OPEN',
      priority: 'MEDIUM',
      type: 'BUG',
      project: { id: beta.id, name: 'Beta' },
      createdAt: expect.any(String),
    });
    expect(data.recentIssues[1].project).toEqual({ id: alpha.id, name: 'Alpha' });
  });

  it('never includes projects or issues the user is not a member of', async () => {
    const { data } = (await getDashboard(alice)).body;

    expect(data.recentIssues.some((i) => i.title.startsWith('G'))).toBe(false);
    expect(JSON.stringify(data)).not.toMatch(/Gamma/);
  });

  it('scopes the same data differently for each member', async () => {
    const bobData = (await getDashboard(bob)).body.data;
    const carolData = (await getDashboard(carol)).body.data;

    expect(bobData.totalProjects).toBe(1);
    expect(bobData.totalIssues).toBe(3);
    expect(bobData.issuesByStatus).toEqual({ OPEN: 1, IN_PROGRESS: 1, RESOLVED: 1 });
    expect(bobData.recentIssues.map((i) => i.title)).toEqual(['B03', 'B02', 'B01']);

    expect(carolData.totalProjects).toBe(1);
    expect(carolData.totalIssues).toBe(3);
    expect(carolData.issuesByPriority).toEqual({ LOW: 2, MEDIUM: 0, HIGH: 0, CRITICAL: 1 });
  });

  it('returns zeros and an empty list for a user with no projects', async () => {
    const res = await getDashboard(dave);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      totalProjects: 0,
      totalIssues: 0,
      issuesByStatus: { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0 },
      issuesByPriority: { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 },
      recentIssues: [],
    });
  });

  it('returns zero issue counts for a user whose projects have no issues', async () => {
    const erin = await registerUser('erin');
    await Project.create({ name: 'Empty project', owner: erin.id });

    const { data } = (await getDashboard(erin)).body;

    expect(data.totalProjects).toBe(1);
    expect(data.totalIssues).toBe(0);
    expect(data.issuesByStatus).toEqual({ OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0 });
    expect(data.recentIssues).toEqual([]);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(app).get('/api/v1/dashboard');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: 'Authentication required.' });
  });

  it('rejects an invalid token with 401', async () => {
    const res = await request(app).get('/api/v1/dashboard').set('Authorization', 'Bearer nope');

    expect(res.status).toBe(401);
  });
});
