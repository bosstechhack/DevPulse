import Issue from '../../models/Issue.js';
import { httpError } from '../../utils/httpError.js';
import { assertOwner, findProjectForMember } from '../projects/project.access.js';
import { findIssueForMember } from './issue.access.js';
import {
  assignIssueSchema,
  createIssueSchema,
  listIssuesQuerySchema,
  updateIssueSchema,
  updateStatusSchema,
} from './issue.validation.js';

const USER_FIELDS = 'name email';

function toUserSummary(user) {
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}

// Expects reporter and assignee to be populated with USER_FIELDS.
function toIssueResponse(issue) {
  return {
    id: issue.id,
    project: issue.project.toString(),
    title: issue.title,
    description: issue.description,
    type: issue.type,
    priority: issue.priority,
    status: issue.status,
    reporter: toUserSummary(issue.reporter),
    assignee: toUserSummary(issue.assignee),
    createdAt: issue.createdAt,
    updatedAt: issue.updatedAt,
  };
}

function populateUsers(issue) {
  return issue.populate([
    { path: 'reporter', select: USER_FIELDS },
    { path: 'assignee', select: USER_FIELDS },
  ]);
}

async function sendIssue(res, statusCode, message, issue) {
  res.status(statusCode).json({
    success: true,
    message,
    data: { issue: toIssueResponse(await populateUsers(issue)) },
  });
}

export async function createIssue(req, res) {
  const project = await findProjectForMember(req.params.projectId, req.userId);
  const fields = createIssueSchema.parse(req.body);

  // Project comes from the URL and reporter from the token; status starts OPEN, assignee null.
  const issue = await Issue.create({ ...fields, project: project._id, reporter: req.userId });

  await sendIssue(res, 201, 'Issue created.', issue);
}

export async function listIssues(req, res) {
  const project = await findProjectForMember(req.params.projectId, req.userId);
  const filters = listIssuesQuerySchema.parse(req.query);

  const issues = await Issue.find({ project: project._id, ...filters })
    .sort({ createdAt: -1, _id: -1 })
    .populate('reporter', USER_FIELDS)
    .populate('assignee', USER_FIELDS);

  res.status(200).json({
    success: true,
    message: 'Issues retrieved.',
    data: { issues: issues.map(toIssueResponse) },
  });
}

export async function getIssue(req, res) {
  const { issue } = await findIssueForMember(req.params.issueId, req.userId);
  await sendIssue(res, 200, 'Issue retrieved.', issue);
}

export async function updateIssue(req, res) {
  const { issue, project } = await findIssueForMember(req.params.issueId, req.userId);
  // Per the PRD, basic details can be edited by the issue's reporter or the project owner.
  if (!issue.reporter.equals(req.userId) && !project.owner.equals(req.userId)) {
    throw httpError(403, 'Only the reporter or the project owner can edit this issue.');
  }
  const updates = updateIssueSchema.parse(req.body);

  // Only these four fields are read; project, reporter, assignee and status never change here.
  for (const field of ['title', 'description', 'type', 'priority']) {
    if (updates[field] !== undefined) issue[field] = updates[field];
  }
  await issue.save();

  await sendIssue(res, 200, 'Issue updated.', issue);
}

export async function assignIssue(req, res) {
  const { issue, project } = await findIssueForMember(req.params.issueId, req.userId);
  assertOwner(project, req.userId, 'assign issues');
  const { assigneeId } = assignIssueSchema.parse(req.body);

  // The assignee must be a current member of this issue's project.
  if (assigneeId !== null && !project.members.some((id) => id.equals(assigneeId))) {
    throw httpError(400, 'Assignee must be a member of this project.');
  }

  issue.assignee = assigneeId;
  await issue.save();

  await sendIssue(res, 200, assigneeId ? 'Issue assigned.' : 'Issue unassigned.', issue);
}

export async function updateIssueStatus(req, res) {
  const { issue } = await findIssueForMember(req.params.issueId, req.userId);
  if (!issue.assignee || !issue.assignee.equals(req.userId)) {
    throw httpError(403, 'Only the assignee can update the status of this issue.');
  }
  const { status } = updateStatusSchema.parse(req.body);

  issue.status = status;
  await issue.save();

  await sendIssue(res, 200, 'Issue status updated.', issue);
}
