import mongoose from 'mongoose';
import Project from '../../models/Project.js';
import { httpError } from '../../utils/httpError.js';

// Loads a project and checks, from the database, that the user is one of its members.
// 400 for a malformed ID, 404 if the project does not exist, 403 if the user is not a member.
export async function findProjectForMember(projectId, userId) {
  if (!mongoose.isValidObjectId(projectId)) {
    throw httpError(400, 'Invalid project ID.');
  }

  const project = await Project.findById(projectId);
  if (!project) {
    throw httpError(404, 'Project not found.');
  }
  if (!project.members.some((id) => id.equals(userId))) {
    throw httpError(403, 'You are not a member of this project.');
  }
  return project;
}

export function assertOwner(project, userId, action) {
  if (!project.owner.equals(userId)) {
    throw httpError(403, `Only the project owner can ${action}.`);
  }
}
