import Project from '../../models/Project.js';
import User from '../../models/User.js';
import { httpError } from '../../utils/httpError.js';
import { assertOwner, findProjectForMember } from './project.access.js';
import { addMemberSchema, createProjectSchema, updateProjectSchema } from './project.validation.js';

const USER_FIELDS = 'name email';

function toUserSummary(user) {
  return { id: user.id, name: user.name, email: user.email };
}

// Expects owner and members to be populated with USER_FIELDS.
function toProjectResponse(project) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    owner: toUserSummary(project.owner),
    members: project.members.map(toUserSummary),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

function populateUsers(project) {
  return project.populate([
    { path: 'owner', select: USER_FIELDS },
    { path: 'members', select: USER_FIELDS },
  ]);
}

export async function createProject(req, res) {
  const { name, description } = createProjectSchema.parse(req.body);

  // The token may outlive its user; never create a project owned by a deleted account.
  if (!(await User.exists({ _id: req.userId }))) {
    throw httpError(401, 'Invalid or expired token.');
  }

  // Owner comes from the verified token; the model adds the owner to members.
  const project = await Project.create({ name, description, owner: req.userId });

  res.status(201).json({
    success: true,
    message: 'Project created.',
    data: { project: toProjectResponse(await populateUsers(project)) },
  });
}

export async function listProjects(req, res) {
  const projects = await Project.find({ members: req.userId })
    .sort({ updatedAt: -1 })
    .populate('owner', USER_FIELDS)
    .populate('members', USER_FIELDS);

  res.status(200).json({
    success: true,
    message: 'Projects retrieved.',
    data: { projects: projects.map(toProjectResponse) },
  });
}

export async function getProject(req, res) {
  const project = await findProjectForMember(req.params.projectId, req.userId);

  res.status(200).json({
    success: true,
    message: 'Project retrieved.',
    data: { project: toProjectResponse(await populateUsers(project)) },
  });
}

export async function updateProject(req, res) {
  const project = await findProjectForMember(req.params.projectId, req.userId);
  assertOwner(project, req.userId, 'update the project');
  const updates = updateProjectSchema.parse(req.body);

  // Only name and description can change here; owner and members are never read from the body.
  if (updates.name !== undefined) project.name = updates.name;
  if (updates.description !== undefined) project.description = updates.description;
  await project.save();

  res.status(200).json({
    success: true,
    message: 'Project updated.',
    data: { project: toProjectResponse(await populateUsers(project)) },
  });
}

export async function addMember(req, res) {
  const project = await findProjectForMember(req.params.projectId, req.userId);
  assertOwner(project, req.userId, 'add members');
  const { email } = addMemberSchema.parse(req.body);

  const user = await User.findOne({ email });
  if (!user) {
    throw httpError(404, 'No registered user with that email.');
  }
  if (project.members.some((id) => id.equals(user._id))) {
    throw httpError(409, 'User is already a member of this project.');
  }

  // $addToSet keeps membership unique even if two requests add the same user at once.
  const updated = await Project.findByIdAndUpdate(
    project._id,
    { $addToSet: { members: user._id } },
    { returnDocument: 'after' },
  );

  res.status(200).json({
    success: true,
    message: 'Member added.',
    data: { project: toProjectResponse(await populateUsers(updated)) },
  });
}
